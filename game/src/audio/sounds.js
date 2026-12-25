// The single map from game actions (cues.js names, event levels) to sounds (DESIGN §7).
// samples: names under game/audio/sfx/ (one picked at random); synth: a synth.js function
// name; rate / gain: sample playback rate and level; synthGain: a cue's synth level.
// Continuous sounds (room tone, whine, rumble, phone ring, printer, siren) live in their own
// modules.
const flip = ['foley/bookFlip1', 'foley/bookFlip2', 'foley/bookFlip3'];
const place = ['foley/bookPlace1', 'foley/bookPlace2', 'foley/bookPlace3'];

export const SOUNDS = {
  // Documents (reader), the shift logbook (it opens in the reader), job sheet, diary.
  'doc.open': { samples: flip, gain: 0.9 },
  'doc.page': { samples: flip, gain: 0.9 },
  'doc.close': { samples: place, gain: 0.6 },
  'sheet.open': { samples: flip, gain: 0.5 },
  'sheet.close': { samples: place, gain: 0.4 },
  'diary.open': { samples: ['foley/bookOpen'], gain: 1.3 },
  'diary.close': { samples: ['foley/bookClose'], gain: 0.6 },
  // Buttons and switches: metal click plus a relay behind the panel.
  'button': { samples: ['foley/metalClick'], synth: 'relay', gain: 1.4 },
  'line.key': { samples: ['foley/metalClick'], synth: 'relay', gain: 1.4, rate: 1.15 },
  'radio.power': { samples: ['foley/metalClick'], gain: 1.2, rate: 0.8 },
  'radio.next': { samples: ['foley/metalClick'], gain: 1.2, rate: 1.3 },
  'phone.pickup': { samples: ['foley/metalLatch'], gain: 0.7, rate: 1.1 },
  'az5.seal': { samples: ['foley/metalLatch'], gain: 0.8, rate: 1.25 },
  'az5.cover': { samples: ['foley/metalLatch'], gain: 0.8, rate: 0.85 },
  'az5.press': { samples: ['foley/metalClick'], synth: 'relay', gain: 1.6, rate: 0.9 },
  // Main menu: highlight moved, item selected, greyed-out item clicked.
  'menu.move': { synth: 'relay', synthGain: 0.2 },
  'menu.select': { samples: ['foley/metalClick'], synth: 'relay', gain: 1.5, rate: 0.75 },
  'menu.off': { samples: ['foley/bookPlace1'], gain: 0.5, rate: 0.7 },
  // Back door.
  'door.open': { samples: ['foley/doorOpen_1', 'foley/doorOpen_2'], gain: 1 },
  'door.rattle': { samples: ['foley/doorClose_1', 'foley/doorClose_2', 'foley/doorClose_3', 'foley/doorClose_4'], gain: 0.9 },
  // Timeline events by level (alarms.js). `boom` has no sound of its own: the siren starts
  // only at the actual explosion.
  'event.info': { synth: 'relay', gain: 0.6 },
  'event.warn': { synth: 'chime' },
  'event.alarm': { synth: 'klaxon' },
};

export const FOOTSTEPS = Array.from({ length: 10 }, (_, i) => `footsteps/footstep0${i}`);

export const ALL_SAMPLES = [...Object.values(SOUNDS).flatMap((s) => s.samples || []), ...FOOTSTEPS];
