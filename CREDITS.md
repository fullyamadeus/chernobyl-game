# Credits

## Sound effects
- **RPG Audio** by Kenney (www.kenney.nl), CC0 1.0 (public domain).
  Used: `game/audio/sfx/foley/` (book, page, door and metal sounds) and
  `game/audio/sfx/footsteps/`.

## Voices
Phone and intercom lines (`game/audio/voice/*.wav`) are generated with
[Piper](https://github.com/OHF-Voice/piper1-gpl) (`tools/gen_voices.py`) using voices from
[rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices):
- **ru_RU-denis-medium**: dataset CC0 (OHF-Voice voice-datasets); fine-tuned from the
  rdh base model (CC0).
- **ru_RU-dmitri-medium**: dataset CC0 (OHF-Voice voice-datasets); fine-tuned from the
  hifi_tts_92 base model.
- **ru_RU-ruslan-medium**: RUSLAN corpus (ruslan-corpus.github.io), licence
  CC BY-NC-SA 4.0 (non-commercial, share-alike); fine-tuned from the rdh base model (CC0).
Licences as stated on each voice's model card.

All other sounds (room tone, panel beeps, relays, phone ring, printer, chime,
klaxon, siren, pump whine, rumble, explosion thumps and the ringing tone) are
synthesized in code (`game/src/audio/synth.js`, `ambience.js`, `effects.js`,
`alarms.js`).
