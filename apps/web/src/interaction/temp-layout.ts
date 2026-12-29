// Rozložení dočasných kót vybrané stěny na obrazovce (katalog kreslení, část 3).
// Světle modré, číslo nad čarou podle ČSN; kolečko udělá trvalou kótu, trojúhelník volí konec.
import {
  cutoutGaps,
  edgePath,
  add,
  allWallGeometry,
  mul,
  tangentAt,
  temporaryDimensions,
  visibleWalls,
  wallOutward,
  openingEdgePath,
  openingTempDimensions,
  elementOutlineTempDimensions,
  outlineTempDimensions,
  type Opening,
  type OutlineSelf,
  type OutlineTempDimension,
  type Id,
  type Model,
  type TempDimension,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { pickedCutout } from '../session/cutout-pick.ts';
import { elementTempViews } from './element-temp.ts';
import { furnitureTempViews } from './furniture-temp.ts';
import { crossView, finish, type TempDimView } from './temp-view.ts';

export { tempKey, type TempDimView } from './temp-view.ts';

/** Kóty obrysu: posouvají se kolmo ke směru měření (katalog kreslení 3, tažení čáry). */
const outlineViews = (s: Session, temps: readonly OutlineTempDimension[]): TempDimView[] =>
  temps.map((t) => crossView(s, t, { x: -t.dir.y, y: t.dir.x }));

/** Dočasné kóty rozpracovaného obrysu při kreslení desky / otvoru v desce (bez vlastníka). */
export const draftOutlineViews = (s: Session, points: readonly Vec2[], self: OutlineSelf | null = null) =>
  outlineViews(s, outlineTempDimensions(s.model, s.storeyId, points, self));

function lengthView(s: Session, m: Model, t: TempDimension, wallId: Id): TempDimView | null {
  const g = allWallGeometry(m, s.storeyId).get(wallId);
  if (!g || g.faces.ref.kind !== 'line') return null;
  const out = wallOutward(g);
  const off = s.tempOffsets.len ?? s.viewport.px(30);
  const f = g.faces.ref;
  const A = add(f.start, mul(out, off));
  const B = add(f.end, mul(out, off));
  return finish(s, 'len', t, A, B, [f.start, f.end], out, true);
}

/** Dočasné kóty vybraného otvoru: od hran k sousedům po stěně (plán stěn Z4). */
function openingTempViews(s: Session, model: Model, id: Id): TempDimView[] {
  return openingTempDimensions(model, id, 'ref').map((t) =>
    crossView(
      s,
      t,
      tangentAt(
        openingEdgePath(model, model.openings[id] as Opening, t.own.face === 'end' ? 'end' : 'start'),
        'start',
      ),
    ),
  );
}

/**
 * Dočasné kóty pro jednu vybranou stěnu (při více vybraných se nezobrazují). `model` = náhled
 * během tažení uzlu (katalog kreslení 5.2), jinak skutečný model.
 */
export function tempDimViews(s: Session, model: Model = s.model): TempDimView[] {
  if (s.tool.id !== 'select') return [];
  const cut = cutoutTempViews(s, model);
  if (cut.length) return cut;
  const op = s.selection.singleOpening;
  if (op && model.openings[op]) return openingTempViews(s, model, op);
  // Před obrysem otvoru: střešní okno a otvor vikýře měří v rovině střechy.
  const element = elementTempViews(s, model);
  if (element) return element;
  const ol = s.selection.singleSlab ?? s.selection.singleSlabOpening;
  if (ol) return outlineViews(s, elementOutlineTempDimensions(model, ol));
  const furniture = furnitureTempViews(s, model);
  if (furniture) return furniture;
  const id = s.selection.single;
  if (!id) return [];
  const geoms = allWallGeometry(model, s.storeyId);
  const g = geoms.get(id);
  if (!g) return [];
  const out: TempDimView[] = [];
  // Ke stěně, kterou pohled nekreslí (bouraná příčka v novém stavu), se neměří (zkušební stavby 2-9).
  const { hidden } = visibleWalls(model, model.views[s.viewId] ?? s.view);
  const shown = [...geoms.values()].filter((x) => !hidden.has(x.wallId));
  for (const t of temporaryDimensions(g, shown, s.tempMode)) {
    if (t.kind === 'cross') out.push(crossView(s, t, tangentAt(edgePath(g, t.own.face), 'start')));
    else {
      const l = lengthView(s, model, t, id);
      if (l) out.push(l);
    }
  }
  return out;
}

const GAP_SIDE = { front: 'y-', back: 'y+', left: 'x-', right: 'x+' } as const;

/**
 * Dočasné kóty zvoleného výřezu pracovní desky (připomínka uživatele 2026-12-13 / 2): od hran výřezu k nejbližším
 * hranám desky; klik na číslo zadá odstup (cutout.place). Jen ke čtení obrysu – kóta nejde připnout.
 */
function cutoutTempViews(s: Session, model: Model): TempDimView[] {
  const pc = pickedCutout(s, model);
  if (!pc) return [];
  const host = { worktopId: pc.worktopId };
  const other = { outline: 'slab' as const, ownerId: pc.worktopId };
  return cutoutGaps(model, host, pc.c).flatMap((g) => {
    if (g.side === 'axis') return [];
    const side = g.side;
    const dir = g.dir;
    const t: OutlineTempDimension = {
      kind: 'outline',
      side: GAP_SIDE[side],
      own: null,
      other,
      from: g.from,
      to: g.to,
      value: g.value,
      dir,
      parallel: true,
    };
    const edit = (value: number) => s.run('cutout.place', { ...host, cutoutId: pc.c.id, [side]: value });
    return [{ ...crossView(s, t, { x: -dir.y, y: dir.x }), edit }];
  });
}
