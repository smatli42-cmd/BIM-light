// Úpravy dílců editoru atypu (navrh-atyp-nabytek-2 3.5–3.6, A1b–c): tah hrany dílce (jen ta hrana, základ 25),
// rozdělit dílec a přidat desku k ploše dílce až k nejbližšímu protějšku. Každý příkaz = jeden krok Zpět.
import { BOX_EDGES, boxRange, type BoxEdge, type LocalAxis } from '../../cabinet/dim-anchors.ts';
import {
  addedOrientation,
  addedRole,
  boardPlaneAxes,
  boardOfBox,
  boxAtFace,
  inwardFace,
  NORMAL_AXIS,
  splitBoardAt,
} from '../../cabinet/face-tool.ts';
import { withShiftedCutouts } from '../../cabinet/board-cutouts.ts';
import { dimsAfterSplit } from '../../cabinet/dim-keep.ts';
import { faceEdgeTree } from '../../cabinet/front-edge.ts';
import { boardBox, boardFromBox, type LocalBox } from '../../cabinet/frame.ts';
import { ROLE_NAMES } from '../../cabinet/roles.ts';
import { nextBoardId } from '../../cabinet/spaces.ts';
import { BOARD_ORIENTATIONS, type BoardOrientation, type BoardRole } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetAddBoard, cabinetSetBoard } from './boards.ts';
import { changeFronts } from './front-grid.ts';
import { keepItemsInPlan } from './keep-items.ts';
import { cabinetOf, GROUP, putCabinet, ROLE_ENUM } from './shared.ts';

const SIZE = { x: 'dx', y: 'dy', z: 'dz' } as const;
const AXIS = S.enumOf(['x', 'y', 'z'], 'lokální osa skříně: x po šířce, y do hloubky, z na výšku');
const EDGE = S.enumOf(
  BOX_EDGES,
  'hrana / plocha dílce: x0 levá, x1 pravá, y0 přední, y1 zadní, z0 spodní, z1 horní',
);

export const cabinetSetBoardEdge = defineCommand<{
  cabinetId: Id;
  boardId: string;
  edge: BoxEdge;
  value: number;
}>({
  name: 'cabinet.setBoardEdge',
  label: 'Posunout hranu dílce',
  description:
    'Tah hrany dílce: hrana edge dílce boardId jde na souřadnici value (mm v lokální soustavě skříně), ' +
    'protější hrana stojí (dílec se prodlouží / zkrátí). Vygenerovaný dílec se zamkne. Čelo nezávislých ' +
    'čel posune spáru dělení čel (soused se zmenší, vnitřek stojí).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, boardId: { type: 'string' }, edge: EDGE, value: S.number('mm') }, [
    'cabinetId',
    'boardId',
    'edge',
    'value',
  ]),
  run(model, { cabinetId, boardId, edge, value }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const b = c.boards.find((x) => x.id === boardId) ?? fail('not-found', `Dílec ${boardId} ve skříni není`);
    // Čelo z mřížky nezávislých čel (A2): posune spáru dělení čel, dílec zůstane bez zámku.
    const face = faceEdgeTree(c, boardId, edge, value);
    if (typeof face === 'string') fail('invalid', face);
    if (face) return changeFronts(model, cabinetId, () => face);
    const a = edge[0] as LocalAxis;
    const k = boardBox(b);
    const [lo, hi] = boxRange(k, a);
    const [n0, n1] = edge[1] === '0' ? [value, hi] : [lo, value];
    if (n1 - n0 < 1) fail('invalid', `Hrana ${edge} by přešla přes protější hranu dílce (${lo}–${hi} mm).`);
    const nb = boardFromBox(b, { ...k, [a]: n0, [SIZE[a]]: n1 - n0 } as LocalBox);
    const { x, y, z, length, width, thickness } = nb;
    const p = { cabinetId, boardId, x, y, z, length, width, thickness };
    const out = cabinetSetBoard.run(model, p, ctx);
    // Hýbe se jen hrana (základ 25): výřez se měří od rohu dílce, takže při posunu rohu dostane protiposun.
    const [u, v] = boardPlaneAxes(b.orientation);
    const by = edge[1] === '0' && !b.outline ? value - lo : 0;
    const moved = withShiftedCutouts(b, a === u ? by : 0, a === v ? by : 0);
    const next = cabinetOf(out.model, cabinetId);
    const boards = next.boards.map((x) => (x.id === boardId ? { ...x, ...moved } : x));
    const m = moved.cutouts ? putCabinet(out.model, { ...next, boards }) : out.model;
    return { ...out, model: b.orientation === 'flat' ? keepItemsInPlan(model, m, cabinetId) : m };
  },
});

export const cabinetSplitBoard = defineCommand<{
  cabinetId: Id;
  boardId: string;
  axis: LocalAxis;
  at: number;
  gap?: number;
}>({
  name: 'cabinet.splitBoard',
  label: 'Rozdělit dílec',
  description:
    'Rozdělí dílec boardId čarou kolmo na osu axis v místě at (mm v lokální soustavě skříně; osa musí ležet ' +
    'v rovině dílce): vzniknou dva dílce se stejnou rolí a materiálem, výřezy podle polohy, spára gap ' +
    '(výchozí 0). Druhý dílec je ruční (id v created), první vygenerovaný se zamkne.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string' },
      axis: AXIS,
      at: S.number('poloha čáry (mm)'),
      gap: S.number('spára mezi díly (mm), výchozí 0', { minimum: 0 }),
    },
    ['cabinetId', 'boardId', 'axis', 'at'],
  ),
  run(model, { cabinetId, boardId, axis, at, gap = 0 }) {
    const c = cabinetOf(model, cabinetId);
    const b = c.boards.find((x) => x.id === boardId) ?? fail('not-found', `Dílec ${boardId} ve skříni není`);
    const id = nextBoardId(c.boards);
    const got = splitBoardAt(b, axis, at, gap, id);
    if (typeof got === 'string') fail('invalid', got);
    const boards = c.boards.flatMap((x) => (x.id === boardId ? [...got] : [x]));
    const moved = (got[1].cutouts ?? []).map((x) => x.id);
    const dims = dimsAfterSplit(c.dims, boardId, axis, id, moved);
    return { model: putCabinet(model, { ...c, boards, ...(dims && { dims }) }), created: [id] };
  },
});

export const cabinetAddBoardAt = defineCommand<{
  cabinetId: Id;
  boardId: string;
  point: { x: number; y: number; z: number };
  face?: BoxEdge;
  role?: BoardRole;
  orientation?: BoardOrientation;
}>({
  name: 'cabinet.addBoardAt',
  label: 'Přidat desku k ploše',
  description:
    'Přidá desku kolmo k ploše dílce boardId v bodě point (lokální x, y, z; poloha nové desky po její ' +
    'tloušťce = střed) až k nejbližšímu protějšímu dílci (bez protějšku 400 mm). Klik na bok → police ' +
    'k příčce, na dno → příčka. face = plocha hostitele (výchozí strana dovnitř skříně), role výchozí ' +
    'police pevná (na dno / strop příčka), orientation výchozí podle role. Vrací id nové desky.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string' },
      point: S.object({ x: S.number('mm'), y: S.number('mm'), z: S.number('mm') }, ['x', 'y', 'z']),
      face: EDGE,
      role: ROLE_ENUM,
      orientation: S.enumOf(BOARD_ORIENTATIONS, 'natočení nové desky'),
    },
    ['cabinetId', 'boardId', 'point'],
  ),
  run(model, { cabinetId, boardId, point, ...p }, ctx) {
    const c = cabinetOf(model, cabinetId);
    const host =
      c.boards.find((x) => x.id === boardId) ?? fail('not-found', `Dílec ${boardId} ve skříni není`);
    const role = p.role ?? addedRole(host);
    const orientation = p.orientation ?? addedOrientation(host, role);
    const face = p.face ?? inwardFace(c, host);
    if (face[0] !== NORMAL_AXIS[host.orientation]) fail('invalid', `Plocha ${face} není líc ani rub dílce.`);
    const t = c.roles[role]?.thickness ?? 18;
    const k = boxAtFace(c, host, face, point, orientation, t);
    if (typeof k === 'string') fail('invalid', k);
    const params = { cabinetId, role, name: ROLE_NAMES[role], ...boardOfBox(orientation, k) };
    const out = cabinetAddBoard.run(model, params, ctx);
    const added = cabinetOf(out.model, cabinetId).boards.at(-1);
    return { model: out.model, created: added ? [added.id] : [] };
  },
});
