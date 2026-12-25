#!/usr/bin/env python3
"""Generate the phone and intercom voice lines (DESIGN §7 "Voices") with Piper.

Reads game/audio/voice/lines.json and writes game/audio/voice/<id>.wav (mono, 22.05 kHz,
16-bit) for every entry with a non-empty `tts`. Entries with an empty `tts` (the player's own
words) get no file: the game shows their subtitles only. {surname}, {name}, … in `tts` are
filled with the player's name (RU) from game/src/story/player.js. The wavs are committed, so
the game never needs Piper.

Setup (once):
    python -m venv ~/.venvs/piper && ~/.venvs/piper/bin/pip install piper-tts numpy
Usage:
    ~/.venvs/piper/bin/python tools/gen_voices.py            # only new or changed lines
    ~/.venvs/piper/bin/python tools/gen_voices.py --force    # regenerate every line
    ~/.venvs/piper/bin/python tools/gen_voices.py --only call1 call1_ic
Voices (rhasspy/piper-voices, ru_RU-*-medium) are downloaded to --voices-dir on first use
(default ~/.cache/piper-voices). Licences: CREDITS.md.

Up to date = the wav exists and .gen.json holds the same hash of (tts, voice, settings) for
it: editing an entry, its speaker or the settings below regenerates that line. A wav whose
bytes differ from the generated file recorded in .gen.json (e.g. a real recording dropped in
under the same name) is kept unless --force.

Delivery: one voice + fixed pitch offset per speaker (SPEAKERS); noise_scale / noise_w a
little above the model default (0.5 / 0.333); length_scale varied ±LENGTH_JITTER per line,
seeded by the line id, so a rerun gives the same file. The pitch shift resamples the audio,
so the length scale is pre-scaled to keep the speaking rate.
"""
import argparse
import hashlib
import json
import random
import re
import wave
from pathlib import Path

import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.download_voices import download_voice

ROOT = Path(__file__).resolve().parent.parent
VOICE_DIR = ROOT / 'game' / 'audio' / 'voice'
LINES = VOICE_DIR / 'lines.json'
RECORD = VOICE_DIR / '.gen.json'
PLAYER = ROOT / 'game' / 'src' / 'story' / 'player.js'

RATE = 22050
MODEL = 'ru_RU-{}-medium'
# speaker -> (voice, pitch offset in semitones)
SPEAKERS = {
    'dispatcher': ('dmitri', 0.5),
    'turbine_hall': ('denis', 1.0),
    'electrical_shop': ('ruslan', 0.5),
    'ministry': ('dmitri', -1.5),
    'first_department': ('denis', -2.0),
    'dept_head': ('ruslan', -1.0),
    'akimov': ('denis', 0.0),
}
NOISE_SCALE, NOISE_W = 0.6, 0.45
LENGTH_SCALE, LENGTH_JITTER = 1.0, 0.05
SENTENCE_SILENCE = 0.25           # s between sentences
PAD = 0.08                        # s of silence before and after


def player_names():
    found = re.findall(r"^\s+(\w+): \{ ru: '([^']*)', en: '[^']*' \},?$", PLAYER.read_text(encoding='utf-8'), re.M)
    if not found:
        raise SystemExit(f'no names found in {PLAYER}')
    return dict(found)


def settings(entry, names):
    voice, pitch = SPEAKERS[entry['speaker']]
    tts = re.sub(r'\{(\w+)\}', lambda m: names[m.group(1)], entry['tts'])
    rng = random.Random(entry['id'])
    length = LENGTH_SCALE * (1 + rng.uniform(-LENGTH_JITTER, LENGTH_JITTER))
    return {'voice': voice, 'pitch': pitch, 'length': round(length, 4), 'noise': NOISE_SCALE,
            'noise_w': NOISE_W, 'silence': SENTENCE_SILENCE, 'pad': PAD, 'tts': tts}


def digest(s):
    return hashlib.sha1(json.dumps(s, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


def synth(voice, s):
    ratio = 2 ** (s['pitch'] / 12)               # > 1 = higher and, after resampling, shorter
    cfg = SynthesisConfig(length_scale=s['length'] * ratio, noise_scale=s['noise'],
                          noise_w_scale=s['noise_w'])
    gap = np.zeros(int(s['silence'] * RATE), dtype=np.float32)
    parts = []
    for chunk in voice.synthesize(s['tts'], syn_config=cfg):
        if chunk.sample_rate != RATE:
            raise SystemExit(f'expected {RATE} Hz voices, got {chunk.sample_rate}')
        parts += [chunk.audio_float_array.astype(np.float32), gap]
    audio = np.concatenate(parts[:-1])
    if ratio != 1:
        n = int(len(audio) / ratio)
        audio = np.interp(np.arange(n) * ratio, np.arange(len(audio)), audio).astype(np.float32)
    pad = np.zeros(int(s['pad'] * RATE), dtype=np.float32)
    audio = np.concatenate([pad, audio, pad])
    return (np.clip(audio / max(1e-6, np.abs(audio).max()) * 0.95, -1, 1) * 32767).astype('<i2')


def file_hash(path):
    return hashlib.sha1(path.read_bytes()).hexdigest()[:16]


def write_wav(path, pcm):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm.tobytes())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--force', action='store_true', help='regenerate every line')
    ap.add_argument('--only', nargs='*', help='line ids to consider')
    ap.add_argument('--voices-dir', type=Path, default=Path.home() / '.cache' / 'piper-voices')
    args = ap.parse_args()

    entries = json.loads(LINES.read_text(encoding='utf-8'))
    record = json.loads(RECORD.read_text()) if RECORD.exists() else {}
    names = player_names()
    record = {k: v for k, v in record.items() if any(e['id'] == k for e in entries)}
    voices, made = {}, 0
    for e in entries:
        if not e.get('tts') or (args.only and e['id'] not in args.only):
            continue
        if e['speaker'] not in SPEAKERS:
            raise SystemExit(f"{e['id']}: speaker '{e['speaker']}' has no voice in SPEAKERS")
        s = settings(e, names)
        h, out = digest(s), VOICE_DIR / f"{e['id']}.wav"
        rec = record.get(e['id'])
        if out.exists() and not args.force and rec:
            if rec['hash'] == h:
                continue
            if file_hash(out) != rec['wav']:
                print(f"{e['id']}: kept (not the generated file; --force to replace)")
                continue
        name = MODEL.format(s['voice'])
        if name not in voices:
            model = args.voices_dir / f'{name}.onnx'
            if not model.exists():
                args.voices_dir.mkdir(parents=True, exist_ok=True)
                download_voice(name, args.voices_dir)
            voices[name] = PiperVoice.load(model)
        write_wav(out, synth(voices[name], s))
        record[e['id']] = {'hash': h, 'wav': file_hash(out)}
        made += 1
        print(f"{e['id']}: {s['voice']} {s['pitch']:+} st, length {s['length']}")
    RECORD.write_text(json.dumps(record, indent=1, sort_keys=True) + '\n')
    print(f'{made} generated')


if __name__ == '__main__':
    main()
