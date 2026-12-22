// Výřez libovolného tvaru a úprava výřezu (E4e, připomínka uživatele 2026-12-13): tvar převzatý z 2D kresby
// v půdorysu (shapeId – jako atyp stupně schodiště; AI tvar nepřekresluje) nebo zadaný body (AI), do
// pracovní desky nebo vodorovného dílce skříně. cutout.update mění polohu, rozměr, zaoblení a tvar ručního
// výřezu (info box); výřez předmětu se ručně nemění.
import { cabinetFrame, toLocal } from '../../cabinet/frame.ts';
import { nextCutoutId, polygonCutout } from '../../cutout/outline.ts';
import { CUTOUT_MAX, CUTOUT_MIN, CUTOUT_SHAPES, type Cutout, type CutoutShape } from '../../cutout/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import { draftOutline } from '../../stair/step-shape.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { worktopOf } from '../worktop/shared.ts';
import { checkCenter, checkedSize } from './cutout.ts';
import { HOST_FIELDS, hostCutouts, putHostCutouts, type CutoutHost } from './host.ts';

const GROUP = 'Nábytek';

/** Body z půdorysu do roviny hostitele: deska = půdorys, vodorovný dílec = od jeho rohu (x po délce). */
function toHost(m: Model, h: CutoutHost, pts: readonly Vec2[], storeyId: string): Vec2[] {
  if (h.worktopId) {
    if (worktopOf(m, h.worktopId).storeyId !== storeyId)
      fail('invalid-params', 'Tvar je nakreslený v jiném podlaží než pracovní deska');
    return [...pts];
  }
  const c = cabinetOf(m, h.cabinetId as string);
  const b = c.boards.find((x) => x.id === h.boardId) ?? fail('not-found', `Dílec ${h.boardId} neexistuje`);
  if (b.orientation !== 'flat')
    fail(
      'invalid-params',
      'Tvar z půdorysu jde jen do vodorovného dílce (dno, police, strop) – jinak points',
    );
  if (c.storeyId !== storeyId) fail('invalid-params', 'Tvar je nakreslený v jiném podlaží než skříň');
  const f = cabinetFrame(m, c);
  return pts.map((p) => {
    const l = toLocal(f, p);
    return { x: l.x - b.x, y: l.y - b.y };
  });
}

function shapePoints(m: Model, p: ShapeParams): Vec2[] {
  if ((p.shapeId === undefined) === (p.points === undefined))
    fail(
      'invalid-params',
      'Zadejte jedno z: shapeId (tvar z 2D kresby), nebo points (body v rovině hostitele)',
    );
  if (p.points) return p.points.map((q) => ({ x: q.x, y: q.y }));
  const id = p.shapeId as string;
  const r = draftOutline(m, id);
  if (typeof r === 'string') fail(m.drafts[id] ? 'invalid-params' : 'not-found', r);
  const d = m.drafts[id];
  return toHost(m, p, r, d?.owner.kind === 'storey' ? d.owner.storeyId : '');
}

interface ShapeParams extends CutoutHost {
  shapeId?: string;
  points?: Vec2[];
}

export const cutoutAddShape = defineCommand<ShapeParams>({
  name: 'cutout.addShape',
  label: 'Výřez podle tvaru',
  description:
    'Přidá výřez libovolného tvaru do pracovní desky (worktopId) nebo dílce skříně (cabinetId + boardId): ' +
    'shapeId = uzavřený tvar z 2D kresby v půdorysu (input.shapes; deska nebo vodorovný dílec – tvar ' +
    'nepřekresluj, předej id), nebo points = body mnohoúhelníku v rovině hostitele (deska: půdorys; dílec: ' +
    'od rohu dílce, x po délce). Vrací id výřezu.',
  group: GROUP,
  examples: [
    { worktopId: 'WORKTOP_1', shapeId: 'SHAPE_ID' },
    {
      cabinetId: 'CAB_1',
      boardId: 'd6',
      points: [
        { x: 100, y: 100 },
        { x: 400, y: 100 },
        { x: 250, y: 350 },
      ],
    },
  ],
  params: S.object(
    {
      ...HOST_FIELDS,
      shapeId: { ...S.id, description: 'uzavřený tvar z 2D kresby (input.shapes)' },
      points: {
        type: 'array',
        minItems: 3,
        items: S.object({ x: S.number('x (mm)'), y: S.number('y (mm)') }, ['x', 'y']),
        description: 'body mnohoúhelníku v rovině hostitele (mm)',
      },
    },
    [],
  ),
  run(model, p) {
    const cs = hostCutouts(model, p);
    const pts = shapePoints(model, p);
    const c = polygonCutout(nextCutoutId(cs), pts);
    if (pts.length < 3 || c.width < CUTOUT_MIN || c.depth < CUTOUT_MIN)
      fail('invalid-params', `Tvar výřezu je menší než ${CUTOUT_MIN} mm`);
    if (c.width > CUTOUT_MAX || c.depth > CUTOUT_MAX)
      fail('invalid-params', `Tvar výřezu je větší než ${CUTOUT_MAX} mm`);
    checkCenter(model, { ...p, x: c.x, y: c.y });
    return { model: putHostCutouts(model, p, [...cs, c]), created: [c.id] };
  },
});

interface UpdateParams extends CutoutHost {
  cutoutId: string;
  shape?: CutoutShape;
  x?: number;
  y?: number;
  width?: number;
  depth?: number;
  radius?: number;
  angle?: number;
}

/** Výřez po úpravě: obdélník / kruh přepočte rozměr; tvar (polygon) jen posun a natočení. */
function updated(old: Cutout, p: UpdateParams): Cutout {
  const pos = { x: p.x ?? old.x, y: p.y ?? old.y, angle: p.angle ?? old.angle };
  const sized =
    p.shape !== undefined || p.width !== undefined || p.depth !== undefined || p.radius !== undefined;
  if (old.shape === 'polygon' && !p.shape) {
    if (sized) fail('invalid-params', 'Rozměr výřezu podle tvaru se mění v 2D kresbě – převezmi tvar znovu');
    return { ...old, ...pos };
  }
  const shape = p.shape ?? (old.shape as CutoutShape);
  const size = checkedSize({
    shape,
    width: p.width ?? old.width,
    depth: p.depth ?? (shape === 'circle' ? (p.width ?? old.width) : old.depth),
    radius: p.radius ?? (shape === 'circle' ? 0 : old.radius),
  });
  const { points: _p, ...rest } = old;
  return { ...rest, ...pos, shape, ...size };
}

export const cutoutUpdate = defineCommand<UpdateParams>({
  name: 'cutout.update',
  label: 'Upravit výřez',
  description:
    'Změní ruční výřez cutoutId v pracovní desce nebo dílci: střed x / y, rozměr width / depth, zaoblení ' +
    'radius, natočení angle, tvar shape (rect / circle; výřez podle tvaru jde převést na obdélník). Výřez ' +
    'podle tvaru z 2D kresby jde jen posunout a natočit. Výřez předmětu (dřez) se ručně nemění.',
  group: GROUP,
  examples: [{ worktopId: 'WORKTOP_1', cutoutId: 'v1', width: 600, radius: 15 }],
  params: S.object(
    {
      ...HOST_FIELDS,
      cutoutId: { type: 'string', description: 'výřez (v1, v2…)' },
      shape: S.enumOf(CUTOUT_SHAPES, 'rect = obdélník, circle = kruh'),
      x: S.number('střed – první souřadnice (mm)'),
      y: S.number('střed – druhá souřadnice (mm)'),
      width: S.number('rozměr po ose, u kruhu průměr (mm)', { minimum: CUTOUT_MIN, maximum: CUTOUT_MAX }),
      depth: S.number('rozměr napříč (mm)', { minimum: CUTOUT_MIN, maximum: CUTOUT_MAX }),
      radius: S.number('zaoblení rohů (mm)', { minimum: 0 }),
      angle: S.number('natočení osy výřezu (°)'),
    },
    ['cutoutId'],
  ),
  run(model, p) {
    const cs = hostCutouts(model, p);
    const old = cs.find((x) => x.id === p.cutoutId) ?? fail('not-found', `Výřez ${p.cutoutId} neexistuje`);
    if (old.joint) fail('invalid-params', `Výřez ${old.id} patří společnému soklu – změň sokl`);
    if (old.source) fail('invalid-params', `Výřez ${old.id} patří předmětu – mění se s typem předmětu`);
    const next = updated(old, p);
    checkCenter(model, { ...p, x: next.x, y: next.y });
    return {
      model: putHostCutouts(
        model,
        p,
        cs.map((x) => (x === old ? next : x)),
      ),
    };
  },
});
