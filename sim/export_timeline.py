#!/usr/bin/env python3
"""
Run the Chernobyl simulation and export everything the game plays back
to data/timeline.json.

Run from anywhere:   python sim/export_timeline.py
Options:             --step 30     AZ-5 scenario grid in seconds (default 30)
                     --quick       grid of 300 s (fast, for testing)
                     --workers N   parallel processes (default: CPU count)

Output (columnar JSON, all times in sim seconds since 23:10:00 on 25 April):
  meta        constants, key times, field descriptions
  schedule    real-time playback segments (sim time -> real seconds)
  main        historical night: columns of numbers, one entry per sample
  events      historical log events (ru + en)
  scenarios   what happens if AZ-5 is pressed early, one per grid time
"""
import argparse
import json
import math
import os
import re
import sys
import time
from multiprocessing import Pool

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import chernobyl_sim as c  # noqa: E402

OUT = os.path.join(HERE, "..", "data", "timeline.json")


# ---------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------
def sig(x, n=5):
    """Round to n significant digits (keeps the JSON small)."""
    x = float(x)
    if x == 0 or not math.isfinite(x):
        return 0.0 if not math.isfinite(x) else x
    return round(x, -int(math.floor(math.log10(abs(x)))) + (n - 1))


def resample_times(t0, t1, pieces):
    """pieces = [(until, step), ...] -> sorted array of sample times in [t0, t1]."""
    out, a = [], t0
    for until, step in pieces:
        b = min(until, t1)
        if b > a:
            out.append(np.arange(a, b, step))
            a = b
    out.append(np.array([t1]))
    return np.unique(np.concatenate(out))


def period_and_spectrum(a_th, tf):
    T3 = c.build_T3(a_th, tf)
    omega, spec = c.dominant_mode(c.generator(T3))
    period = 1.0 / omega if abs(omega) > 1e-6 else 0.0   # 0 = infinite
    return period, spec


def columns(sim, ts, test_time=None):
    """Sample a sim result at times ts and return a dict of lists.
    With test_time, also add the pump counts (main timeline only)."""
    idx = np.clip(np.searchsorted(sim["t"], ts), 0, len(sim["t"]) - 1)
    tf = sim["tf"][idx]
    per, sf, se, sth = [], [], [], []
    for i in idx:
        p, s = period_and_spectrum(sim["a_th"][i], sim["tf"][i])
        per.append(p); sf.append(s[0]); se.append(s[1]); sth.append(s[2])
    col = {
        "t": [round(float(sim["t"][i]), 4) for i in idx],
        "P": [sig(v / 1e6) for v in sim["P"][idx]],                 # MW
        "setp": [sig(v) for v in sim["setp"][idx]],                  # MW
        "k": [round(float(v), 6) for v in sim["k"][idx]],
        "rho": [sig(v, 4) for v in sim["rho"][idx]],                 # units of beta
        "orm": [round(float(v), 2) for v in sim["orm"][idx]],        # rods
        "xe": [round(float(v), 4) for v in sim["xe"][idx]],          # relative
        "void": [round(float(v), 4) for v in sim["alpha"][idx]],     # 0..1
        "tf": [round(float(v), 1) for v in tf],                       # K, average
        "tfmax": [round(float(c.T_COOL + c.PEAKING * (v - c.T_COOL)), 1) for v in tf],
        "flow": [round(float(v)) for v in sim["flow"][idx]],         # kg/s
        "depth": [round(float(v), 3) for v in sim["depth"][idx]],    # m, -1 = AZ-5 not pressed
        "patm": [round(float(v), 2) for v in sim["patm"][idx]],      # atm
        "period": [sig(v, 4) for v in per],                           # s, 0 = infinite
        "spec_fast": [round(float(v), 5) for v in sf],
        "spec_epi": [round(float(v), 5) for v in se],
        "spec_th": [round(float(v), 5) for v in sth],
    }
    if test_time is not None:
        pc = [c.pump_counts(float(sim["t"][i]), test_time) for i in idx]
        col["pumps"] = [p for p, _ in pc]
        col["pumps_coast"] = [q for _, q in pc]
    return col


# ---------------------------------------------------------------------
# Event translations (the sim writes Russian; the game shows both)
# ---------------------------------------------------------------------
EN = {
    "Диспетчер Киевэнерго разрешил снижение мощности. Снижаем до 700 МВт.":
        "Kievenergo dispatcher has approved the power reduction. Reducing to 700 MW.",
    "Пересменка. Заступила смена № 5 (нач. смены А.Ф. Акимов, СИУР Л.Ф. Топтунов).":
        "Shift change. Shift 5 takes over (shift chief A.F. Akimov, senior reactor control engineer L.F. Toptunov).",
    "Мощность 720 МВт. Продолжаем снижение.": "Power 720 MW. Continuing reduction.",
    "Переход с ЛАР на АР. ОШИБКА РЕГУЛЯТОРА — мощность провалилась!":
        "Switching from local to global automatic regulator. REGULATOR ERROR — power has collapsed!",
    "Защита по останову турбогенератора ЗАБЛОКИРОВАНА (по программе испытаний).":
        "Turbine-trip reactor protection DISABLED (per the test program).",
    "Мощность стабилизирована ~200 МВт. Почти все стержни выведены.":
        "Power stabilised at ~200 MW. Almost all rods withdrawn.",
    "Включён седьмой ГЦН (№12).": "Seventh main circulation pump (No. 12) started.",
    "Включён восьмой ГЦН (№22). РАСХОД ВЫШЕ ДОПУСТИМОГО.":
        "Eighth main circulation pump (No. 22) started. FLOW ABOVE PERMITTED LIMIT.",
    "Уровень в барабан-сепараторах у аварийной отметки. Увеличен расход питательной воды.":
        "Steam drum level near the emergency mark. Feedwater flow increased.",
    "Расход питательной воды снижен.": "Feedwater flow reduced.",
    "ОСЦИЛЛОГРАФ ВКЛ. Стопорные клапаны ТГ-8 закрыты. Выбег 4 ГЦН. ИСПЫТАНИЕ НАЧАТО.":
        "OSCILLOGRAPH ON. Turbine 8 stop valves closed. 4 pumps coasting down. TEST STARTED.",
    "НАЖАТА КНОПКА АЗ-5! Стержни СУЗ пошли вниз.": "AZ-5 BUTTON PRESSED! Control rods moving down.",
    "ЙОДНАЯ ЯМА: ксенон отравляет реактор. ОЗР < 10 стержней.":
        "IODINE PIT: xenon is poisoning the reactor. ORM < 10 rods.",
    "РЕАКТИВНОСТЬ РАСТЁТ ПОСЛЕ АЗ-5?! Графитовые вытеснители вытесняют воду!":
        "REACTIVITY RISING AFTER AZ-5?! The graphite displacers are pushing out water!",
    "АЗМ: АВАРИЙНАЯ ЗАЩИТА ПО МОЩНОСТИ (>530 МВт)": "AZM: EMERGENCY POWER PROTECTION (>530 MW)",
    "АЗС: АВАРИЙНАЯ ЗАЩИТА ПО СКОРОСТИ РАЗГОНА": "AZS: EMERGENCY PROTECTION — POWER RISING TOO FAST",
    "МГНОВЕННАЯ КРИТИЧНОСТЬ! ρ ≥ β — РАЗГОН НА МГНОВЕННЫХ НЕЙТРОНАХ":
        "PROMPT CRITICAL! ρ ≥ β — PROMPT-NEUTRON RUNAWAY",
    "МОЩНОСТЬ ВЫШЕ НОМИНАЛЬНОЙ (3200 МВт)!": "POWER ABOVE NOMINAL (3200 MW)!",
    "КИПЕНИЕ В КАНАЛАХ! Паросодержание растёт — положительный паровой эффект!":
        "BOILING IN THE CHANNELS! Void rising — positive void coefficient!",
    "ШКАЛА ПРЕВЫШЕНА. ПЕРЕПОЛНЕНИЕ ШКАЛЫ МОЩНОСТИ.": "OFF SCALE. POWER METER OVERFLOW.",
    "РАЗРУШЕНИЕ ТВЭЛОВ В НИЖНЕЙ ЧАСТИ АКТИВНОЙ ЗОНЫ": "FUEL RODS FAILING IN THE LOWER CORE",
    "РАЗРЫВ ТЕХНОЛОГИЧЕСКИХ КАНАЛОВ. ПОВЫШЕНИЕ ДАВЛЕНИЯ В РЕАКТОРНОМ ПРОСТРАНСТВЕ.":
        "PRESSURE TUBES RUPTURING. PRESSURE RISING IN THE REACTOR CAVITY.",
    "СТЕРЖНИ СУЗ ОСТАНОВИЛИСЬ НЕ ДОЙДЯ ДО НИЖНИХ КОНЦЕВИКОВ.":
        "CONTROL RODS STOPPED BEFORE REACHING THE LOWER LIMIT SWITCHES.",
    "ОБЕСТОЧИВАНИЕ МУФТ СЕРВОПРИВОДОВ СУЗ. НЕТ НАПРЯЖЕНИЯ 48 В.":
        "ROD SERVO CLUTCHES DE-ENERGISED. NO 48 V SUPPLY.",
    "СТЕРЖНИ СУЗ НА НИЖНИХ КОНЦЕВИКАХ. РЕАКТОР ЗАГЛУШЕН.":
        "CONTROL RODS AT LOWER LIMIT SWITCHES. REACTOR SHUT DOWN.",
    "МОЩНОСТЬ ВЫШЕ НОМИНАЛЬНОЙ. ВОЗМОЖНО ПОВРЕЖДЕНИЕ ТВЭЛОВ.":
        "POWER EXCEEDED NOMINAL. FUEL DAMAGE POSSIBLE.",
}


def translate(ru):
    if ru in EN:
        return EN[ru]
    m = re.match(r"МОЩНОСТЬ УПАЛА ДО (\d+) МВт! Реактор почти заглох\.", ru)
    if m:
        return f"POWER HAS FALLEN TO {m.group(1)} MW! The reactor has nearly stalled."
    print(f"  warning: no translation for: {ru}", file=sys.stderr)
    return ru


def ev(t, level, ru):
    return {"t": round(float(t), 3), "level": level, "ru": ru, "en": translate(ru)}


def events_after_scram(sim, az5):
    """Log events from AZ-5 onward, mirroring the logic in chernobyl_sim.build_events."""
    t, P, rho = sim["t"], sim["P"], sim["rho"]
    after = t >= az5
    out = [ev(az5, "alarm", "НАЖАТА КНОПКА АЗ-5! Стержни СУЗ пошли вниз.")]

    def first(mask, level, ru):
        m = mask & after
        i = int(np.argmax(m))
        if m[i]:
            out.append(ev(t[i], level, ru))

    first(rho > 0.05, "alarm", "РЕАКТИВНОСТЬ РАСТЁТ ПОСЛЕ АЗ-5?! Графитовые вытеснители вытесняют воду!")
    first(P > 530e6, "alarm", "АЗМ: АВАРИЙНАЯ ЗАЩИТА ПО МОЩНОСТИ (>530 МВт)")
    first(rho > 0.5, "alarm", "АЗС: АВАРИЙНАЯ ЗАЩИТА ПО СКОРОСТИ РАЗГОНА")
    first(rho >= 1.0, "boom", "МГНОВЕННАЯ КРИТИЧНОСТЬ! ρ ≥ β — РАЗГОН НА МГНОВЕННЫХ НЕЙТРОНАХ")
    first(P > c.P_NOM, "boom", "МОЩНОСТЬ ВЫШЕ НОМИНАЛЬНОЙ (3200 МВт)!")
    first(sim["alpha"] > 0.3, "boom", "КИПЕНИЕ В КАНАЛАХ! Паросодержание растёт — положительный паровой эффект!")
    first(P > 10 * c.P_NOM, "boom", "ШКАЛА ПРЕВЫШЕНА. ПЕРЕПОЛНЕНИЕ ШКАЛЫ МОЩНОСТИ.")
    first(c.T_COOL + c.PEAKING * (sim["tf"] - c.T_COOL) > 2000, "boom",
          "РАЗРУШЕНИЕ ТВЭЛОВ В НИЖНЕЙ ЧАСТИ АКТИВНОЙ ЗОНЫ")
    return out


def finale_events(t_boom):
    return [
        ev(t_boom, "boom", "РАЗРЫВ ТЕХНОЛОГИЧЕСКИХ КАНАЛОВ. ПОВЫШЕНИЕ ДАВЛЕНИЯ В РЕАКТОРНОМ ПРОСТРАНСТВЕ."),
        ev(t_boom + 0.4, "boom", "СТЕРЖНИ СУЗ ОСТАНОВИЛИСЬ НЕ ДОЙДЯ ДО НИЖНИХ КОНЦЕВИКОВ."),
        ev(t_boom + 0.6, "boom", "ОБЕСТОЧИВАНИЕ МУФТ СЕРВОПРИВОДОВ СУЗ. НЕТ НАПРЯЖЕНИЯ 48 В."),
    ]


# ---------------------------------------------------------------------
# Historical night
# ---------------------------------------------------------------------
def export_main():
    sim = c.simulate()
    t_end = float(sim["t"][-1])
    ts = resample_times(0.0, t_end, [
        (c.at(1, 23, 0), 1.0),     # whole night: 1 s
        (c.T_AZ5, 0.05),           # last 40 s before AZ-5
        (t_end + 1, 0.005),        # after AZ-5
    ])
    events = []
    for t, level, ru in c.build_events(sim):
        if t <= t_end + 1e-9:
            events.append(ev(t, level, ru))
    if sim["boom_t"] is not None:
        events += finale_events(sim["boom_t"])
    events.sort(key=lambda e: e["t"])
    return columns(sim, ts, c.T_TEST), events, sim["boom_t"], float(sim["P"].max() / 1e6)


# ---------------------------------------------------------------------
# Early AZ-5 scenarios
# ---------------------------------------------------------------------
def classify(sim, az5):
    after = sim["t"] >= az5
    pmax = float(sim["P"][after].max())
    if sim["boom_t"] is not None:
        return "explosion", pmax
    if pmax > c.P_NOM:
        return "damaged", pmax        # survived, but a power excursion above nominal
    return "safe", pmax


# Scenario readouts after AZ-5 (rods/xenon/flow/setpoint don't change meaningfully in 30 s;
# the game holds their last value from the main timeline)
SCENARIO_FIELDS = ("t", "P", "k", "rho", "void", "tf", "tfmax", "depth", "patm", "period")


def run_scenario(az5):
    test = c.T_TEST if az5 >= c.T_TEST else math.inf
    sim = c.simulate(az5_time=az5, test_time=test)
    outcome, pmax = classify(sim, az5)
    t_end = float(sim["t"][-1])
    ts = resample_times(az5, t_end, [(az5 + 6.0, 0.04), (t_end + 1, 0.5)])
    col = {k: v for k, v in columns(sim, ts).items() if k in SCENARIO_FIELDS}
    events = events_after_scram(sim, az5)
    if outcome == "explosion":
        events += finale_events(sim["boom_t"])
    elif outcome == "damaged":
        i = int(np.argmax((sim["t"] >= az5) & (sim["P"] > c.P_NOM)))
        events.append(ev(sim["t"][i] + 0.5, "alarm", "МОЩНОСТЬ ВЫШЕ НОМИНАЛЬНОЙ. ВОЗМОЖНО ПОВРЕЖДЕНИЕ ТВЭЛОВ."))
    if outcome != "explosion":
        events.append(ev(az5 + 7.0 / c.ROD_SPEED, "info", "СТЕРЖНИ СУЗ НА НИЖНИХ КОНЦЕВИКАХ. РЕАКТОР ЗАГЛУШЕН."))
    events.sort(key=lambda e: e["t"])
    return {
        "az5": round(az5, 3),
        "outcome": outcome,
        "p_max": sig(pmax / 1e6),
        "boom_t": None if sim["boom_t"] is None else round(float(sim["boom_t"]), 4),
        "data": col,
        "events": events,
    }


# ---------------------------------------------------------------------
# Playback schedule (see docs/DESIGN.md, section 3)
# ---------------------------------------------------------------------
def schedule():
    """Each segment: sim [from, to) plays in `real` seconds. Last segment is slow motion."""
    return [
        {"from": 0.0,           "to": c.at(0, 28),        "real": 150, "label": "power reduction"},
        {"from": c.at(0, 28),   "to": c.at(1, 0),         "real": 120, "label": "power collapse"},
        {"from": c.at(1, 0),    "to": c.T_01225,          "real": 150, "label": "xenon pit"},
        {"from": c.T_01225,     "to": c.T_TEST,           "real": 34,  "label": "ORM printout"},
        {"from": c.T_TEST,      "to": c.T_AZ5,            "real": 36,  "label": "the test (real time)"},
        {"from": c.T_AZ5,       "to": c.T_AZ5 + 30.0,     "real": 120, "label": "AZ-5 (slow motion 1/4)"},
    ]


# ---------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--step", type=float, default=30.0)
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--workers", type=int, default=os.cpu_count() or 1)
    args = ap.parse_args()
    step = 300.0 if args.quick else args.step

    t0 = time.time()
    print("Historical night ...")
    main_cols, main_events, boom_t, pmax = export_main()
    print(f"  {len(main_cols['t'])} samples, explosion at {c.clock(boom_t, 2)}")

    grid = [float(x) for x in np.arange(step, c.T_AZ5, step)]
    print(f"Early AZ-5 scenarios: {len(grid)} (every {step:.0f} s), {args.workers} workers ...")
    with Pool(args.workers) as pool:
        scen = []
        for i, s in enumerate(pool.imap(run_scenario, grid)):
            scen.append(s)
            if (i + 1) % 20 == 0 or i + 1 == len(grid):
                print(f"  {i + 1}/{len(grid)}")

    # Summarise outcome windows for DESIGN.md / debugging
    windows, cur = [], None
    for s in scen:
        if cur is None or cur["outcome"] != s["outcome"]:
            cur = {"outcome": s["outcome"], "from": s["az5"], "to": s["az5"]}
            windows.append(cur)
        cur["to"] = s["az5"]
    print("Outcome windows (AZ-5 pressed at):")
    for w in windows:
        print(f"  {c.clock(w['from'], 0)} - {c.clock(w['to'], 0)}  {w['outcome']}")

    out = {
        "meta": {
            "generated": time.strftime("%Y-%m-%d %H:%M:%S"),
            "clock_start": "23:10:00 on 25 April 1986 (t = 0)",
            "clock_start_seconds_of_day": c.T0_CLOCK,
            "p_nominal_mw": c.P_NOM / 1e6,
            "beta": c.BETA,
            "t_melt_k": c.T_MELT,
            "rod_speed_m_s": c.ROD_SPEED,
            "orm_minimum": 15,
            "times": {
                "shift_change": c.T_0000, "regulator_fault": c.T_0028, "power_at_200": c.T_0100,
                "pump7": c.T_0103, "pump8": c.T_0107, "feedwater_up": c.T_0119,
                "orm_printout": c.T_01225, "test_start": c.T_TEST, "az5": c.T_AZ5,
                "explosion": boom_t,
            },
            "peak_power_mw": sig(pmax),
            "scenario_step_s": step,
            "outcome_windows": windows,
            "fields": {
                "t": "sim seconds since 23:10:00", "P": "thermal power, MW",
                "setp": "regulator setpoint, MW", "k": "k-effective",
                "rho": "reactivity in units of beta (1 = prompt critical)",
                "orm": "operating reactivity margin, equivalent rods (min. 15 by regulation)",
                "xe": "xenon-135, relative to full-power equilibrium",
                "void": "steam void fraction in channels, 0..1",
                "tf": "average fuel temperature, K", "tfmax": "hottest fuel, K (melts at 3100)",
                "flow": "coolant flow, kg/s", "depth": "AZ-5 rod insertion, m of 7 (-1 = not pressed)",
                "patm": "steam drum pressure, atm", "period": "reactor period, s (0 = infinite)",
                "spec_fast/spec_epi/spec_th": "neutron spectrum shares (dominant eigenvector)",
                "pumps": "main circulation pumps at full speed (main timeline only)",
                "pumps_coast": "pumps coasting down with turbine 8 after the test starts (main only)",
            },
        },
        "schedule": schedule(),
        "main": main_cols,
        "events": main_events,
        "scenarios": scen,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {os.path.normpath(OUT)} ({os.path.getsize(OUT) / 1e6:.1f} MB) in {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main()
