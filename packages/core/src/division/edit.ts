// Sloučení dílů, smazání a posun čáry, zrušení dílu (návrh dělení ploch 3.6; Rozhodl Code 4, 6): čisté
// funkce nad dělením a rozměry úseků; po každé úpravě `settle` zapíše přesné podpisy a uklidí čáry.
import { components, neighbours } from './adjacency.ts';
import { cellAt } from './cells.ts';
import { nextPartId } from './data.ts';
import { partRun, runLayout } from './layout.ts';
import { dividerPos, type RunExtent } from './segments.ts';
import { settle, withoutDividers } from './settle.ts';
import type { Target } from './divide.ts';
import type { Divider, DividerAt, DivisionPart, SurfaceDivision } from './types.ts';

type Result = { division: SurfaceDivision; created: string[]; removed: string[] } | string;

/**
 * Sloučí cíle (díly nebo buňky zón jednoho úseku) do jednoho dílu: musí být souvislé přes hranu. Díl
 * dostane id a typ prvního cíle, který je díl (jinak nové id a typ zóny první buňky), nebo `typeId`.
 */
export function mergeTargets(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  targets: readonly Target[],
  typeId?: string | null,
): Result {
  const run = targets[0]?.run ?? 0;
  const ext = exts[run];
  if (!ext) return 'Úsek plochy neexistuje';
  if (targets.some((t) => t.run !== run)) return 'Sloučit jde jen díly na jednom úseku líce';
  const l = runLayout(div, run, ext);
  const cells = [...new Set(targets.flatMap((t) => t.cells))];
  if (targets.length < 2 && new Set(cells.map((k) => l.owner[k])).size < 2) return 'Vyberte aspoň dva díly';
  if (components(cells, neighbours(l)).length > 1)
    return 'Sloučit jde jen díly, které spolu sousedí hranou (ne jen rohem)';
  const first = targets.find((t) => t.owner !== null);
  const keepId = first?.owner ?? nextPartId(div);
  const zone = l.grid.cells[cells[0] as number]?.zone;
  const own = div.parts.find((p) => p.id === keepId);
  const type =
    typeId !== undefined
      ? typeId
      : (own?.typeId ?? l.ext.bands.find((b) => b.index === zone)?.typeId ?? null);
  const fresh: DivisionPart[] = own ? [] : [{ id: keepId, typeId: type, ...(run > 0 && { run }), cells: [] }];
  const parts = [...div.parts.map((p) => (p.id === keepId ? { ...p, typeId: type } : p)), ...fresh];
  const set = new Set(cells);
  const owners = l.owner.map((o, k) => (set.has(k) ? keepId : o));
  const r = settle({ ...div, parts }, exts, (x) => (x.run === run ? owners : x.owner));
  return { ...r, created: own ? [] : [keepId] };
}

/** Smaže čáru; sloučené buňky dostane díl, který v nich měl větší plochu (Rozhodl Code 6). */
export function removeDivider(div: SurfaceDivision, exts: readonly RunExtent[], id: string): Result {
  const d = div.dividers.find((x) => x.id === id);
  if (!d) return `Čára ${id} neexistuje`;
  const run = partRun(d);
  const ext = exts[run];
  if (!ext) return 'Úsek plochy neexistuje';
  const old = runLayout(div, run, ext);
  const dividers = withoutDividers(div.dividers, new Set([id]), (r) => (r === run ? old.segs : []));
  const next = { ...div, dividers };
  const l = runLayout(next, run, ext);
  const owners = l.grid.cells.map((c) => {
    const area = new Map<string | null, number>();
    for (const r of c.rects) {
      const k = cellAt(old.grid, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2);
      const o = k < 0 ? null : (old.owner[k] ?? null);
      area.set(o, (area.get(o) ?? 0) + (r.u1 - r.u0) * (r.v1 - r.v0));
    }
    return [...area.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  });
  const r = settle(next, exts, (x) => (x.run === run ? owners : x.owner));
  return { ...r, created: [] };
}

/** Posune čáru (nová vazba a vzdálenost); díly zůstanou podle podpisů. */
export function moveDivider(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  id: string,
  at: DividerAt,
): Result {
  const d = div.dividers.find((x) => x.id === id);
  if (!d) return `Čára ${id} neexistuje`;
  const okFrom = d.dir === 'v' ? ['start', 'end'] : ['floor', 'ceiling'];
  if (!okFrom.includes(at.from)) return `Vazba čáry ${id} musí být ${okFrom.join(' / ')}`;
  const next = { ...div, dividers: div.dividers.map((x) => (x.id === id ? { ...x, at } : x)) };
  return { ...settle(next, exts), created: [] };
}

/** Vzdálenost čáry od nové vazby tak, aby zůstala na místě (moveDivider jen s from). */
export function rebindDistance(d: Divider, ext: RunExtent | undefined, from: DividerAt['from']): number {
  if (!ext) return d.at.d;
  const pos = dividerPos(d, ext);
  const near = from === 'start' || from === 'floor';
  return Math.round(near ? pos : (d.dir === 'v' ? ext.length : ext.vt) - pos);
}

/** Zruší díl: jeho buňky dostanou zase typ zóny; čáry, které pak nic nedělí, se smažou. */
export function unmergePart(div: SurfaceDivision, exts: readonly RunExtent[], id: string): Result {
  if (!div.parts.some((p) => p.id === id)) return `Díl ${id} neexistuje`;
  const r = settle({ ...div, parts: div.parts.filter((p) => p.id !== id) }, exts);
  return { ...r, created: [], removed: [id, ...r.removed] };
}
