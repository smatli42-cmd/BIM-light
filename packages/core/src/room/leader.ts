// Odkazová čára razítka místnosti (pokyn uživatele 2026-11-30; Revit Room Tag – Leader, Attached / Free
// End, Elbow; Archicad Zone Stamp s odkazem). Pravidla v jádře, platí pro myš i AI: čára míří na střed
// celého bloku razítka (připomínka uživatele 2026-11-30) a začíná na jeho okraji (nikdy přes text); blok
// se počítá z řádků podle stylu, takže se čára po změně obsahu razítka přepočítá sama. Lomí se v uložených
// bodech a končí v místnosti (výchozí bod uvnitř). Bod lomu v přímce se sousedy se zruší (Revit: srovnaný
// lom zmizí).
import type { Vec2 } from '../geometry/index.ts';
import type { Room, RoomTagLeader } from './types.ts';

/** Mezera mezi textem razítka a začátkem čáry na papíře (mm). */
export const LEADER_GAP_MM = 1;
/** Bod lomu blíž přímce sousedů než tolik mm se zruší. */
const STRAIGHT_MM = 1;

/** Konec čáry: uložený, jinak bod uvnitř místnosti (Revit Attached End). */
export const leaderEnd = (r: Room, l: RoomTagLeader): Vec2 => l.end ?? r.seed;

/** Obdélník razítka: střed a poloviční šířka / výška (mm modelu). */
export interface StampBox {
  readonly c: Vec2;
  readonly halfW: number;
  readonly halfH: number;
}

/** Bod na okraji obdélníku (s mezerou) na spojnici středu a bodu `toward`; bod uvnitř = střed. */
function edgeToward(box: StampBox, toward: Vec2, gap: number): Vec2 {
  const d = { x: toward.x - box.c.x, y: toward.y - box.c.y };
  const k = Math.min(
    d.x ? (box.halfW + gap) / Math.abs(d.x) : Infinity,
    d.y ? (box.halfH + gap) / Math.abs(d.y) : Infinity,
  );
  return k >= 1 ? box.c : { x: box.c.x + d.x * k, y: box.c.y + d.y * k };
}

/**
 * Začátek čáry na okraji razítka, čára míří na střed bloku. Rovná: na spojnici středu a konce. Lomená
 * (Revit: rameno k boku popisky): když je první lom vedle bloku, začíná na boku ve výšce středu bloku,
 * jinak (lom nad / pod blokem) na spojnici se středem.
 */
export function leaderStart(box: StampBox, toward: Vec2, gap: number, elbow = false): Vec2 {
  const dx = toward.x - box.c.x;
  if (elbow && Math.abs(dx) > box.halfW + gap)
    return { x: box.c.x + Math.sign(dx) * (box.halfW + gap), y: box.c.y };
  return edgeToward(box, toward, gap);
}

/** Celá čára: začátek na razítku, body lomu, konec. */
export function leaderPath(r: Room, l: RoomTagLeader, box: StampBox, gap: number): Vec2[] {
  const end = leaderEnd(r, l);
  const start = leaderStart(box, l.elbows[0] ?? end, gap, l.elbows.length > 0);
  return [start, ...l.elbows, end];
}

/** Vzdálenost bodu od úsečky. */
function segDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/**
 * Body lomu bez zbytečných: lom v přímce mezi sousedy (začátek = střed razítka) nebo splývající se
 * sousedem se zruší.
 */
export function cleanElbows(from: Vec2, elbows: readonly Vec2[], end: Vec2): Vec2[] {
  const out = [...elbows];
  for (let i = 0; i < out.length;) {
    const prev = out[i - 1] ?? from;
    const next = out[i + 1] ?? end;
    if (segDistance(out[i] as Vec2, prev, next) < STRAIGHT_MM) out.splice(i, 1);
    else i++;
  }
  return out;
}

/** Odkazová čára s vyčištěnými lomy (střed razítka jako začátek pro kontrolu přímky). */
export function cleanLeader(r: Room, l: RoomTagLeader, stamp: Vec2): RoomTagLeader {
  return { ...l, elbows: cleanElbows(stamp, l.elbows, leaderEnd(r, l)) };
}

/** Počet bodů, které jde táhnout: body lomu (0…n−1) a konec (n). */
export const leaderPointCount = (l: RoomTagLeader): number => l.elbows.length + 1;

/** Posun bodu: index < počet lomů = bod lomu, jinak konec čáry. */
export function moveLeaderPoint(l: RoomTagLeader, index: number, p: Vec2): RoomTagLeader {
  if (index >= l.elbows.length) return { ...l, end: p };
  return { ...l, elbows: l.elbows.map((q, i) => (i === index ? p : q)) };
}

/** Nový bod lomu v úseku `segment` (0 = od razítka k prvnímu bodu; Revit Add Elbow). */
export function addElbow(l: RoomTagLeader, segment: number, p: Vec2): RoomTagLeader {
  const i = Math.max(0, Math.min(segment, l.elbows.length));
  return { ...l, elbows: [...l.elbows.slice(0, i), p, ...l.elbows.slice(i)] };
}

export function removeElbow(l: RoomTagLeader, index: number): RoomTagLeader {
  return { ...l, elbows: l.elbows.filter((_, i) => i !== index) };
}

/** Body čáry po transformaci (přesun, kopie, zrcadlení místnosti). */
export function mapLeader(l: RoomTagLeader, f: (p: Vec2) => Vec2): RoomTagLeader {
  return { ...l, elbows: l.elbows.map(f), ...(l.end && { end: f(l.end) }) };
}
