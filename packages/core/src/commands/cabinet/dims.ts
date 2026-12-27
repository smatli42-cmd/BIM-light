// Vlastní kóty pohledů skříně (připomínka uživatele 2026-12-11 / 4): přidat, přesunout a smazat; řetězové. Body jsou v lokální
// soustavě skříně podle pohledu (čelo x / z, řez y / z, půdorys x / y), takže se kóta pohne se skříní.
import {
  CABINET_DIM_VIEWS,
  type Cabinet,
  type CabinetDim,
  type CabinetDimView,
} from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { anchorBox } from '../../cabinet/dim-cutouts.ts';
import { locksStay } from '../../cabinet/dim-keep.ts';
import { autoDimKeys } from '../../cabinet/editor-auto-dims.ts';
import {
  BOX_EDGES,
  chainHorizontal,
  dimAnchorsFor,
  dimAxes,
  type DimAnchor,
} from '../../cabinet/dim-anchors.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

const nextDimId = (ids: readonly string[]) => {
  let n = 1;
  while (ids.includes(`k${n}`)) n++;
  return `k${n}`;
};

const POINTS: JsonSchema = {
  type: 'array',
  items: S.point,
  minItems: 2,
  description: 'body řetězové kóty v lokální soustavě pohledu (aspoň dva; úseky mezi sousedními body)',
};

/** Kontrola řetězu: konečná čísla a aspoň dva různé body podél kóty. */
function checkChain(points: readonly Vec2[], offset: number) {
  if (![...points.flatMap((p) => [p.x, p.y]), offset].every(Number.isFinite))
    fail('invalid-params', 'points, offset: konečná čísla');
  if (points.length < 2) fail('invalid-params', 'points: kóta potřebuje aspoň dva body');
  const h = chainHorizontal(points);
  const along = points.map((p) => (h ? p.x : p.y));
  if (Math.max(...along) - Math.min(...along) < 1)
    fail('invalid-params', 'points: kóta potřebuje dva různé body');
}

const copy = (pts: readonly Vec2[]) => pts.map((p) => ({ x: p.x, y: p.y }));

type AnchorIn = DimAnchor | null;

const ANCHORS: JsonSchema = {
  type: 'array',
  items: {
    oneOf: [
      S.object(
        {
          board: { type: 'string' },
          edge: S.enumOf(BOX_EDGES, 'hrana dílce'),
          cutout: { type: 'string', description: 'výřez (otvor) v dílci – odkaz na jeho hranu' },
          axis: { type: 'boolean', description: 'true = osa (šatní tyč rail:<přihrádka>:<tyč>, edge z0)' },
        },
        ['board', 'edge'],
      ),
      { type: 'null' },
    ],
  },
  description:
    'řídicí kóta: odkaz bodu na hranu dílce po bodech {board: id dílce, edge: x0 / x1 / y0 / y1 / z0 / z1 = ' +
    'levá / pravá, přední / zadní, spodní / horní plocha, cutout: id výřezu = hrana otvoru v dílci}; ' +
    'šatní tyč: board = rail:<přihrádka>:<tyč> (cabinet.spaces), axis: true = osa tyče; null = volný bod',
};

/** Odkazy bodů: zadané (kontrola dílce a osy), attach = najít podle bodů, jinak žádné. */
function anchorsOf(
  c: Cabinet,
  view: CabinetDimView,
  points: readonly Vec2[],
  given?: AnchorIn[],
  attach?: boolean,
) {
  if (!given) return attach ? dimAnchorsFor(c, view, points) : undefined;
  if (given.length !== points.length) fail('invalid-params', 'anchors: jeden odkaz (nebo null) na každý bod');
  const { along } = dimAxes(view, chainHorizontal(points));
  for (const a of given) {
    if (!a) continue;
    if (!anchorBox(c, a)) fail('not-found', `Dílec ${a.board} ${a.cutout ?? ''} ve skříni není`);
    if (a.edge[0] !== along) fail('invalid-params', `anchors: kóta měří po ose ${along}, hrana ${a.edge} ne`);
  }
  return given.map((a) =>
    a
      ? {
          board: a.board,
          edge: a.edge,
          ...(a.cutout && { cutout: a.cutout }),
          ...(a.axis && { axis: true as const }),
        }
      : null,
  );
}

const withAnchors = (anchors: AnchorIn[] | undefined) => (anchors?.some(Boolean) ? { anchors } : {});

export const cabinetAddDim = defineCommand<{
  cabinetId: Id;
  view: CabinetDimView;
  points: Vec2[];
  offset: number;
  anchors?: AnchorIn[];
  attach?: boolean;
}>({
  name: 'cabinet.addDim',
  label: 'Kóta skříně',
  description:
    'Vlastní řetězová kóta pohledu skříně view (front = čelo, body x / z; section = řez, body y / z; plan = ' +
    'půdorys, body x / y) v lokální soustavě skříně (x zleva po čele, y od čela dozadu, z od spodku, mm). ' +
    'points = body řetězu (aspoň dva); kóta je vodorovná nebo svislá podle prvního a posledního bodu, ' +
    'úseky mezi sousedními body. offset = odsazení kótovací čáry od prvního bodu (mm, i daleko mimo skříň). ' +
    'Řídicí kóta: anchors = odkaz bodu na hranu dílce (kóta se drží posunutého dílce a s ním zmizí), ' +
    'nebo attach = true najde hrany dílců v bodech sám. Vrací id.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      view: S.enumOf(CABINET_DIM_VIEWS, 'pohled: front / section / plan'),
      points: POINTS,
      offset: S.number('odsazení kótovací čáry od prvního bodu (mm)'),
      anchors: ANCHORS,
      attach: {
        type: 'boolean',
        description: 'true = body na hranách dílců se k nim přichytí (řídicí kóta)',
      },
    },
    ['cabinetId', 'view', 'points', 'offset'],
  ),
  run(model, { cabinetId, view, points, offset, anchors, attach }) {
    const c = cabinetOf(model, cabinetId);
    checkChain(points, offset);
    const dims = c.dims ?? [];
    const id = nextDimId(dims.map((d) => d.id));
    const dim = {
      id,
      view,
      points: copy(points),
      offset,
      ...withAnchors(anchorsOf(c, view, points, anchors, attach)),
    };
    return { model: putCabinet(model, { ...c, dims: [...dims, dim] }), created: [id] };
  },
});

export const cabinetSetDim = defineCommand<{
  cabinetId: Id;
  dimId: string;
  points?: Vec2[];
  offset?: number;
  anchors?: AnchorIn[];
}>({
  name: 'cabinet.setDim',
  label: 'Upravit kótu skříně',
  description:
    'Přesune vlastní kótu dimId skříně: points = nové body řetězu (přetažený bod), offset = nové odsazení ' +
    'kótovací čáry od prvního bodu (přetažená čára; i daleko mimo skříň). Nové body bez anchors = volné ' +
    'body (odkazy na dílce zmizí); anchors = nové odkazy po bodech.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      dimId: { type: 'string' },
      points: POINTS,
      offset: S.number('odsazení (mm)'),
      anchors: ANCHORS,
    },
    ['cabinetId', 'dimId'],
  ),
  run(model, { cabinetId, dimId, ...p }) {
    const c = cabinetOf(model, cabinetId);
    const dims = c.dims ?? [];
    const d = dims.find((x) => x.id === dimId) ?? fail('not-found', `Kóta ${dimId} ve skříni není`);
    const next: CabinetDim = {
      ...d,
      ...(p.points && { points: copy(p.points) }),
      ...(p.offset !== undefined && { offset: p.offset }),
    };
    checkChain(next.points, next.offset);
    if (p.points && !locksStay(d.points, next.points)) delete (next as { locked?: unknown }).locked;
    if (p.points || p.anchors) {
      const a = anchorsOf(c, d.view, next.points, p.anchors);
      delete (next as { anchors?: unknown }).anchors;
      Object.assign(next, withAnchors(a));
    }
    return { model: putCabinet(model, { ...c, dims: dims.map((x) => (x.id === dimId ? next : x)) }) };
  },
});

export const cabinetDeleteDims = defineCommand<{ cabinetId: Id; dimIds: string[] }>({
  name: 'cabinet.deleteDims',
  label: 'Smazat kóty skříně',
  description: 'Smaže vlastní kóty dimIds pohledů skříně cabinetId (id ukáže cabinet.list › dims).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, dimIds: { type: 'array', items: { type: 'string' }, minItems: 1 } }, [
    'cabinetId',
    'dimIds',
  ]),
  run(model, { cabinetId, dimIds }) {
    const c = cabinetOf(model, cabinetId);
    const dims = c.dims ?? [];
    for (const id of dimIds)
      if (!dims.some((d) => d.id === id)) fail('not-found', `Kóta ${id} ve skříni není`);
    return { model: putCabinet(model, { ...c, dims: dims.filter((d) => !dimIds.includes(d.id)) }) };
  },
});

export const cabinetHideAutoDims = defineCommand<{ cabinetId: Id; keys: string[] }>({
  name: 'cabinet.hideAutoDims',
  label: 'Smazat automatické kóty',
  description:
    'Smaže automatické kóty skříně keys (klíče z dotazu cabinet.autoDims, i jednu kótu společné řady ve výkresu ' +
    'sestavy – pod skříní, u které ji dotaz uvádí). Smazaná kóta zůstane smazaná i po přestavbě skříně (ruční ' +
    'úprava se zámkem), vrátí ji cabinet.resetAutoDims.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, keys: { type: 'array', items: { type: 'string' }, minItems: 1 } }, [
    'cabinetId',
    'keys',
  ]),
  run(model, { cabinetId, keys }) {
    const c = cabinetOf(model, cabinetId);
    const known = autoDimKeys(model, c);
    for (const k of keys) if (!known.has(k)) fail('not-found', `Automatická kóta ${k} ve skříni není`);
    const hiddenDims = [...new Set([...(c.hiddenDims ?? []), ...keys])];
    return { model: putCabinet(model, { ...c, hiddenDims }) };
  },
});

export const cabinetResetAutoDims = defineCommand<{ cabinetId: Id }>({
  name: 'cabinet.resetAutoDims',
  label: 'Obnovit automatické kóty',
  description: 'Vrátí všechny smazané automatické kóty skříně (výchozí stav kót pohledu a řezu).',
  group: GROUP,
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(model, { cabinetId }) {
    const { hiddenDims: _, ...c } = cabinetOf(model, cabinetId);
    return { model: putCabinet(model, c) };
  },
});
