// One AudioContext (DESIGN §7), created by the first start(). Before any user input the browser
// may keep it suspended; a start() inside a click or key press then runs it. Buses sfx,
// ambience, alarms, voice, music -> master. suspend()/resume() follow pause. M mutes master.
// panner(pos, bus) makes a positional source input; listen(camera) runs every frame.
import { ui } from '../ui.js';

const MASTER = 0.8;
const BUS_NAMES = ['sfx', 'ambience', 'alarms', 'voice', 'music'];
const PANNER = { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 2, rolloffFactor: 1 };

export function makeEngine() {
  let ctx = null, master = null, muted = false;
  const buses = {}, started = [];
  const fwd = { x: 0, y: 0, z: -1 };

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || ui.mode === 'journal' || !master) return;
    muted = !muted;
    master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.02);
  });


  const api = {
    get ctx() { return ctx; },
    buses,
    onStart(fn) { started.push(fn); },
    start() {
      if (!ctx) {
        ctx = new AudioContext();
        master = new GainNode(ctx, { gain: MASTER });
        master.connect(ctx.destination);
        for (const n of BUS_NAMES) { buses[n] = new GainNode(ctx); buses[n].connect(master); }
        for (const f of started) f(ctx);
      }
      ctx.resume();
    },
    // Resolves true once the context runs, or false if it still doesn't after `ms`.
    running(ms) {
      return new Promise((done) => {
        const check = () => { if (ctx.state === 'running') done(true); };
        ctx.addEventListener('statechange', check);
        setTimeout(() => { ctx.removeEventListener('statechange', check); done(false); }, ms);
        check();
      });
    },
    suspend() { if (ctx) ctx.suspend(); },
    resume() { if (ctx) ctx.resume(); },
    // Positional input node at pos ({x, y, z}); connect sources to it. move() it later if needed.
    panner(pos, bus = 'sfx', opts = {}) {
      const p = new PannerNode(ctx, { ...PANNER, ...opts, positionX: pos.x, positionY: pos.y, positionZ: pos.z });
      p.connect(typeof bus === 'string' ? buses[bus] : bus);
      return p;
    },
    move(p, pos) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; },
    listen(camera) {
      if (!ctx) return;
      const l = ctx.listener, e = camera.matrixWorld.elements;
      fwd.x = -e[8]; fwd.y = -e[9]; fwd.z = -e[10];
      const p = camera.position;
      if (l.positionX) {                         // no allocations: runs every frame
        l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
        l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
        l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
      } else {                                   // Firefox
        l.setPosition(p.x, p.y, p.z);
        l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
      }
    },
  };
  return api;
}
