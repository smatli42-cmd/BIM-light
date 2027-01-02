// Zápis ručních šířek částí kaslíku a jejich přenos, když se změní trámy kaslíku: hodnota jde se svou částí, a když ta
// zmizí, zmizí i hodnota.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { beamsKey, type BoxPartLength } from './parts.ts';
import { solveBox, type BoxSolved } from './solve.ts';
import type { BeamBox, BoxPartWidth } from './types.ts';

/** Kaslík s danými šířkami částí; prázdný seznam se nezapisuje. */
export function withPartWidths(b: BeamBox, list: readonly BoxPartWidth[]): BeamBox {
  const { partWidths: _was, ...rest } = b;
  return list.length ? { ...rest, partWidths: list } : rest;
}

/** Zapíše šířku části pro všechny její sady trámů; `null` ji vrátí podle trámu. */
export function setPart(b: BeamBox, part: BoxPartLength, width: number | null): BeamBox {
  const keys = new Set(part.sets.map(beamsKey));
  const others = (b.partWidths ?? []).filter((w) => !keys.has(beamsKey(w.beamIds)));
  const own = width === null ? [] : part.sets.map((beamIds) => ({ beamIds: [...beamIds], width }));
  return withPartWidths(b, [...others, ...own]);
}

const setsOf = (parts: readonly BoxPartLength[]) => parts.flatMap((p) => p.sets);

/**
 * Ke každé nové sadě trámů ta původní, ze které vznikla. Nejdřív sada beze změny, pak sada, která má stejné trámy společné
 * (vyměněná ocel, další trám po celé délce); každá původní jen jednou.
 */
function origins(was: readonly (readonly Id[])[], now: readonly (readonly Id[])[]) {
  const [before, after] = [new Set(was.flat()), new Set(now.flat())];
  const left = new Map(was.map((ids) => [beamsKey(ids), ids]));
  const from = new Map<string, string>();
  for (const key of now.map(beamsKey)) if (left.delete(key)) from.set(key, key);
  for (const ids of now) {
    const key = beamsKey(ids);
    const common = beamsKey(ids.filter((id) => before.has(id)));
    if (from.has(key) || !common) continue;
    const old = [...left].find(([, x]) => beamsKey(x.filter((id) => after.has(id))) === common);
    if (!old) continue;
    left.delete(old[0]);
    from.set(key, old[0]);
  }
  return from;
}

/**
 * Hodnoty zkusmo přepsané na nové trámy: krátký konec s ruční šířkou je vlastní část jen s ní, bez ní by ho pohltil soused
 * a hodnota by neměla kam přejít.
 */
function tried(was: readonly Id[], box: BeamBox, old: readonly BoxPartWidth[]): BeamBox {
  const now = box.host.kind === 'beams' ? box.host.beamIds : [];
  const added = now.filter((id) => !was.includes(id));
  const rows = [
    ...old,
    ...old.map((w) => ({ ...w, beamIds: w.beamIds.filter((id) => now.includes(id)) })),
    ...old.map((w) => ({ ...w, beamIds: [...w.beamIds.filter((id) => now.includes(id)), ...added] })),
  ].filter((w) => w.beamIds.length && w.beamIds.every((id) => now.includes(id)));
  const first = new Map<string, BoxPartWidth>();
  for (const w of rows) if (!first.has(beamsKey(w.beamIds))) first.set(beamsKey(w.beamIds), w);
  return withPartWidths(box, [...first.values()]);
}

/** Kaslík s novými trámy (`box`) a ručními šířkami částí, které v něm zůstaly. */
export function carriedWidths(was: BoxSolved | null, m: Model, box: BeamBox): BeamBox {
  const old = box.partWidths;
  if (!old?.length) return box;
  const bare = withPartWidths(box, []);
  const before = was?.box.host.kind === 'beams' ? was.box.host.beamIds : [];
  const now = solveBox(m, tried(before, box, old));
  if (!was || !now) return bare;
  const width = new Map(old.map((w) => [beamsKey(w.beamIds), w.width]));
  const from = origins([...setsOf(was.parts), ...old.map((w) => w.beamIds)], setsOf(now.parts));
  return now.parts.reduce((b, part) => {
    const own = part.sets.map((ids) => width.get(from.get(beamsKey(ids)) ?? '')).find((w) => w !== undefined);
    return own === undefined ? b : setPart(b, part, own);
  }, bare);
}
