// Ruční výřezy (E4e, navrh-editor-skrine 7.2 bod 4): přidat a odebrat výřez v pracovní desce nebo dílci
// skříně, výřez pro sifon v zádech nebo polici. Výřezy od předmětů (`source`) počítá follow – ručně se nemění.
import type { Board, CabinetDim } from '../../cabinet/types.ts';
import { insideRing } from '../../covering/clip-line.ts';
import { nextCutoutId } from '../../cutout/outline.ts';
import { CUTOUT_MAX, CUTOUT_MIN, CUTOUT_SHAPES, type Cutout, type CutoutShape } from '../../cutout/types.ts';
import type { Model } from '../../model/types.ts';
import { worktopGeometry } from '../../worktop/geometry.ts';
import { cabinetOf, putCabinet } from '../cabinet/shared.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { worktopOf } from '../worktop/shared.ts';
import { HOST_FIELDS, hostBoardSize, hostCutouts, putHostCutouts, type CutoutHost } from './host.ts';

const GROUP = 'Nábytek';
const size = (d: string) => S.number(d, { minimum: CUTOUT_MIN, maximum: CUTOUT_MAX });

interface AddParams extends CutoutHost {
  shape?: CutoutShape;
  x: number;
  y: number;
  width: number;
  depth?: number;
  radius?: number;
  angle?: number;
}

export function checkedSize(p: Pick<AddParams, 'shape' | 'width' | 'depth' | 'radius'>): {
  width: number;
  depth: number;
  radius: number;
} {
  const depth =
    p.shape === 'circle' ? p.width : (p.depth ?? fail('invalid-params', 'depth: chybí rozměr napříč'));
  for (const [k, v] of [
    ['width', p.width],
    ['depth', depth],
  ] as const)
    if (!(v >= CUTOUT_MIN && v <= CUTOUT_MAX))
      fail('invalid-params', `${k}: rozměr výřezu musí být ${CUTOUT_MIN}–${CUTOUT_MAX} mm`);
  const radius = p.shape === 'circle' ? 0 : (p.radius ?? 0);
  if (radius < 0 || radius > Math.min(p.width, depth) / 2)
    fail('invalid-params', 'radius: zaoblení nejvýš půl kratší strany výřezu');
  return { width: p.width, depth, radius };
}

/** Střed výřezu musí ležet na hostiteli (dílec: v jeho obdélníku, deska: v obrysu). */
export function checkCenter(m: Model, p: CutoutHost & { x: number; y: number }): void {
  const s = hostBoardSize(m, p);
  if (s && (p.x < 0 || p.x > s.u || p.y < 0 || p.y > s.v))
    fail('invalid-params', `Střed výřezu leží mimo dílec (${Math.round(s.u)} × ${Math.round(s.v)} mm)`);
  if (p.worktopId) {
    const g = worktopGeometry(m, worktopOf(m, p.worktopId));
    if (!g?.outline.some((o) => insideRing(p, o.outer)))
      fail('invalid-params', 'Střed výřezu leží mimo pracovní desku');
  }
}

export const cutoutAdd = defineCommand<AddParams>({
  name: 'cutout.add',
  label: 'Výřez',
  description:
    'Přidá průchozí výřez do pracovní desky (worktopId; x, y = střed v půdorysu) nebo do dílce skříně ' +
    '(cabinetId + boardId; x, y = střed v rovině dílce od jeho rohu, x po délce). Obdélník se zaoblením ' +
    '(radius; půl kratší strany = ovál) nebo kruh (width = průměr). Vrací id výřezu.',
  group: GROUP,
  examples: [{ worktopId: 'WORKTOP_1', x: 900, y: 300, width: 560, depth: 490, radius: 10 }],
  params: S.object(
    {
      ...HOST_FIELDS,
      shape: S.enumOf(CUTOUT_SHAPES, 'rect = obdélník (výchozí), circle = kruh'),
      x: S.number('střed – první souřadnice (mm)'),
      y: S.number('střed – druhá souřadnice (mm)'),
      width: size('rozměr po ose výřezu, u kruhu průměr (mm)'),
      depth: size('rozměr napříč (mm)'),
      radius: S.number('zaoblení rohů (mm)', { minimum: 0 }),
      angle: S.number('natočení osy výřezu (°)'),
    },
    ['x', 'y', 'width'],
  ),
  run(model, p) {
    const cs = hostCutouts(model, p);
    checkCenter(model, p);
    const c: Cutout = {
      id: nextCutoutId(cs),
      shape: p.shape ?? 'rect',
      x: p.x,
      y: p.y,
      ...checkedSize(p),
      angle: p.angle ?? 0,
    };
    return { model: putHostCutouts(model, p, [...cs, c]), created: [c.id] };
  },
});

export const cutoutRemove = defineCommand<CutoutHost & { cutoutId: string }>({
  name: 'cutout.remove',
  label: 'Odebrat výřez',
  description:
    'Odebere ruční výřez cutoutId z pracovní desky nebo dílce. Výřez předmětu (dřez, varná deska) zmizí ' +
    'až s předmětem nebo jeho posunem mimo desku.',
  group: GROUP,
  params: S.object({ ...HOST_FIELDS, cutoutId: { type: 'string', description: 'výřez (v1, v2…)' } }, [
    'cutoutId',
  ]),
  run(model, p) {
    const cs = hostCutouts(model, p);
    const c = cs.find((x) => x.id === p.cutoutId) ?? fail('not-found', `Výřez ${p.cutoutId} neexistuje`);
    if (c.joint) fail('invalid-params', `Výřez ${c.id} patří společnému soklu – změň nebo smaž sokl`);
    if (c.source) fail('invalid-params', `Výřez ${c.id} patří předmětu – smaž nebo posuň předmět`);
    const m = putHostCutouts(
      model,
      p,
      cs.filter((x) => x !== c),
    );
    return { model: p.cabinetId ? withoutCutoutDims(m, p.cabinetId, p.boardId, c.id) : m };
  },
});

/** Řídicí kóty skříně k smazanému výřezu zmizí s ním (jako kóty ke smazanému dílci). */
function withoutCutoutDims(m: Model, cabinetId: Id, boardId: string | undefined, cutoutId: string): Model {
  const cab = cabinetOf(m, cabinetId);
  const hit = (d: CabinetDim) => d.anchors?.some((a) => a?.board === boardId && a?.cutout === cutoutId);
  if (!cab.dims?.some(hit)) return m;
  return putCabinet(m, { ...cab, dims: cab.dims.filter((d) => !hit(d)) });
}

/** Výška osy odpadu nad spodkem skříně a výřez pro sifon (běžná praxe, Blum). */
export const SIPHON = { axis: 500, width: 300, height: 350, radius: 20 } as const;

/** Výřez pro sifon v dílci: záda (front) kolem osy odpadu, police / dno (flat) u zadní hrany. */
export function siphonCutout(b: Board, id: string, size = SIPHON): Cutout {
  const flat = b.orientation === 'flat';
  // Mělký dílec: výřez nesmí přečnívat (jako u šířky zbude po stranách aspoň 1 mm).
  const depth = Math.min(size.height, b.width - 2);
  const v = flat ? b.width - depth / 2 : size.axis - b.z;
  return {
    id,
    shape: 'rect',
    x: b.length / 2,
    y: Math.max(depth / 2, Math.min(b.width - depth / 2, v)),
    width: Math.min(size.width, b.length - 2),
    depth,
    radius: Math.min(size.radius, depth / 2),
    angle: 0,
  };
}

export const cabinetSiphonCutout = defineCommand<{ cabinetId: string; boardId?: string }>({
  name: 'cabinet.siphonCutout',
  label: 'Výřez pro sifon',
  description:
    `Přidá výřez pro sifon ${SIPHON.width} × ${SIPHON.height} mm do zad skříně (osa odpadu ${SIPHON.axis} mm nad ` +
    'spodkem), nebo do dílce boardId (police, dno – u zadní hrany). Vrací id výřezu.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, boardId: HOST_FIELDS.boardId }, ['cabinetId']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const b = p.boardId ? c.boards.find((x) => x.id === p.boardId) : c.boards.find((x) => x.role === 'back');
    if (!b)
      fail('not-found', p.boardId ? `Dílec ${p.boardId} neexistuje` : 'Skříň nemá záda – zadej boardId');
    if (b.orientation === 'side') fail('invalid-params', 'Výřez pro sifon jde do zad, police nebo dna');
    const host = { cabinetId: c.id, boardId: b.id };
    const cs = hostCutouts(model, host);
    const cut = siphonCutout(b, nextCutoutId(cs));
    return { model: putHostCutouts(model, host, [...cs, cut]), created: [cut.id] };
  },
});

export const CUTOUT_COMMANDS = [cutoutAdd, cutoutRemove, cabinetSiphonCutout];
