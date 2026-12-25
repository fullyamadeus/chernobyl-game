// The player character (fictional): Марченко Олег Петрович, Dontekhenergo test engineer.
// Voice lines use {surname} and {name} (audio/voice/lines.json); voice.js fills them in for
// the subtitles and tools/gen_voices.py reads this file for the audio. Keep the one-line
// `key: { ru: '…', en: '…' }` form: the script parses it.
export const PLAYER = {
  surname: { ru: 'Марченко', en: 'Marchenko' },
  name: { ru: 'Олег', en: 'Oleg' },
  patronymic: { ru: 'Петрович', en: 'Petrovich' },
};

// Fill {key} with the player's name in the given language.
export const fillName = (text, lang) => text.replace(/\{(\w+)\}/g, (m, k) => (PLAYER[k] ? PLAYER[k][lang] : m));
