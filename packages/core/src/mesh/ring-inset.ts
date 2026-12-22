// Odsazení obrysu dovnitř / ven se zachovaným počtem bodů (navrh-3d-tvary 5.1, T3): zaoblení okraje a dna přechodu
// a obrys „offset“. Hrany se posouvají rovnoběžně; hrana, která se zkrátí na nulu, zmizí a její krajní body
// jdou dál společně (zaoblený roh menší než odsazení se tak zúží na ostrý). Obrys, který se celý uzavře, nejde.
import type { Vec2 } from '../geometry/index.ts';
import { at } from './types.ts';

const EPS = 1e-9;

/** Dva body obrysu na stejném místě. */
export const samePoint = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-7;

interface Group {
  readonly p: Vec2;
  /** Indexy bodů obrysu, které leží v tomto místě. */
  readonly idx: readonly number[];
}
/** Hrana za skupinou: směr (jednotkový). */
type Dir = Vec2;

/** Rychlost bodu mezi hranami a, b při posunu hran o 1 dovnitř (vlevo od směru). */
function velocity(a: Dir, b: Dir): Vec2 | null {
  const k = 1 + a.x * b.x + a.y * b.y;
  return k < 1e-6 ? null : { x: (-a.y - b.y) / k, y: (a.x + b.x) / k };
}

/** Skupiny shodných bodů a směry hran mezi nimi. */
function groupsOf(ring: readonly Vec2[]): { groups: Group[]; dirs: Dir[] } {
  const groups: { p: Vec2; idx: number[] }[] = [];
  ring.forEach((p, i) => {
    const last = groups.at(-1);
    if (last && samePoint(last.p, p)) last.idx.push(i);
    else groups.push({ p, idx: [i] });
  });
  const [first, last] = [groups[0], groups.at(-1)];
  if (first && last && first !== last && samePoint(first.p, last.p)) {
    first.idx.push(...last.idx);
    groups.pop();
  }
  const dirs = groups.map((g, i) => {
    const q = at(groups, (i + 1) % groups.length).p;
    const l = Math.hypot(q.x - g.p.x, q.y - g.p.y);
    return { x: (q.x - g.p.x) / l, y: (q.y - g.p.y) / l };
  });
  return { groups, dirs };
}

/** Body a středy hran odsazeného obrysu jsou od původního aspoň `d` – jinak se protilehlé hrany přešly (úzký krček). */
function clear(ring: readonly Vec2[], groups: readonly Group[], d: number): boolean {
  const need = (d - 1e-3 * (1 + d)) ** 2;
  // I středy hran: krček přejdou jen hrany, jeho rohy zůstanou dost daleko.
  const mids = groups.map(({ p }, i) => {
    const q = at(groups, (i + 1) % groups.length).p;
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  });
  const sides = ring.map((a, i) => {
    const b = at(ring, (i + 1) % ring.length);
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    return { a, dx, dy, l2: dx * dx + dy * dy, cx: a.x + dx / 2, cy: a.y + dy / 2 };
  });
  const near = (p: Vec2) => {
    for (const { a, dx, dy, l2, cx, cy } of sides) {
      // Vzdálená strana (podle obálky) nerozhoduje – většina jich je daleko.
      if (Math.abs(p.x - cx) > Math.abs(dx) / 2 + d || Math.abs(p.y - cy) > Math.abs(dy) / 2 + d) continue;
      const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
      if ((p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2 < need) return true;
    }
    return false;
  };
  return !groups.some((g) => near(g.p)) && !mids.some(near);
}

/** Obrys (proti směru hodin) odsazený o `d` dovnitř (záporné ven); null = nevejde se. */
export function insetRing(ring: readonly Vec2[], d: number): Vec2[] | null {
  if (Math.abs(d) < EPS) return [...ring];
  let { groups, dirs } = groupsOf(ring);
  const sign = Math.sign(d);
  let left = Math.abs(d);
  while (groups.length >= 3) {
    const n = groups.length;
    const vel = groups.map((_, i) => velocity(at(dirs, (i + n - 1) % n), at(dirs, i)));
    if (vel.some((v) => !v)) return null;
    const v = vel as Vec2[];
    // Nejbližší hrana, která se zkrátí na nulu.
    let [when, which] = [left, -1];
    groups.forEach((g, i) => {
      const j = (i + 1) % n;
      const [e, q] = [at(dirs, i), at(groups, j).p];
      const len = (q.x - g.p.x) * e.x + (q.y - g.p.y) * e.y;
      const rate = sign * ((at(v, j).x - at(v, i).x) * e.x + (at(v, j).y - at(v, i).y) * e.y);
      if (rate < -EPS && Math.max(0, -len / rate) < when) [when, which] = [Math.max(0, -len / rate), i];
    });
    groups = groups.map((g, i) => ({
      p: { x: g.p.x + sign * when * at(v, i).x, y: g.p.y + sign * when * at(v, i).y },
      idx: g.idx,
    }));
    left -= when;
    if (which < 0) {
      const out: Vec2[] = [...ring];
      for (const g of groups) for (const i of g.idx) out[i] = g.p;
      return clear(ring, groups, Math.abs(d)) ? out : null;
    }
    const j = (which + 1) % n;
    const merged: Group = { p: at(groups, which).p, idx: [...at(groups, which).idx, ...at(groups, j).idx] };
    groups = groups.flatMap((g, i) => (i === which ? [merged] : i === j ? [] : [g]));
    dirs = dirs.filter((_, i) => i !== which);
    // Sloučená skupina leží na místě `which`; při sloučení přes konec pole zůstává pořadí hran.
    if (j === 0) groups = [at(groups, groups.length - 1), ...groups.slice(0, -1)];
  }
  return null;
}
