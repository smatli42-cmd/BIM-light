// Sloučení dílů, smazání a posun čáry, zrušení dílu (návrh dělení ploch 3.6; Rozhodl Code 4, 6): čisté
// funkce nad dělením a rozměry úseků; po každé úpravě `settle` zapíše přesné podpisy a uklidí čáry.
import { components, neighbours } from './adjacency.ts';
import { cellAt, tileArea, tileCentre } from './cells.ts';
import { dividerError, nextPartId } from './data.ts';
import { partRun, runLayout } from './layout.ts';
import { freePoint, fromFits, refPos } from './line.ts';
import type { RunExtent } from './segments.ts';
import { settle, withoutDividers } from './settle.ts';
import type { Target } from './divide.ts';
import type { Divider, DividerAt, DivisionPart, FreePoint, SurfaceDivision } from './types.ts';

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
      const m = tileCentre(r);
      const k = cellAt(old.grid, m.x, m.y);
      const o = k < 0 ? null : (old.owner[k] ?? null);
      area.set(o, (area.get(o) ?? 0) + tileArea(r));
    }
    return [...area.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  });
  const r = settle(next, exts, (x) => (x.run === run ? owners : x.owner));
  return { ...r, created: [] };
}

/** Posune čáru (nová vazba a vzdálenost; šikmá čára nové body); díly zůstanou podle podpisů. */
export function moveDivider(
  div: SurfaceDivision,
  exts: readonly RunExtent[],
  id: string,
  at: DividerAt,
  pts?: readonly [FreePoint, FreePoint],
): Result {
  const d = div.dividers.find((x) => x.id === id);
  if (!d) return `Čára ${id} neexistuje`;
  if (d.dir === 'free') {
    if (!pts) return `Šikmá čára ${id} se posouvá dvěma body (pts)`;
    if (pts.some((p) => !fromFits('v', p.u.from) || !fromFits('h', p.v.from)))
      return 'Bod šikmé čáry: u od start / end / otvoru, v od floor / ceiling / parapetu / nadpraží';
  } else if (!fromFits(d.dir, at.from))
    return `Vazba čáry ${id} musí být ${d.dir === 'v' ? 'start / end / opening:<id>:left|right|axis' : 'floor / ceiling / sill:<id> / head:<id>'}`;
  const moved = d.dir === 'free' && pts ? { ...d, at: pts[0].u, pts } : { ...d, at };
  const bad = dividerError(moved) ?? missingRef(moved, exts[partRun(d)]);
  if (bad) return bad;
  const next = { ...div, dividers: div.dividers.map((x) => (x.id === id ? moved : x)) };
  return { ...settle(next, exts), created: [] };
}

/** Chyba, když vazba čáry míří na otvor, který na úseku není (poloha by vyšla NaN). */
function missingRef(d: Divider, ext: RunExtent | undefined): string | null {
  if (!ext) return null;
  const pos =
    d.dir === 'free' && d.pts ? d.pts.flatMap((p) => Object.values(freePoint(p, ext))) : [refPos(d.at, ext)];
  return pos.some(Number.isNaN) ? `Čára ${d.id}: otvor z vazby na úseku není` : null;
}

/** Vzdálenost od nové vazby `from` tak, aby poloha `pos` (u / v) zůstala na místě. */
export function rebindAt(pos: number, ext: RunExtent | undefined, from: DividerAt['from']): number {
  if (!ext) return Math.round(pos);
  const base = refPos({ from, d: 0 }, ext);
  const sign = from === 'end' || from === 'ceiling' ? -1 : 1;
  return Math.round((pos - base) * sign);
}

/** Vzdálenost čáry od nové vazby tak, aby zůstala na místě (moveDivider jen s from). */
export function rebindDistance(d: Divider, ext: RunExtent | undefined, from: DividerAt['from']): number {
  if (!ext) return d.at.d;
  return rebindAt(refPos(d.at, ext), ext, from);
}

/** Zruší díl: jeho buňky dostanou zase typ zóny; čáry, které pak nic nedělí, se smažou. */
export function unmergePart(div: SurfaceDivision, exts: readonly RunExtent[], id: string): Result {
  if (!div.parts.some((p) => p.id === id)) return `Díl ${id} neexistuje`;
  const r = settle({ ...div, parts: div.parts.filter((p) => p.id !== id) }, exts);
  return { ...r, created: [], removed: [id, ...r.removed] };
}
