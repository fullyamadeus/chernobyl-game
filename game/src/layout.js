// Room dimensions and the arc the panel wall and desks follow.
// Room is 25 x 12 m, ceiling 4 m. Panel wall at -z, door at +z.

export const ROOM = { w: 25, d: 12, h: 4 };
export const ARC = { cx: 0, cz: 39.5, r: 45 };  // panel faces sit on this circle

// Position and Y rotation (facing the arc centre) for a point on the arc
// at lateral position x, moved `inset` metres in from the panel wall.
export function onArc(x, inset = 0) {
  const r = ARC.r - inset;
  const a = Math.asin(x / r);
  return { x: ARC.cx + r * Math.sin(a), z: ARC.cz - r * Math.cos(a), rotY: -a };
}

// Desk positions (lateral x along the arc).
export const DESKS = {
  siur: -6.5,
  sib: -1.0,
  sit: 4.5,
};
