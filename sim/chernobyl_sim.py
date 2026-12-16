#!/usr/bin/env python3
"""
ЧАЭС им. В.И. Ленина — Энергоблок №4 — ночь 25/26 апреля 1986
A qualitative Chernobyl simulation built on the calibrated neutron matrix
from the Markov-chain project (fast, epithermal, thermal).

Run:      python chernobyl_sim.py
Options:  --fast      no delays and no login (for testing)
          --auto      skip the login and the decision question, but play in real time
          --no-plot   don't save the summary plot
          --no-color  plain text

Needs numpy. scipy and matplotlib are optional (used if installed).
See chernobyl_explanation.md for how everything works.

This is a toy model for learning, not an engineering analysis.
"""
import argparse
import math
import os
import random
import sys
import time

import numpy as np

try:
    from scipy.linalg import expm as _scipy_expm
except ImportError:
    _scipy_expm = None


# =====================================================================
# 1. PHYSICS CONSTANTS
# =====================================================================
P_NOM = 3200e6            # W, RBMK-1000 nominal thermal power
BETA = 0.0048             # effective delayed-neutron fraction (approx. for burned RBMK fuel)
LAM_D = 0.08              # 1/s, one-group delayed-neutron precursor decay constant
ETA, EPS = 2.02, 1.04     # neutrons per thermal absorption in fuel, fast fission factor
A_FUEL = 0.0047           # probability per thermal collision of absorption in fuel
X_FISS = ETA * EPS * A_FUEL   # fission neutrons born per thermal collision (the "x" of matrix A)
TH_LEAK = 0.0009          # thermal leakage per collision

# Time spent per collision in each energy group (fast, epithermal, thermal).
# Neutrons are fast at high energy, so their collisions follow each other quickly.
T_COLL = np.array([3e-9, 4e-7, 7e-6])     # seconds
NU = 1.0 / T_COLL                          # collisions per second

# "One beta" of reactivity expressed as extra thermal absorption per collision.
# k is proportional to 1 / (thermal removal), so dk/k = -d(removal) / removal.
P_TH0 = (0.0527 / 0.0610) * (0.0132 / 0.0165)   # probability a fast neutron reaches thermal
REMOVAL_REF = P_TH0 * X_FISS                     # thermal removal that gives k = 1
BETA_A = BETA * REMOVAL_REF

# Reactivity worths (units of beta). Plausible magnitudes, tuned so the
# model reproduces the documented ORM of ~6-8 rods at 01:22:30.
W_XE = 5.5                # equilibrium xenon at full power
W_ROD = 0.15              # one "equivalent rod" of operating reactivity margin (ORM)
W_ABS = 30.0              # AZ-5 absorbers fully inserted
DOPPLER_C = 9.5e-6        # epithermal capture per sqrt(K) (~ -1.2e-5 dk/k per K)
T_COOL = 557.0            # K, saturation temperature at ~70 atm


def void_worth(orm):
    """Reactivity (beta) of completely voiding the core. Larger when rods are withdrawn."""
    return max(1.5, 5.5 - 0.1 * orm)


def tip_worth(orm):
    """Peak 'positive scram' from the graphite displacers (beta). Larger when more rods are fully out.
    Steep in ORM so that a scram during normal operation (ORM ~26) gives only a small bump,
    while a scram with few rods left (ORM < ~15) can reach prompt criticality."""
    return max(0.3, 2.5 - 0.08 * orm)


# Xenon-135 / Iodine-135
LAM_I = math.log(2) / (6.57 * 3600)
LAM_X = math.log(2) / (9.14 * 3600)
SIG_PHI0 = 2.6e-18 * 4e13     # Xe burn-out rate at full flux (sigma * phi), 1/s
F_I, F_X = 0.964, 0.036       # share of Xe-135 made via iodine / directly
S_XE = LAM_X + SIG_PHI0       # normalisation: Xe = 1 at full-power equilibrium

# Fuel and coolant
F_DIRECT = 0.05               # share of fission energy deposited directly in coolant/graphite
H_FUEL = 0.95 * P_NOM / 600.0 # W/K, fuel-to-coolant heat transfer (600 K difference at full power)
C_FUEL = 5.0 * H_FUEL         # J/K, fuel heat capacity (5 s time constant)
PEAKING = 2.0                 # hottest fuel vs. core average (flux peaked at the bottom)
T_MELT = 3100.0               # K, UO2 melting -> fuel fragmentation -> channel rupture
H_FG = 1.5e6                  # J/kg, latent heat at 70 atm
PUMP_FLOW = 1900.0            # kg/s per main circulation pump (ГЦН)
TAU_VOID = 0.8                # s, void fraction response time
RHO_RATIO = 0.05 * 1.5        # steam/water density ratio * slip ratio
S_NOM = 0.047                 # inlet subcooling (fraction of h_fg) at full power with 6 pumps
ROD_SPEED = 0.4               # m/s, AZ-5 rods (7 m in ~18 s)
P_ATM0 = 70.0                 # atm, drum pressure


# =====================================================================
# 2. THE MATRICES
# =====================================================================
def thermal_absorption(orm, xe, alpha, depth, a_struct):
    """Total absorption per thermal collision (everything except leakage)."""
    a = A_FUEL + a_struct
    a += void_worth(orm) * (1 - alpha) * BETA_A       # water absorbs, steam does not
    a += W_XE * xe * BETA_A                            # xenon poison
    a += W_ROD * orm * BETA_A                          # control rods in the core
    if depth is not None:                              # AZ-5 in progress
        a -= tip_worth(orm) * min(depth, 1.25) / 1.25 * BETA_A    # graphite displaces water at the bottom
        a += W_ABS * (min(depth, 7.0) / 7.0) ** 3 * BETA_A         # absorber enters from the top
    return a


def build_T3(a_th, t_fuel):
    """Per-collision transition block (column = from, row = to): fast, epithermal, thermal."""
    doppler = DOPPLER_C * (math.sqrt(t_fuel) - math.sqrt(T_COOL))
    cap_e = 0.0033 + doppler                  # resonance capture rises with fuel temperature
    return np.array([[0.9390, 0.0,            0.0],
                     [0.0527, 0.9835,         0.0],
                     [0.0,    0.0165 - cap_e, 1.0 - TH_LEAK - a_th]])


def k_eff(T3):
    """Neutrons in the next generation per fast neutron: x * N[thermal, fast], N = (I - T3)^-1."""
    N = np.linalg.inv(np.eye(3) - T3)
    return X_FISS * N[2, 0]


def generator(T3):
    """4x4 rate matrix G for s = (fast, epithermal, thermal, precursors), with ds/dt = G s."""
    G = np.zeros((4, 4))
    G[:3, :3] = (T3 - np.eye(3)) * NU            # column j scaled by collision rate of group j
    G[0, 2] += (1 - BETA) * X_FISS * NU[2]       # prompt fission neutrons are born fast
    G[3, 2] += BETA * X_FISS * NU[2]             # a fraction beta goes into precursors
    G[0, 3] += LAM_D                             # precursors decay into fast neutrons
    G[3, 3] -= LAM_D
    return G


def expm(M):
    if _scipy_expm is not None:
        return _scipy_expm(M)
    w, V = np.linalg.eig(M)                      # fallback: diagonalise
    return np.real(V @ np.diag(np.exp(w)) @ np.linalg.inv(V))


def dominant_mode(G):
    """Largest eigenvalue (1/period) and its eigenvector (the energy spectrum)."""
    w, V = np.linalg.eig(G)
    i = int(np.argmax(w.real))
    v = np.real(V[:, i])
    v = v[:3] / v[:3].sum()
    return w[i].real, v


# =====================================================================
# 3. THE NIGHT'S TIMELINE (inputs the operators / test procedure set)
# =====================================================================
T0_CLOCK = 23 * 3600 + 10 * 60     # simulation starts 23:10:00 on 25 April


def at(hh, mm, ss=0.0):
    s = hh * 3600 + mm * 60 + ss
    if hh < 12:
        s += 86400
    return s - T0_CLOCK


def clock(t, decimals=1):
    s = (T0_CLOCK + t) % 86400
    sec = s % 60
    secs = f"{sec:0{3 + decimals}.{decimals}f}" if decimals else f"{int(sec):02d}"
    return f"{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{secs}"


T_0000, T_0005, T_0028, T_0034 = at(0, 0), at(0, 5), at(0, 28), at(0, 34)
T_00435, T_0100, T_0103, T_0107 = at(0, 43, 27), at(1, 0), at(1, 3), at(1, 7)
T_0119, T_01215, T_01225, T_0123 = at(1, 19), at(1, 21, 30), at(1, 22, 30), at(1, 23)
T_TEST, T_AZ5 = at(1, 23, 4), at(1, 23, 40)


def setpoint(t):
    """Power the regulator is asked to hold (MW)."""
    if t < T_0005:
        return 1600 + (720 - 1600) * t / T_0005
    if t < T_0028:
        return 720 + (500 - 720) * (t - T_0005) / (T_0028 - T_0005)
    if t < T_0034:
        return 30.0                                   # regulator switch-over fault
    if t < T_0100:
        return 30 + 170 * (t - T_0034) / (T_0100 - T_0034)
    return 200.0


def n_pumps(t):
    return 6 + (t >= T_0103) + (t >= T_0107)


def pump_counts(t, test_time=None):
    """(pumps at full speed, pumps coasting down with the turbine) for the displays."""
    test_time = T_TEST if test_time is None else test_time
    if t < test_time:
        return n_pumps(t), 0
    return 4, 4


def flow(t, test_time=None):
    test_time = T_TEST if test_time is None else test_time
    if t < test_time:
        return n_pumps(t) * PUMP_FLOW
    coast = math.exp(-(t - test_time) / 60.0)            # 4 pumps run down with the turbine
    return (4 + 4 * coast) * PUMP_FLOW


def feed_factor(t):
    """Feedwater relative to steam flow (operators raised it at 01:19, then cut it)."""
    if t < T_0119:
        return 1.0
    if t < T_01215:
        return 3.0
    if t < T_0123:
        return 3.0 + (0.3 - 3.0) * (t - T_01215) / (T_0123 - T_01215)
    return 0.3


def subcooling(t, p_cool, m):
    return S_NOM * feed_factor(t) * (p_cool / P_NOM) * (6 * PUMP_FLOW / m)


def void_equilibrium(p_cool, m, s):
    x_exit = max(0.0, p_cool / (m * H_FG) - s)        # steam quality at channel exit
    xa = x_exit / 2                                    # core average
    return min(0.95, xa / (xa + (1 - xa) * RHO_RATIO))


def xenon_prehistory():
    """Full power until 01:06 on 25 April, ramp to 1600 MW by 13:05, hold until 23:10."""
    t_full_end, t_half = -(22 * 3600 + 4 * 60), -(10 * 3600 + 5 * 60)
    I, X, dt = F_I * S_XE / LAM_I, 1.0, 10.0
    for t in np.arange(-150000, 0, dt):
        p = 1.0 if t < t_full_end else (0.5 if t >= t_half else
                                        1.0 - 0.5 * (t - t_full_end) / (t_half - t_full_end))
        dI = F_I * S_XE * p - LAM_I * I
        dX = F_X * S_XE * p + LAM_I * I - LAM_X * X - SIG_PHI0 * p * X
        I += dI * dt
        X += dX * dt
    return I, X


# =====================================================================
# 4. SIMULATION
# =====================================================================
def simulate(orm0=26.0, az5_time=None, test_time=None, t_end=None):
    """az5_time: when AZ-5 is pressed (default 01:23:40).
    test_time: when the turbine test starts (default 01:23:04; math.inf = never).
    t_end: stop time (default 01:24:00, or 30 s after an early AZ-5)."""
    az5_time = T_AZ5 if az5_time is None else az5_time
    test_time = T_TEST if test_time is None else test_time
    if t_end is None:
        t_end = at(1, 24, 0) if az5_time >= T_AZ5 else az5_time + 30.0
    I, X = xenon_prehistory()
    P = 1600e6
    tf = T_COOL + (1 - F_DIRECT) * P / H_FUEL
    m = flow(0.0, test_time)
    p_cool = H_FUEL * (tf - T_COOL) + F_DIRECT * P
    alpha = void_equilibrium(p_cool, m, subcooling(0.0, p_cool, m))

    # Structural absorption chosen so that the reactor is exactly critical at 23:10 with ORM = orm0
    a_wo = thermal_absorption(orm0, X, alpha, None, 0.0)
    T3 = build_T3(0.0, tf)
    need = (0.0527 / 0.0610) * (T3[2, 1] / 0.0165) * X_FISS - TH_LEAK
    a_struct = need - a_wo

    orm, integ = orm0, orm0
    T3 = build_T3(thermal_absorption(orm, X, alpha, None, a_struct), tf)
    _, spec = dominant_mode(generator(T3))
    w, V = np.linalg.eig(generator(T3))
    s = np.real(V[:, int(np.argmax(w.real))])
    s /= s[2]
    c_pow = P / (X_FISS * NU[2] * s[2])
    p_atm, p_cool_lag = P_ATM0, p_cool

    rec = {k: [] for k in ("t", "P", "k", "rho", "orm", "xe", "alpha", "tf", "flow",
                           "depth", "a_th", "patm", "setp")}
    t, boom_t = 0.0, None
    while True:
        dt = 0.25 if t < min(at(1, 23, 30), az5_time - 10) else (0.01 if t < az5_time else 0.0005)
        # --- control rods ---
        if t < az5_time:
            err = math.log(P / (setpoint(t) * 1e6))
            integ += 0.2 * err * dt
            target = integ + 5.0 * err
            orm = max(0.0, orm + float(np.clip(target - orm, -1.0 * dt, 1.0 * dt)))
            depth = None
        else:
            depth = ROD_SPEED * (t - az5_time)
        # --- coolant ---
        m = flow(t, test_time)
        p_cool = H_FUEL * (tf - T_COOL) + F_DIRECT * P
        a_eq = void_equilibrium(p_cool, m, subcooling(t, p_cool, m))
        alpha += (a_eq - alpha) * (1 - math.exp(-dt / TAU_VOID))
        # --- neutrons: build the matrix for this step and apply exp(G dt) ---
        a_th = thermal_absorption(orm, X, alpha, depth, a_struct)
        T3 = build_T3(a_th, tf)
        k = k_eff(T3)
        s = expm(generator(T3) * dt) @ s
        P = c_pow * X_FISS * NU[2] * s[2]
        # --- fuel temperature, xenon, pressure ---
        tf += dt * ((1 - F_DIRECT) * P - H_FUEL * (tf - T_COOL)) / C_FUEL
        p = P / P_NOM
        dI = F_I * S_XE * p - LAM_I * I
        dX = F_X * S_XE * p + LAM_I * I - LAM_X * X - SIG_PHI0 * p * X
        I += dI * dt
        X += dX * dt
        p_cool_lag += (p_cool - p_cool_lag) * (1 - math.exp(-dt / 20.0))
        if t < test_time:   # turbine valves hold drum pressure near 70 atm
            p_atm += dt * ((p_cool - p_cool_lag) / 2e9 - (p_atm - P_ATM0) / 120.0)
        else:            # turbine stop valves closed: only the dump valves remove steam
            p_atm += dt * (p_cool - min(p_cool_lag, 600e6)) / 2e9
        p_atm = max(60.0, p_atm)
        t += dt
        for key, val in (("t", t), ("P", P), ("k", k), ("rho", (k - 1) / k / BETA),
                         ("orm", orm), ("xe", X), ("alpha", alpha), ("tf", tf), ("flow", m),
                         ("depth", -1.0 if depth is None else depth), ("a_th", a_th),
                         ("patm", p_atm), ("setp", setpoint(t))):
            rec[key].append(val)
        t_local = T_COOL + PEAKING * (tf - T_COOL)
        if t_local > T_MELT:
            boom_t = t
            break
        if t > t_end:
            break
    out = {k: np.array(v) for k, v in rec.items()}
    out["boom_t"] = boom_t
    out["a_struct"] = a_struct
    return out


# =====================================================================
# 5. TERMINAL / LARP
# =====================================================================
class C:
    on = True
    @staticmethod
    def c(code, text):
        return f"\033[{code}m{text}\033[0m" if C.on else text


def red(s): return C.c("1;31", s)
def yel(s): return C.c("1;33", s)
def grn(s): return C.c("1;32", s)
def dim(s): return C.c("2", s)
def cya(s): return C.c("1;36", s)
def inv(s): return C.c("1;41;97", s)
def bold(s): return C.c("1", s)


def slow_print(text, delay=0.02, fast=False):
    for ch in text:
        sys.stdout.write(ch)
        sys.stdout.flush()
        if not fast:
            time.sleep(delay)
    sys.stdout.write("\n")


def pause(sec, fast):
    if not fast:
        time.sleep(sec)


def clear():
    sys.stdout.write("\033[H\033[2J" if C.on else "\n" * 3)


def boot(fast):
    clear()
    lines = [
        ("СИСТЕМА ЦЕНТРАЛИЗОВАННОГО КОНТРОЛЯ «СКАЛА»  v. 1986", cya),
        ("ЭВМ В-3М ... ОЗУ 64К ... ТЕСТ ПАМЯТИ", dim),
        ("████████████████████████████ ОК", grn),
        ("ЗАГРУЗКА ПРОГРАММЫ ПРИЗМА ...  ОК", grn),
        ("ОПРОС ДАТЧИКОВ: 1661 ТК, 211 СУЗ, 8 ГЦН ... ОК", grn),
        ("", dim),
        ("   ЧЕРНОБЫЛЬСКАЯ АЭС им. В.И. ЛЕНИНА", bold),
        ("   ЭНЕРГОБЛОК № 4  ·  РЕАКТОР РБМК-1000", bold),
        ("   г. Припять, Украинская ССР", dim),
        ("", dim),
    ]
    for text, col in lines:
        slow_print(col(text), 0.006, fast)
        pause(0.08, fast)


def login(fast, auto):
    if fast or auto:
        print(grn("ДОБРО ПОЖАЛОВАТЬ, ТОВАРИЩ БЯКАЛИ."))
        return True
    for attempt in range(3):
        pw = input(yel("ВВЕДИТЕ ПАРОЛЬ ДОСТУПА (vvedite parol'): ")).strip().lower()
        if pw in ("lenin", "ленин"):
            pause(0.4, fast)
            slow_print(grn("ПАРОЛЬ ПРИНЯТ."), 0.03, fast)
            slow_print(grn("ДОБРО ПОЖАЛОВАТЬ, ТОВАРИЩ БЯКАЛИ."), 0.05, fast)
            slow_print(dim("  Заместитель главного инженера по эксплуатации. Смена № 5 (А.Ф. Акимов)."), 0.01, fast)
            pause(1.0, fast)
            return True
        left = 2 - attempt
        print(red(f"НЕВЕРНЫЙ ПАРОЛЬ. Осталось попыток: {left}"))
    print(inv(" ДОСТУП ЗАПРЕЩЁН. О ПОПЫТКЕ НЕСАНКЦИОНИРОВАННОГО ДОСТУПА СООБЩЕНО В КГБ. "))
    return False


# ----- events -----
def build_events(sim):
    t, P, rho = sim["t"], sim["P"], sim["rho"]
    ev = [
        (0.0, "info", "Диспетчер Киевэнерго разрешил снижение мощности. Снижаем до 700 МВт."),
        (T_0000, "info", "Пересменка. Заступила смена № 5 (нач. смены А.Ф. Акимов, СИУР Л.Ф. Топтунов)."),
        (T_0005, "info", "Мощность 720 МВт. Продолжаем снижение."),
        (T_0028, "warn", "Переход с ЛАР на АР. ОШИБКА РЕГУЛЯТОРА — мощность провалилась!"),
        (T_00435, "warn", "Защита по останову турбогенератора ЗАБЛОКИРОВАНА (по программе испытаний)."),
        (T_0100, "info", "Мощность стабилизирована ~200 МВт. Почти все стержни выведены."),
        (T_0103, "info", "Включён седьмой ГЦН (№12)."),
        (T_0107, "warn", "Включён восьмой ГЦН (№22). РАСХОД ВЫШЕ ДОПУСТИМОГО."),
        (T_0119, "warn", "Уровень в барабан-сепараторах у аварийной отметки. Увеличен расход питательной воды."),
        (at(1, 21, 50), "info", "Расход питательной воды снижен."),
        (T_TEST, "warn", "ОСЦИЛЛОГРАФ ВКЛ. Стопорные клапаны ТГ-8 закрыты. Выбег 4 ГЦН. ИСПЫТАНИЕ НАЧАТО."),
        (T_AZ5, "alarm", "НАЖАТА КНОПКА АЗ-5! Стержни СУЗ пошли вниз."),
    ]
    # Iodine pit: first time the regulator has less than 10 rods left
    i = np.argmax(sim["orm"] < 10)
    if sim["orm"][i] < 10:
        ev.append((t[i], "warn", "ЙОДНАЯ ЯМА: ксенон отравляет реактор. ОЗР < 10 стержней."))
    i = np.argmax((t > T_0028) & (P < 50e6))
    if t[i] > T_0028:
        ev.append((t[i], "alarm", f"МОЩНОСТЬ УПАЛА ДО {P[i]/1e6:.0f} МВт! Реактор почти заглох."))
    after = t >= T_AZ5

    def first(mask, level, text):
        idx = np.argmax(mask & after)
        if (mask & after)[idx]:
            ev.append((t[idx], level, text(idx)))

    first(rho > 0.05, "alarm", lambda i: "РЕАКТИВНОСТЬ РАСТЁТ ПОСЛЕ АЗ-5?! Графитовые вытеснители вытесняют воду!")
    first(P > 530e6, "alarm", lambda i: "АЗМ: АВАРИЙНАЯ ЗАЩИТА ПО МОЩНОСТИ (>530 МВт)")
    first(rho > 0.5, "alarm", lambda i: "АЗС: АВАРИЙНАЯ ЗАЩИТА ПО СКОРОСТИ РАЗГОНА")
    first(rho >= 1.0, "boom", lambda i: "МГНОВЕННАЯ КРИТИЧНОСТЬ! ρ ≥ β — РАЗГОН НА МГНОВЕННЫХ НЕЙТРОНАХ")
    first(P > P_NOM, "boom", lambda i: "МОЩНОСТЬ ВЫШЕ НОМИНАЛЬНОЙ (3200 МВт)!")
    first(sim["alpha"] > 0.3, "boom", lambda i: "КИПЕНИЕ В КАНАЛАХ! Паросодержание растёт — положительный паровой эффект!")
    first(P > 10 * P_NOM, "boom", lambda i: "ШКАЛА ПРЕВЫШЕНА. ПЕРЕПОЛНЕНИЕ ШКАЛЫ МОЩНОСТИ.")
    first(T_COOL + PEAKING * (sim["tf"] - T_COOL) > 2000, "boom",
          lambda i: "РАЗРУШЕНИЕ ТВЭЛОВ В НИЖНЕЙ ЧАСТИ АКТИВНОЙ ЗОНЫ")
    ev.sort(key=lambda e: e[0])
    return ev


ERR_POOL = [
    "ОШИБКА СКАЛА: НЕДОСТОВЕРНЫЙ СИГНАЛ ДАТЧИКА",
    "ОТКАЗ ДАТЧИКА ЭНЕРГОВЫДЕЛЕНИЯ (ДКЭ) №{n}",
    "ДАВЛЕНИЕ В БАРАБАН-СЕПАРАТОРЕ: СКАЧОК",
    "РАСХОД ГЦН №{n}: СРЫВ ПОДАЧИ",
    "УРОВЕНЬ В БС: НЕДОСТОВЕРНО",
    "ТЕМПЕРАТУРА ГРАФИТА: ВНЕ ДИАПАЗОНА",
    "КАНАЛ ТК-{n}: ПОТЕРЯ ЦЕЛОСТНОСТИ?",
    "ОТКРЫТ БРУ-К (быстродействующий сброс пара)",
    "ПРОГРАММА ПРИЗМА: ПЕРЕПОЛНЕНИЕ",
    "СТЕРЖЕНЬ СУЗ №{n}: НЕТ СИГНАЛА ПОЛОЖЕНИЯ",
]


def random_error():
    return random.choice(ERR_POOL).format(n=random.randint(10, 2499))


# ----- rendering -----
def power_bar(P_mw, width=30):
    lo, hi = math.log10(1), math.log10(100000)
    frac = (math.log10(max(P_mw, 1)) - lo) / (hi - lo)
    n = int(round(max(0, min(1, frac)) * width))
    bar = "█" * n + "░" * (width - n)
    col = grn if P_mw < 1000 else (yel if P_mw < 3200 else red)
    return col(bar)


def render(sim, i, log_lines, shake=0, extra=None):
    t = sim["t"][i]
    P = sim["P"][i] / 1e6
    rho = sim["rho"][i]
    orm = sim["orm"][i]
    T3 = build_T3(sim["a_th"][i], sim["tf"][i])
    omega, spec = dominant_mode(generator(T3))
    period = 1 / omega if abs(omega) > 1e-6 else float("inf")
    t_loc = T_COOL + PEAKING * (sim["tf"][i] - T_COOL)
    depth = sim["depth"][i]
    pad = " " * shake

    def L(s=""):
        return pad + s

    rho_txt = f"{rho:+.2f} β"
    rho_col = grn if rho < 0.2 else (yel if rho < 1.0 else red)
    per_txt = "∞" if abs(period) > 1e4 else f"{period:+.2f} с"
    orm_txt = f"{orm:5.1f} ст."
    orm_col = red if orm < 15 else grn
    az = dim("—") if depth < 0 else red(f"{depth:4.2f} м из 7")
    lines = [
        L(cya("╔══════════ ЧАЭС им. В.И. ЛЕНИНА · ЭНЕРГОБЛОК №4 · РБМК-1000 ══════════╗")),
        L(f"  {'25' if t < T_0000 else '26'}.04.1986   {bold(clock(t))}            Оператор: тов. Дятлов"),
        L(),
        L(f"  МОЩНОСТЬ  {power_bar(P)}  {P:10.1f} МВт  (×{P*1e6/P_NOM:6.2f} ном.)"),
        L(f"  уставка АР {sim['setp'][i]:6.0f} МВт        k_эфф {sim['k'][i]:.5f}   ρ = {rho_col(rho_txt)}   период {per_txt}"),
        L(f"  ОЗР {orm_col(orm_txt)}   АЗ-5: {az}   Xe-135 {sim['xe'][i]:.3f} (отн.)"),
        L(f"  ПАР в ТК {sim['alpha'][i]*100:5.1f} %   РАСХОД {sim['flow'][i]:6.0f} кг/с   ДАВЛЕНИЕ БС {sim['patm'][i]:5.1f} ат"),
        L(f"  T топлива: сред. {sim['tf'][i]:5.0f} K   макс. {t_loc:5.0f} K   (плавление 3100 K)"),
        L(dim(f"  СПЕКТР (собств. вектор G): быстр {spec[0]*100:5.2f}%  эпитерм {spec[1]*100:5.2f}%  тепл {spec[2]*100:5.2f}%")),
        L(cya("╟────────────────────────────── ЖУРНАЛ ──────────────────────────────────╢")),
    ]
    for ln in log_lines[-12:]:
        lines.append(L("  " + ln))
    for _ in range(12 - len(log_lines[-12:])):
        lines.append("")
    if extra:
        lines += [L(x) for x in extra]
    sys.stdout.write("\033[H" if C.on else "\n")
    sys.stdout.write("\n".join(ln + ("\033[K" if C.on else "") for ln in lines) + "\n")
    if C.on:
        sys.stdout.write("\033[J")
    sys.stdout.flush()


def fmt_event(t, level, text):
    stamp = clock(t)
    if level == "info":
        return dim(stamp) + "  " + text
    if level == "warn":
        return dim(stamp) + "  " + yel(text)
    if level == "alarm":
        return dim(stamp) + "  " + red(text)
    return dim(stamp) + "  " + inv(" " + text + " ")


def decision(sim, fast, auto):
    i = np.searchsorted(sim["t"], T_01225)
    orm = sim["orm"][i]
    print()
    print(red(f"  СКАЛА, распечатка 01:22:30:  ОЗР = {orm:.1f} стержней.  Минимум по регламенту — 15."))
    print(yel("  Регламент требует немедленно заглушить реактор."))
    if fast or auto:
        print(dim("  Товарищ Дятлов, продолжить испытание? [да/нет]: да (авто)"))
    else:
        ans = input(yel("  Товарищ Дятлов, продолжить испытание? [да/нет]: ")).strip().lower()
        if ans.startswith(("н", "n")):
            slow_print(dim("  История не знает сослагательного наклонения. Испытание продолжается."), 0.03, fast)
        else:
            slow_print(dim("  Принято. Готовимся к испытанию."), 0.03, fast)
    pause(1.0, fast)
    clear()


def playback(sim, fast, auto):
    events = build_events(sim)
    t_end = sim["t"][-1]
    segments = [  # (sim start, sim end, real seconds)
        (0.0, T_0028, 6.0),
        (T_0028, T_0100, 6.0),
        (T_0100, T_01225, 5.0),
        (T_01225, T_TEST, 2.0),
        (T_TEST, T_AZ5, 7.0),
        (T_AZ5, t_end, 10.0),
    ]
    fps = 12
    log_lines, ev_i = [], 0
    clear()
    for seg_no, (a, b, real) in enumerate(segments):
        if seg_no == 3:
            decision(sim, fast, auto)
        n = max(2, int(real * fps))
        seg_start = time.monotonic()
        for j in range(n + 1):
            tt = a + (b - a) * j / n
            i = min(int(np.searchsorted(sim["t"], tt)), len(sim["t"]) - 1)
            while ev_i < len(events) and events[ev_i][0] <= sim["t"][i]:
                log_lines.append(fmt_event(*events[ev_i]))
                ev_i += 1
            shake = 0
            if sim["t"][i] > T_AZ5:
                if sim["rho"][i] > 1.0 and random.random() < min(0.6, (sim["rho"][i] - 1.0) * 1.5):
                    log_lines.append(fmt_event(sim["t"][i], "alarm", random_error()))
                if sim["P"][i] > P_NOM:
                    shake = random.randint(0, 3)
            render(sim, i, log_lines, shake)
            if not fast:   # keep to the wall clock even if drawing is slow
                time.sleep(max(0.0, seg_start + real * j / n - time.monotonic()))
    return log_lines


def finale(sim, log_lines, fast):
    t = sim["t"][-1]
    i = len(sim["t"]) - 1
    log_lines.append(fmt_event(t, "boom", "РАЗРЫВ ТЕХНОЛОГИЧЕСКИХ КАНАЛОВ. ПОВЫШЕНИЕ ДАВЛЕНИЯ В РЕАКТОРНОМ ПРОСТРАНСТВЕ."))
    log_lines.append(fmt_event(t + 0.4, "boom", "СТЕРЖНИ СУЗ ОСТАНОВИЛИСЬ НЕ ДОЙДЯ ДО НИЖНИХ КОНЦЕВИКОВ."))
    log_lines.append(fmt_event(t + 0.6, "boom", "ОБЕСТОЧИВАНИЕ МУФТ СЕРВОПРИВОДОВ СУЗ. НЕТ НАПРЯЖЕНИЯ 48 В."))
    for k in range(30):
        garbage = [
            red(f"  МОЩНОСТЬ: {random.randint(30000, 999999):>7d} МВт ???   k_эфф {random.uniform(1.01, 9.99):.5f}   ρ = {random.uniform(2, 99):.1f} β"),
            red(f"  ДАВЛЕНИЕ БС: {random.choice(['####', 'ERR', str(random.randint(100, 999))])} ат   ПАР: {random.randint(90, 100)} %   T топлива: {random.choice(['>3100', '####', 'НЕТ ДАННЫХ'])}"),
            red(f"  ДОЗИМЕТР: ЗАШКАЛ (предел шкалы 3.6 Р/ч)   РАДИАЦИЯ: {random.choice(['????', 'ЗАШКАЛ', '#####'])}"),
            inv("  ВНИМАНИЕ! ВНИМАНИЕ!  VNIMANIYE! VNIMANIYE!  ") if k % 2 == 0 else red("  ВНИМАНИЕ! ВНИМАНИЕ!  VNIMANIYE! VNIMANIYE!"),
        ]
        if random.random() < 0.7:
            log_lines.append(fmt_event(t + 0.05 * k, "alarm", random_error()))
        render(sim, i, log_lines, shake=random.randint(0, 6), extra=garbage)
        pause(0.1, fast)
    clear()
    for line in ["", "", inv("   В З Р Ы В   ") + "   " + red("01:23:4x"), "",
                 red("   СВЯЗЬ С ЭНЕРГОБЛОКОМ № 4 ПОТЕРЯНА."), "",
                 dim("   . . . . . . . . . . . . . . . . . . . ."), ""]:
        slow_print(line, 0.03, fast)
        pause(0.25, fast)


def summary(sim):
    t, P, rho = sim["t"], sim["P"], sim["rho"]
    m = t >= T_AZ5
    i_pc = np.argmax((rho >= 1.0) & m)
    print(bold("ИТОГ (summary of the simulated night)"))
    i0225 = np.searchsorted(t, T_01225)
    print(f"  ORM at 01:22:30 ............ {sim['orm'][i0225]:.1f} rods (regulations: at least 15)")
    print(f"  Power at test start ........ {P[np.searchsorted(t, T_TEST)]/1e6:.0f} MW (planned 700-1000)")
    if ((rho >= 1.0) & m)[i_pc]:
        print(f"  Prompt critical (ρ ≥ β) .... {clock(t[i_pc], 2)}, {t[i_pc]-T_AZ5:.2f} s after AZ-5")
    print(f"  Peak power ................. {P.max()/1e6:,.0f} MW = {P.max()/P_NOM:.0f}× nominal")
    if sim["boom_t"] is not None:
        print(f"  Fuel melting point reached . {clock(sim['boom_t'], 2)}, {sim['boom_t']-T_AZ5:.2f} s after AZ-5")
        print(f"  AZ-5 rods reached .......... {ROD_SPEED*(sim['boom_t']-T_AZ5):.2f} m of 7 m")


def save_plot(sim, path="chernobyl_sim.png"):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        print(dim("  (matplotlib not installed — no plot)"))
        return
    t = sim["t"]
    hours = (t + T0_CLOCK) / 3600.0
    fig, ax = plt.subplots(2, 3, figsize=(16, 8.5))
    az5_h = (T_AZ5 + T0_CLOCK) / 3600
    def hfmt(a):
        ticks = a.get_xticks()
        a.set_xticks(ticks)
        a.set_xticklabels([f"{int(h)%24:02d}:{int(round((h%1)*60))%60:02d}" for h in ticks])
    a = ax[0, 0]; a.semilogy(hours, sim["P"] / 1e6, lw=1, label="power"); a.semilogy(hours, sim["setp"], "k--", lw=0.8, label="regulator setpoint")
    a.set_title("Power, whole night (MW, log)"); a.axvline(az5_h, color="r", lw=0.8); a.legend(fontsize=8); hfmt(a)
    a = ax[0, 1]; a.plot(hours, sim["orm"], label="ORM (rods)"); a.axhline(15, color="r", ls=":", label="minimum 15")
    a2 = a.twinx(); a2.plot(hours, sim["xe"], color="purple", label="Xe-135 (rel.)"); a2.set_ylabel("Xe-135", color="purple")
    a.set_title("Rods out as xenon builds up"); a.legend(fontsize=8, loc="upper right"); hfmt(a)
    a = ax[0, 2]; a.plot(hours, sim["alpha"] * 100, label="steam void %"); a2 = a.twinx()
    a2.plot(hours, sim["flow"], color="gray", label="flow"); a2.set_ylabel("flow kg/s", color="gray")
    a.set_title("Steam voids and coolant flow"); a.legend(fontsize=8); hfmt(a)
    z = t >= T_AZ5 - 40
    ts = t[z] - T_AZ5
    a = ax[1, 0]; a.semilogy(ts, sim["P"][z] / 1e6); a.axvline(0, color="r", lw=0.8, label="AZ-5")
    a.axhline(P_NOM / 1e6, color="k", ls=":", label="nominal 3200 MW"); a.set_title("Last 40 s: power (MW, log)")
    a.set_xlabel("s after AZ-5 (01:23:40)"); a.legend(fontsize=8)
    a = ax[1, 1]; a.plot(ts, sim["rho"][z]); a.axhline(1.0, color="r", ls="--", label="ρ = β (prompt critical)")
    a.axvline(0, color="r", lw=0.8); a.set_title("Last 40 s: reactivity (in units of β)"); a.set_xlabel("s after AZ-5"); a.legend(fontsize=8)
    a = ax[1, 2]; a.plot(ts, T_COOL + PEAKING * (sim["tf"][z] - T_COOL), label="hottest fuel (K)")
    a.axhline(T_MELT, color="r", ls="--", label="UO2 melts"); a2 = a.twinx(); a2.plot(ts, sim["alpha"][z] * 100, color="orange", label="void %")
    a2.set_ylabel("void %", color="orange"); a.set_title("Last 40 s: fuel temperature and voids"); a.set_xlabel("s after AZ-5"); a.legend(fontsize=8)
    fig.suptitle("Chernobyl unit 4, 25/26 April 1986 — toy model on the calibrated neutron matrix")
    fig.tight_layout()
    fig.savefig(path, dpi=130)
    print(dim(f"  Plot saved: {path}"))


# =====================================================================
# 6. MAIN
# =====================================================================
def main():
    ap = argparse.ArgumentParser(description="Chernobyl unit 4 control room (toy model)")
    ap.add_argument("--fast", action="store_true", help="no delays, no login")
    ap.add_argument("--auto", action="store_true", help="skip login and questions, but play in real time")
    ap.add_argument("--no-plot", action="store_true")
    ap.add_argument("--no-color", action="store_true")
    ap.add_argument("--seed", type=int, default=None)
    args = ap.parse_args()

    if os.name == "nt":
        os.system("")                    # enable ANSI colours on Windows terminals
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    C.on = not args.no_color
    random.seed(args.seed)

    boot(args.fast)
    if not login(args.fast, args.auto):
        return
    slow_print(dim("СКАЛА: расчёт состояния активной зоны ... "), 0.01, args.fast)
    sim = simulate()
    log_lines = playback(sim, args.fast, args.auto)
    if sim["boom_t"] is not None:
        finale(sim, log_lines, args.fast)
    summary(sim)
    if not args.no_plot:
        save_plot(sim)


if __name__ == "__main__":
    main()
