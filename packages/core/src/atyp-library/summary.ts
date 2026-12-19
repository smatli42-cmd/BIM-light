// Souhrn položky Moje atypy (dotaz atypLibrary.list, náhled v nástroji): celkové rozměry v soustavě prvního
// atypu (šířka po čele, hloubka, výška), počet kusů a spotřebiče v přihrádkách. Obrys k náhledu při vkládání.
import { boxOutline, cabinetBox, cabinetFrame, toLocal } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { ClipPackage } from '../clipboard/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';
import { entryAssembly, entryCabinet } from './pack.ts';
import type { AtypEntry, AtypEntrySummary } from './types.ts';

/** Atypy položky (u sestavy všechny kusy, první je první člen). */
export function entryPieces(e: AtypEntry): Cabinet[] {
  const pkg = e.package;
  if (e.kind !== 'assembly') return [entryCabinet(pkg)];
  const first = entryAssembly(pkg).memberIds[0];
  const ids = pkg.selection.cabinetIds ?? [];
  const all = ids.map((id) => pkg.model.cabinets[id]).filter((c): c is Cabinet => !!c);
  return [...all.filter((c) => c.id === first), ...all.filter((c) => c.id !== first)];
}

const NO_STOREYS = { storeys: {} } as unknown as Model;

/** Obrysy kusů v půdorysu balíčku (náhled sestavy při vkládání). */
export function entryOutlines(e: AtypEntry): Vec2[][] {
  return entryPieces(e).map((c) => boxOutline(cabinetFrame(NO_STOREYS, c), cabinetBox(c)));
}

function sizeOf(pieces: readonly Cabinet[]): AtypEntrySummary['size'] {
  const first = pieces[0];
  if (!first) return { width: 0, height: 0, depth: 0 };
  const f = cabinetFrame(NO_STOREYS, first);
  const pts = entryOutlinesOf(pieces)
    .flat()
    .map((p) => toLocal(f, p));
  const zs = pieces.flatMap((c) => {
    const b = cabinetBox(c);
    return [c.elevation + b.z, c.elevation + b.z + b.dz];
  });
  const span = (v: number[]) => Math.round(Math.max(...v) - Math.min(...v));
  return { width: span(pts.map((p) => p.x)), depth: span(pts.map((p) => p.y)), height: span(zs) };
}

const entryOutlinesOf = (pieces: readonly Cabinet[]) =>
  pieces.map((c) => boxOutline(cabinetFrame(NO_STOREYS, c), cabinetBox(c)));

function appliancesOf(pkg: ClipPackage): string[] {
  return Object.values(pkg.model.items ?? {})
    .filter((it) => slotOf(it))
    .map((it) => pkg.model.itemTypes?.[it.typeId]?.name ?? it.typeId);
}

/** Souhrn položky: rozměry, počet kusů, spotřebiče. */
export function summarizeAtypEntry(e: AtypEntry): AtypEntrySummary {
  const { package: pkg, ...meta } = e;
  const pieces = entryPieces(e);
  return { ...meta, size: sizeOf(pieces), pieces: pieces.length, appliances: appliancesOf(pkg) };
}

/**
 * Obrysy položky po vložení (náhled nástroje Moje atypy): atyp levým předním rohem v `point` natočený o `rotation`
 * (jako příkaz atypLibrary.place), sestava středem balíčku v `point` otočená kolem něj.
 */
export function placedOutlines(e: AtypEntry, w: { point: Vec2; rotation: number }): Vec2[][] {
  const first = entryPieces(e)[0];
  if (e.kind !== 'assembly' && first) {
    const c = { ...first, position: w.point, angle: w.rotation };
    return [boxOutline(cabinetFrame(NO_STOREYS, c), cabinetBox(c))];
  }
  const a = (w.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const b = e.package.base;
  const at = (p: Vec2) => {
    const [x, y] = [p.x - b.x, p.y - b.y];
    return { x: w.point.x + x * cos - y * sin, y: w.point.y + x * sin + y * cos };
  };
  return entryOutlines(e).map((o) => o.map(at));
}
