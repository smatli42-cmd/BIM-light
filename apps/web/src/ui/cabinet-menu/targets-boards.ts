// Cíle desek, čalounění, doplňků a stolu. Co patří na desku, působí na vybranou desku (u stolu bez výběru na desku
// stolu); bez výběru panel řekne, co nejdřív vybrat.
import {
  FITTING_PREFIX,
  hasLegs,
  libraryInProject,
  partTemplateId,
  tableTop,
  topShapeOf,
  type Board,
  type FaceToolMode,
  type ItemTemplateId,
  type TopShape,
} from '@bim-light/core';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { editBoardOutline } from '../../session/board-shape.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { faceToolOf, setFaceTool } from '../../session/cabinet-face-tool.ts';
import { legToolOf, setLegTool, type LegTool } from '../../session/cabinet-leg-tool.ts';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { selectEditorTool } from '../../session/cabinet-tools.ts';
import { additions } from '../cabinet-editor/FittingProps.tsx';
import { accessoryTop, placeAccessory } from '../cabinet-editor/TableProps.tsx';
import type { SubId } from './catalog.ts';
import { pickedBoard } from './ctx.ts';
import type { Ctx, Target, Targets } from './targets.ts';

export const PICK_BOARD = 'Nejdřív klikněte v kresbě na desku, na kterou to patří.';

const boardOf = ({ c }: Ctx) => pickedBoard(c) ?? (c.kind === 'table' ? tableTop(c) : undefined);

/** Změna vybrané desky; `ok` = na které desky jde (ostatním se funkce nenabídne). */
const onBoard = (run: (x: Ctx, b: Board) => void, ok?: (x: Ctx, b: Board) => boolean): Target => ({
  can: (x) => {
    const b = boardOf(x);
    return !b || (ok?.(x, b) ?? true);
  },
  run: (x) => {
    const b = boardOf(x);
    if (b) run(x, b);
    else x.s.toast(PICK_BOARD);
  },
});

const face = (mode: FaceToolMode): Target => ({
  on: ({ c }) => faceToolOf(c.id) === mode,
  run: ({ s, c }) => {
    const same = faceToolOf(c.id) === mode;
    selectEditorTool(s, c.id);
    if (!same) setFaceTool(s, c.id, mode);
  },
});

/** Stránka s poli vybrané desky; deska stolu se pro ni vybere. */
const boardPage = (id: SubId) =>
  onBoard(({ s, c }, b) => {
    if (!pickedBoard(c)) pickBoard(s, c.id, b.id);
    openMenuPage(s, c, id, 'pridat');
  });

/** Přidá kování nebo čalounění a rovnou ho vybere, ať jde nastavit. */
function addPicked({ s, c }: Ctx, add: () => void) {
  const had = new Set(c.fittings?.map((f) => f.id));
  add();
  const now = s.model.cabinets[c.id]?.fittings?.find((f) => !had.has(f.id));
  if (now) pickBoard(s, c.id, FITTING_PREFIX + now.id);
}

/** Čalounění ze vzoru na vybranou desku. */
export const softOn = (template: string) =>
  onBoard(
    (x, b) => {
      const p = { cabinetId: x.c.id, kind: 'upholstery', host: b.id, part: { template } };
      addPicked(x, () => x.s.run('cabinet.addFitting', p));
    },
    (_, b) => b.role !== 'glass' && b.role !== 'mirror',
  );
/** Vzory programu (cabinet.partTemplates). */
export const SOFT_KEYS = ['plain', 'piped', 'channels-v', 'channels-h', 'squares', 'diamonds'] as const;
const soft = (key: (typeof SOFT_KEYS)[number]) => softOn(`upholstery-${key}`);

const fitting = (key: string) =>
  onBoard(
    (x, b) => addPicked(x, () => additions(x.s, x.c, b).find(([k]) => k === key)?.[2]()),
    ({ s, c }, b) => additions(s, c, b).some(([k]) => k === key),
  );

const accessory = (template: ItemTemplateId): Target => ({
  can: ({ c }) => !!accessoryTop(c),
  on: ({ c }) => boardCutoutPlacing(c.id)?.template === template,
  run: ({ s, c }) => {
    const same = boardCutoutPlacing(c.id)?.template === template;
    selectEditorTool(s, c.id);
    if (!same) placeAccessory(s, c, template);
  },
});

const table = (patch: Record<string, unknown>, now: (x: Ctx) => boolean): Target => ({
  can: ({ c }) => !!c.table,
  on: now,
  run: ({ s, c }) => s.run('cabinet.setTable', { cabinetId: c.id, ...patch }),
});
const shapeNow = ({ c }: Ctx): TopShape | null => {
  const top = tableTop(c);
  return c.table && top ? topShapeOf(c.table, top).shape : null;
};
const shape = (v: TopShape) => table({ shape: v }, (x) => shapeNow(x) === v);
const base = (v: string) => table({ base: v }, ({ c }) => c.table?.base === v);
const profile = (key: string) =>
  table({ template: key }, ({ s, c }) => s.model.profiles[c.table?.profileId ?? '']?.source?.itemId === key);
/** Vzor knihovny: po vložení je v projektu jako šablona, dlaždice zůstane jedna. */
const part = (key: string): Target => ({
  can: ({ c }) => !!c.table,
  on: ({ s, c }) => {
    const id = libraryInProject(s.model, key);
    return !!id && partTemplateId(s.model, c.table?.baseTypeId, 'tableBase') === id;
  },
  run: ({ s, c }) =>
    s.run('cabinet.setTable', {
      cabinetId: c.id,
      basePart: { template: libraryInProject(s.model, key) ?? key },
    }),
});

/** Přidání nohy nebo lubu klikem do půdorysu; jen podnož z nohou (rám, čtyři nohy). */
const bar = (kind: LegTool['kind'], across: boolean): Target => {
  const on = ({ c }: Ctx) => legToolOf(c.id)?.kind === kind && legToolOf(c.id)?.across === across;
  return {
    can: ({ c }) => hasLegs(c),
    on,
    run: (x) => {
      const same = on(x);
      selectEditorTool(x.s, x.c.id);
      if (!same) setLegTool(x.s, x.c.id, { kind, across });
    },
  };
};

const outline = onBoard(({ s, c }, b) => void editBoardOutline(s, c.id, b.id));
const topOutline: Target = {
  can: ({ c }) => !!c.table,
  on: (x) => shapeNow(x) === 'contour',
  run: ({ s, c }) => {
    const top = tableTop(c);
    if (top) editBoardOutline(s, c.id, top.id);
  },
};

export const BOARD_TARGETS: Targets = {
  deskaPl: face('add'),
  rozdelit: face('split'),
  vyrez: face('hole'),
  vyrezT: boardPage('vyrezy'),
  hrana: boardPage('hrany'),
  obrys: outline,
  ca_hladke: soft('plain'),
  ca_lem: soft('piped'),
  ca_svisle: soft('channels-v'),
  ca_vodorovne: soft('channels-h'),
  ca_ctverce: soft('squares'),
  ca_kosoctverce: soft('diamonds'),
  konzole: fitting('bracket'),
  trny: fitting('pin'),
  hacky: fitting('hook'),
  vesLista: fitting('hangerRail'),
  zrcadlo: fitting('mirror'),
  policka: fitting('shelf'),
  pruchodka: accessory('grommet'),
  blokZas: accessory('powerBlock'),
  zasPod: accessory('deskDrawer'),
  zlab: accessory('cableTray'),
  top_rect: shape('rect'),
  top_round: shape('round'),
  top_zaob: shape('rounded'),
  top_oval: shape('oval'),
  top_vlastni: topOutline,
  pod_frame: base('frame'),
  pod_legs: base('legs'),
  pod_pedestal: base('pedestal'),
  pod_x: part('x-frame'),
  pod_lich: part('trapezoid-frame'),
  nohaPl: bar('leg', true),
  lubPl: bar('rail', true),
  lubPod: bar('rail', false),
  pr_4040: profile('rhs-40x40'),
  pr_6030: profile('rhs-60x30'),
  pr_80: profile('tube-80x3'),
  pr_dalsi: { can: ({ c }) => !!c.table, run: ({ s, c }) => openMenuPage(s, c, 'podProfil', 'pridat') },
};
