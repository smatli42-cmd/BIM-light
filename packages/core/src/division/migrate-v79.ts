// Migrace projektu 79 → 80 (návrh dělení ploch 3.5): plochy přes zóny (`coverings.wallRegions`, obdélníky)
// se převedou na dělení líce – obdélník = až čtyři čáry omezené na obdélník (hrana na okraji líce, u podlahy
// nebo ke stropu čáru nemá) a díl s podpisem „uvnitř obdélníku“. Id dílu = id plochy, takže klíče počátku
// spárořezu `wallId:strana#p1` i částí `#p1/p0` platí dál; pozdější plocha zůstane nahoře (pozdější díl
// má přednost). Jen data, bez geometrie (zmrazený tvar záznamů verze 79).
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

interface Edge79 {
  from: 'start' | 'end';
  d: number;
}
const isEdge = (e: unknown): e is Edge79 =>
  isObj(e) && (e['from'] === 'start' || e['from'] === 'end') && typeof e['d'] === 'number' && e['d'] >= 0;

/**
 * Levá a pravá hrana: verze 79 je při kreslení srovnala podle délky líce; data bez délky se srovnají podle
 * vazby (obě od začátku / od konce podle vzdálenosti, „od konce“ před „od začátku“ = prohozené).
 */
function leftRight(a: Edge79, b: Edge79): [Edge79, Edge79] {
  if (a.from === b.from) return (a.from === 'start' ? a.d > b.d : a.d < b.d) ? [b, a] : [a, b];
  return a.from === 'end' ? [b, a] : [a, b];
}

/** Čáry a díl jedné plochy; `n` = počítadlo id čar líce. */
function regionToDivision(r: Obj, n: { k: number }) {
  const run = typeof r['run'] === 'number' && r['run'] > 0 ? { run: r['run'] } : {};
  const [u0, u1] = leftRight(r['u0'] as Edge79, r['u1'] as Edge79);
  const v0 = r['v0'] as number;
  const v1 = typeof r['v1'] === 'number' ? r['v1'] : null;
  const id = () => `d${++n.k}`;
  const L = u0.from === 'start' && u0.d === 0 ? null : id();
  const R = u1.from === 'end' && u1.d === 0 ? null : id();
  const B = v0 > 0 ? id() : null;
  const T = v1 !== null ? id() : null;
  const dividers: Obj[] = [];
  const v = (did: string | null, at: Edge79) =>
    did && dividers.push({ id: did, ...run, dir: 'v', at, ends: [B ?? 'edge', T ?? 'edge'] });
  const h = (did: string | null, d: number) =>
    did &&
    dividers.push({ id: did, ...run, dir: 'h', at: { from: 'floor', d }, ends: [L ?? 'edge', R ?? 'edge'] });
  v(L, u0);
  v(R, u1);
  h(B, v0);
  if (v1 !== null) h(T, v1);
  const terms = [L && `${L}+`, R && `${R}-`, B && `${B}+`, T && `${T}-`].filter(Boolean).sort();
  return { dividers, part: { id: r['id'], typeId: r['typeId'] ?? null, ...run, cells: [terms.join(' ')] } };
}

const valid = (r: unknown): r is Obj =>
  isObj(r) &&
  typeof r['id'] === 'string' &&
  !!r['id'] &&
  isEdge(r['u0']) &&
  isEdge(r['u1']) &&
  typeof r['v0'] === 'number' &&
  r['v0'] >= 0 &&
  (r['v1'] === null || (typeof r['v1'] === 'number' && r['v1'] > r['v0']));

function roomV79toV80(room: Obj): Obj {
  const c = room['coverings'];
  if (!isObj(c) || !('wallRegions' in c)) return room;
  const { wallRegions, ...rest } = c;
  const divisions: Obj = isObj(rest['divisions']) ? { ...rest['divisions'] } : {};
  for (const [key, list] of Object.entries(isObj(wallRegions) ? wallRegions : {})) {
    if (!Array.isArray(list) || key in divisions) continue;
    const n = { k: 0 };
    const out = list.filter(valid).map((r) => regionToDivision(r, n));
    if (out.length)
      divisions[key] = { dividers: out.flatMap((o) => o.dividers), parts: out.map((o) => o.part) };
  }
  return { ...room, coverings: { ...rest, ...(Object.keys(divisions).length && { divisions }) } };
}

export function projectV79toV80(data: Obj): Obj {
  const rooms = data['rooms'];
  if (!isObj(rooms)) return data;
  return {
    ...data,
    rooms: Object.fromEntries(Object.entries(rooms).map(([id, r]) => [id, isObj(r) ? roomV79toV80(r) : r])),
  };
}
