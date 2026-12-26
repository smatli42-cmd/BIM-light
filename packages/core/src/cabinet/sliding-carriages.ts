// Vozíky, vodítka a rámy křídel posuvných dveří jako kvádry (docs/navrh-posuvne-dvere.md 3). Mezi boky je kolečko
// pod křídlem a vodítko nad ním; před korpusem drží křídlo úhelníky: nahoře na pojezdu, dole ve vodítku pod dnem –
// přední křídlo má rameno, které vede nad zadním a pod ním.
import type { LocalBox } from './frame.ts';
import { leafFront, railYs, wheelAxis, type SlideMeasures } from './sliding-measures.ts';
import { slidingSpec } from './sliding-systems.ts';
import type { SlidingTrack } from './sliding-tracks.ts';
import { wingTrack } from './sliding.ts';
import type { SlidingDoors } from './types.ts';

/** Vozík: délka po šířce křídla a vzdálenost od kraje křídla. */
const LONG = 60;
const FROM_EDGE = 40;
/** Tloušťka plechu úhelníku a výška jeho listu na zadní ploše křídla. */
const PLATE = 2.5;
const LEAF_PLATE = 50;
/** Rameno předního křídla nad zadním a pod ním. */
const OVER = 4;

type Strip = Omit<LocalBox, 'x' | 'dx'>;
const strip = (y0: number, y1: number, z0: number, z1: number): Strip => ({
  y: y0,
  dy: y1 - y0,
  z: z0,
  dz: z1 - z0,
});

/** Mezi boky: kolečko pod křídlem v kolejnici, nahoře vodítko v horním profilu. */
function insetStrips(
  sl: SlidingDoors,
  m: SlideMeasures,
  k: LocalBox,
  t: number,
  z: [number, number],
): Strip[] {
  const y = wheelAxis(sl, m, t);
  const mid = leafFront(sl, m, t) + m.leaf / 2;
  const slim = sl.system === 'small';
  const top = k.z + k.dz;
  // Horní vodítko šatní skříně jsou dvě kolečka mezi stojinami, u malé skříňky odpružený kolík v drážce.
  const half = slim ? 1.5 : Math.max(4, Math.min(m.leaf / 2, m.pitch / 2 - 3));
  const at = slim ? y : mid;
  return [
    strip(y - 1.5, y + 1.5, z[0], k.z),
    strip(at - half, at + half, top, slim ? z[1] : Math.min(top + 11, z[1])),
  ];
}

/** Před korpusem: list na zadní ploše křídla a rameno do pojezdu a do vodítka. */
function frontStrips(
  sl: SlidingDoors,
  m: SlideMeasures,
  k: LocalBox,
  t: number,
  z: [number, number],
): Strip[] {
  const back = leafFront(sl, m, t) + m.leaf;
  const outer = t > 0;
  // Zadní křídlo bere přední kolej, přední křídlo tu vzdálenější.
  const lane = (where: 'top' | 'bottom') => {
    const ys = railYs(sl, m, where);
    const [y0, y1] = ys[ys.length > 1 && outer ? 1 : 0] as [number, number];
    if (ys.length > 1) return (y0 + y1) / 2;
    // Společný profil: pojezd nese obě kolečka za svým okrajem, vodítko má pro každé křídlo svou komoru.
    return y0 + (y1 - y0) * (outer ? 0.75 : where === 'top' ? 0.45 : 0.25);
  };
  const [zb, zt] = [k.z, k.z + k.dz];
  const over = outer ? OVER : slidingSpec(sl).joint.top ? -PLATE : 1;
  // Ramena procházejí pod vodítkem, každé ve své výšce.
  const under = outer ? OVER : 0.5;
  // Mezi křídla se list vejde jen do mezery.
  const plate = Math.min(PLATE, m.gap / 2, m.setback / 2);
  const [ty, by] = [lane('top'), lane('bottom')];
  return [
    strip(back, back + plate, zt - LEAF_PLATE, zt + over),
    strip(back, ty + 1.5, zt + over, zt + over + PLATE),
    strip(ty - 1.5, ty + 1.5, z[1], zt + over),
    strip(back, back + plate, zb - under, zb + LEAF_PLATE),
    strip(back, by + 1.5, zb - under - PLATE, zb - under),
    strip(by - 1.5, by + 1.5, zb - under, z[0]),
  ].filter((r) => r.dy > 0.1 && r.dz > 0.1);
}

/** Vozíky a vodítka jednoho křídla: u obou krajů stejné. */
export function rollerBoxes(
  sl: SlidingDoors,
  m: SlideMeasures,
  k: LocalBox,
  i: number,
  tracks: readonly SlidingTrack[],
): LocalBox[] {
  const t = wingTrack(sl, i);
  const box = (where: 'bottom' | 'top') => (tracks.find((x) => x.where === where) as SlidingTrack).box;
  const [b, u] = [box('bottom'), box('top')];
  const strips =
    slidingSpec(sl).mount === 'front'
      ? // Konce ramen: na dně pojezdu nahoře, pod stropem vodítka dole.
        frontStrips(sl, m, k, t, [b.z + b.dz - 4, u.z + 4])
      : insetStrips(sl, m, k, t, [b.z + 2, u.z + u.dz - 2]);
  return [k.x + FROM_EDGE, k.x + k.dx - FROM_EDGE - LONG].flatMap((x) =>
    strips.map((r) => ({ ...r, x, dx: LONG })),
  );
}

/** Šířka čelní plochy rámu. */
export const FRAME_FACE = 25;

/** Hliníkový rám křídla: prstenec před výplní a za ní (výplň je v drážce mezi nimi). */
export function frameBoxes(k: LocalBox, depth: number): LocalBox[][] {
  const y0 = k.y + (k.dy - depth) / 2;
  const f = FRAME_FACE;
  // Vodorovné profily jsou mělčí než svislé (Slido 45: 13 a 32 mm).
  const slim = Math.min(depth, 19);
  const s0 = k.y + (k.dy - slim) / 2;
  const ring = (a: number, b: number, sa: number, sb: number): LocalBox[] =>
    [
      { x: k.x, dx: f, y: a, dy: b - a, z: k.z, dz: k.dz },
      { x: k.x + k.dx - f, dx: f, y: a, dy: b - a, z: k.z, dz: k.dz },
      { x: k.x + f, dx: k.dx - 2 * f, y: sa, dy: sb - sa, z: k.z, dz: f },
      { x: k.x + f, dx: k.dx - 2 * f, y: sa, dy: sb - sa, z: k.z + k.dz - f, dz: f },
    ].filter((b) => b.dy > 0.1);
  const rear = k.y + k.dy;
  return [ring(y0, k.y, s0, k.y), ring(rear, y0 + depth, rear, s0 + slim)];
}
