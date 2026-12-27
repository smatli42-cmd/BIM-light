// Průřez hrany podhledu (P4): x = 0 je viditelná hrana nižší desky, kladné x míří k vyšší straně (u stěny ke stěně),
// z = 0 spodní líc nižší desky. Desky mají tloušťku za viditelnou plochou. LED pásek má míry profilu z nábytku.
import { LED } from '../cabinet/led.ts';
import { profileBox, profileContour } from '../profile/profile.ts';
import { arc, length, thick, type EdgePart, type EdgePartRole, type XZ } from './edge-path.ts';
import { ringPoints } from './ring.ts';
import type { ProfileDef } from '../profile/types.ts';
import type { CeilingEdgeType } from './edge-types.ts';

export interface EdgeProfile {
  /** Kde končí nižší deska a kde začíná vyšší. */
  readonly lo: number;
  readonly hi: number;
  readonly parts: readonly EdgePart[];
  /** Svislá deska kaslíku (krček) a osa LED pásku v půdorysu. */
  readonly neck: number | null;
  readonly led: number | null;
  /** Rozvinutá šířka viditelných desek: z ní se počítá plocha čel. */
  readonly spread: number;
}

/** Rozměry kolem hrany (mm): rozdíl výšek, tloušťka nižší, čelní a vyšší desky (u volného okraje 0). */
export interface EdgeSizes {
  readonly dz: number;
  readonly low: number;
  readonly face: number;
  readonly high: number;
}

const box = (role: EdgePartRole, x0: number, x1: number, z0: number, z1: number): EdgePart[] =>
  z1 - z0 > 0.5 && x1 - x0 > 0.5 ? [{ role, x0, x1, z0, z1 }] : [];

/** Vzorová římsa, dokud nemá druh vlastní profil (maketa). */
function cornice(w: number, dz: number): XZ[] {
  const k = Math.min(1, dz / 150);
  const mid = Math.max(25 * k + w / 2, dz - 12 - w / 2);
  const flat = (l: XZ[]) => l.map((q) => ({ x: q.x, z: Math.min(q.z, dz) }));
  return [
    { x: 0, z: 0 },
    ...flat(arc(w / 2, 25 * k, w / 2, 180, 90, 9)),
    ...flat(arc(w / 2, mid + w / 2, w / 2, 270, 360, 9)),
    { x: w, z: dz },
  ].filter((q, i, l) => i === 0 || q.z >= (l[i - 1] as XZ).z - 1e-9);
}

/** Vzorová římsa jako obrys pro Editor 2D (y nahoru): z ní začíná kreslení vlastního profilu. */
export function profileTemplate(
  width: number,
  dz: number,
): { points: { x: number; y: number }[]; bulges: number[] } {
  const ring = thick(cornice(width, dz), 12.5, 12.5);
  const points = ring.map((q) => ({ x: Math.round(q.x * 10) / 10, y: Math.round(q.z * 10) / 10 }));
  return { points, bulges: points.map(() => 0) };
}

/** Obrys profilu z knihovny roztažený na šířku `w` a výšku čela. */
function fromProfile(p: ProfileDef, w: number, h: number): XZ[] {
  const b = profileBox(p);
  const c = profileContour(p);
  const [kx, kz] = [w / Math.max(1, b.x1 - b.x0), h / Math.max(1, b.y1 - b.y0)];
  return ringPoints({ points: c.points, bulges: c.bulges }).map((q) => ({
    x: (q.x - b.x0) * kx,
    z: (q.y - b.y0) * kz,
  }));
}

/** Viditelná délka obrysu: od spodní levé strany po pravý horní konec. */
function visible(ring: readonly XZ[]): number {
  const n = ring.length;
  const best = (f: (q: XZ) => number) =>
    ring.reduce((b, q, i) => (f(q) < f(ring[b] as XZ) - 1e-6 ? i : b), 0);
  const [from, to] = [best((q) => q.z * 1e3 + q.x), best((q) => -(q.z * 1e3 + q.x))];
  const steps = (to - from + n) % n;
  return length(Array.from({ length: steps + 1 }, (_, i) => ring[(from + i) % n] as XZ));
}

const ledAt = (x: number, z: number): EdgePart[] =>
  box('led', x - LED.width / 2, x + LED.width / 2, z, z + LED.height);

/** Tvary s deskou podél lomené čáry (šikmé, oblé, schod, vlastní). */
function shaped(t: CeilingEdgeType, z: EdgeSizes, profile: ProfileDef | undefined): EdgeProfile {
  // U volného okraje se deska opře o strop zespodu.
  const dz = z.high ? z.dz : Math.max(1, z.dz - z.face);
  const w = t.width ?? 0;
  const done = (path: XZ[]): EdgeProfile => ({
    lo: 0,
    hi: (path[path.length - 1] as XZ).x,
    parts: [{ role: 'board', points: thick(path, z.face, z.low) }],
    neck: null,
    led: null,
    spread: length(path),
  });
  if (t.kind === 'sloped')
    return done([
      { x: 0, z: 0 },
      { x: dz / Math.tan(((t.angle ?? 45) * Math.PI) / 180), z: dz },
    ]);
  if (t.kind === 'round') {
    const r = Math.min(t.radius ?? 0, dz);
    return done([{ x: 0, z: 0 }, ...arc(r, dz - r, r, 180, 90)]);
  }
  if (t.kind === 'step')
    return done([
      { x: 0, z: 0 },
      { x: 0, z: dz / 2 },
      { x: w, z: dz / 2 },
      { x: w, z: dz },
    ]);
  if (!profile || profileContour(profile).points.length < 3) return done(cornice(w, dz));
  const ring = fromProfile(profile, w, dz + z.face);
  return {
    ...done([
      { x: 0, z: 0 },
      { x: w, z: dz },
    ]),
    parts: [{ role: 'board', points: ring }],
    spread: visible(ring),
  };
}

/** Kaslík s krčkem: LED kaslík a plovoucí hrana. */
function recessed(t: CeilingEdgeType, z: EdgeSizes): EdgeProfile {
  const w = t.width ?? 0;
  // Lem nikdy nezavře mezeru, kterou světlo vychází.
  const lip = t.kind === 'led' ? Math.min(t.height ?? 0, Math.max(z.low, z.dz - 20)) : 0;
  const { strip } = t;
  // Police zavře těleso nahoře a pásek leží uprostřed ní.
  const shelf = strip === 'shelf' ? box('board', -w, -z.face, Math.max(z.low, lip - z.face), lip) : [];
  const at = { face: -w + LED.width / 2, shelf: -w / 2, lip: -z.face - LED.width / 2 }[strip ?? 'lip'];
  const on = { face: z.low, shelf: lip, lip: Math.max(z.low, lip - LED.height) }[strip ?? 'lip'];
  const light = t.kind === 'led' ? at : null;
  return {
    lo: 0,
    hi: -w,
    parts: [
      ...box('board', -z.face, 0, z.low, lip),
      ...box('board', -w - z.face, -w, z.low, z.dz + z.high),
      ...shelf,
      ...(light === null ? [] : ledAt(light, on)),
    ],
    neck: -w,
    led: light,
    spread: lip + z.dz + (shelf.length ? w - lip : 0),
  };
}

/** Průřez hrany; `profile` = průřez z knihovny u vlastního profilu. */
export function edgeProfile(t: CeilingEdgeType, z: EdgeSizes, profile?: ProfileDef): EdgeProfile {
  const face = box('board', -z.face, 0, z.low, z.dz + z.high);
  const plain: EdgeProfile = { lo: 0, hi: 0, parts: face, neck: null, led: null, spread: z.dz };
  const [w, h] = [t.width ?? 0, t.height ?? 0];
  switch (t.kind) {
    case 'led':
    case 'floating':
      return recessed(t, z);
    case 'ledCorner':
      return {
        ...plain,
        lo: -14,
        parts: [
          ...box('board', -z.face, 0, h, z.dz + z.high),
          ...box('metal', -14, 0, 0, h),
          ...box('led', 0, 2, (h - Math.min(h, LED.width)) / 2, (h + Math.min(h, LED.width)) / 2),
        ],
        led: 1,
        spread: z.dz - h,
      };
    case 'sloped':
    case 'round':
    case 'step':
    case 'custom':
      return shaped(t, z, profile);
    case 'curtain':
    case 'curtainLed':
      return curtain(t, z, plain);
    case 'ledWall':
      return {
        ...plain,
        parts: [...box('board', -z.face, 0, z.low, h), ...ledAt(-z.face - LED.width / 2, z.low)],
        led: -z.face - LED.width / 2,
        spread: h,
      };
    case 'gap':
      return { ...plain, lo: -w, parts: box('metal', -w - 1.5, -w, 0, z.low + 10), spread: 0 };
    case 'moulding':
      return { ...plain, parts: [{ role: 'moulding', points: cove(w) }], spread: 0 };
    case 'fixed':
      return { ...plain, parts: [], spread: 0 };
    case 'straight':
      return plain;
  }
}

/** Záclonový kaslík: deska ke stropu, kolejnice na stropě a u varianty s LED pásek na úhelníku pod stropem. */
function curtain(t: CeilingEdgeType, z: EdgeSizes, plain: EdgeProfile): EdgeProfile {
  const [w, h] = [t.width ?? 0, t.height ?? 0];
  const lit = t.kind === 'curtainLed';
  const rails = t.rails === 1 ? [0.55] : [0.4, 0.75];
  return {
    ...plain,
    parts: [
      ...plain.parts,
      ...rails.flatMap((k) => box('metal', w * k - 10, w * k + 10, z.dz - 16, z.dz)),
      ...(lit ? [...box('metal', 0, 26, h - 5, h - 2), ...ledAt(13, h - 2)] : []),
    ],
    led: lit ? 13 : null,
  };
}

/** Štuková lišta v koutu pod podhledem: vydutý průřez, x = 0 na stěně. */
const cove = (w: number): XZ[] => [
  { x: 0, z: 0 },
  { x: -w, z: 0 },
  ...arc(-w, -w, 0.88 * w, 90, 0),
  { x: 0, z: -w },
];
