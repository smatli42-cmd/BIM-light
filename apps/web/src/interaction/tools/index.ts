// Registr nástrojů aplikace. Příkazy nad výběrem bez výběru nezačnou (hláška, zůstane Výběr).
import type { Session } from '../../session/session.ts';
import type { Tool, ToolId } from '../types.ts';
import { AngleTool } from './angle-tool.ts';
import { ArcWallTool } from './arc-wall-tool.ts';
import { distributeSelected } from './distribute.ts';
import { ArrayTool } from './commands/array-tool.ts';
import { AlignTool, RectTool, SplitTool, TrimTool, ZoomWindowTool } from './commands/edit-tools.ts';
import { ExtendTrimTool } from './commands/extend-trim-tool.ts';
import { DemolishTool } from './commands/demolish-tool.ts';
import { PasteTool } from './commands/paste-tool.ts';
import { ScaleTool } from './commands/scale-tool.ts';
import { MirrorTool, RotateTool } from './commands/transform-tools.ts';
import { CopyTool, MoveTool } from './commands/move-copy-tools.ts';
import { hasMovable } from '../../session/move-selection.ts';
import { DimensionTool } from './dimension-tool.ts';
import { OpeningTool } from './opening-tool.ts';
import { WindowTool } from './window-tool.ts';
import { PickLineTool } from './pick-line-tool.ts';
import { FloorDivideTool } from './floor-divide-tool.ts';
import { BlockFromSelectionTool } from './block-from-selection-tool.ts';
import { TileOriginTool } from './tile-origin-tool.ts';
import { RoomTool } from './room-tool.ts';
import { DormerTool } from './dormer-tool.ts';
import { RoofWindowTool } from './roof-window-tool.ts';
import { DrainTool } from './drain-tool.ts';
import { SymbolTool } from './symbol-tool.ts';
import { DrainageLineTool } from './drainage-line-tool.ts';
import { ScupperTool } from './scupper-tool.ts';
import { StairTool } from './stair-tool.ts';
import { RailingTool } from './railing-tool.ts';
import { AtypTool } from './atyp-tool.ts';
import { NewFurnitureTool } from './new-furniture-tool.ts';
import { FixtureTool } from './fixture-tool.ts';
import { ItemTool } from './item-tool.ts';
import { ElectroTool } from './electro-tool.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { NOT_IN_3D, TOOLS_3D } from '../../view3d/tool-3d.ts';
import { SectionTool } from './section-tool.ts';
import { LevelDimTool } from './level-dim-tool.ts';
import { CompositionTagTool } from './composition-tag-tool.ts';
import { FootingOpeningTool } from './footing-opening-tool.ts';
import { FootingPadTool } from './footing-pad-tool.ts';
import { FootingTool } from './footing-tool.ts';
import { SlabTool } from './slab-tool.ts';
import { CeilingTool } from './ceiling-tool.ts';
import { RoofBuildingTool } from './roof-building-tool.ts';
import { roofDefaults } from '../../session/roof-defaults.ts';
import { SlabRoomTool } from './slab-room-tool.ts';
import { BeamBoxTool } from './beam-box-tool.ts';
import { BeamTool } from './beam-tool.ts';
import { BeamPlaceTool } from './beam-place-tool.ts';
import { beamMethod } from '../../session/beam-place-defaults.ts';
import { HideLineTool } from './hide-line-tool.ts';
import { JoinTool } from './join-tool.ts';
import { SlabWallsTool } from './slab-walls-tool.ts';
import { SelectTool } from './select/select-tool.ts';
import { WallTool } from './wall-tool.ts';
import { DraftTool } from './draft/draft-tool.ts';
import { DraftEditTool } from './draft-edit/plan-tool.ts';
import { OutlineWallTool, WandWallTool } from './wall-outline-tool.ts';

const FACTORIES: Record<ToolId, (s: Session) => Tool> = {
  select: (s) => new SelectTool(s),
  wall: (s) => new WallTool(s),
  arc: (s) => new ArcWallTool(s),
  dimension: (s) => new DimensionTool(s),
  angle: (s) => new AngleTool(s),
  move: (s) => new MoveTool(s),
  copy: (s) => new CopyTool(s),
  rotate: (s) => new RotateTool(s),
  mirror: (s) => new MirrorTool(s),
  array: (s) => new ArrayTool(s),
  scale: (s) => new ScaleTool(s),
  align: (s) => new AlignTool(s),
  trim: (s) => new TrimTool(s),
  extend: (s) => new ExtendTrimTool(s, 'extend'),
  trimElement: (s) => new ExtendTrimTool(s, 'trimElement'),
  split: (s) => new SplitTool(s),
  demolish: (s) => new DemolishTool(s),
  rect: (s) => new RectTool(s),
  zoomwin: (s) => new ZoomWindowTool(s),
  paste: (s) => new PasteTool(s),
  pickline: (s) => new PickLineTool(s),
  tileOrigin: (s) => new TileOriginTool(s),
  blockFromSelection: (s) => new BlockFromSelectionTool(s),
  floorDivide: (s) => new FloorDivideTool(s),
  atyp: (s) => new AtypTool(s),
  newFurniture: (s) => new NewFurnitureTool(s),
  wallOutline: (s) => new OutlineWallTool(s),
  wallWand: (s) => new WandWallTool(s),
  window: (s) => new WindowTool(s, 'window'),
  door: (s) => new WindowTool(s, 'door'),
  opening: (s) => (s.openingDefaults.host === 'slab' ? new SlabTool(s, 'opening') : new OpeningTool(s)),
  // Metoda „podle stěn“ má vlastní nástroj interakce (info box přepne metodu a nástroj znovu vytvoří).
  slab: (s) =>
    s.slab.method === 'walls'
      ? new SlabWallsTool(s)
      : s.slab.method === 'room'
        ? new SlabRoomTool(s)
        : new SlabTool(s),
  ceiling: (s) => new CeilingTool(s),
  beamBox: (s) => new BeamBoxTool(s),
  footing: (s) => new FootingTool(s),
  footingPad: (s) => new FootingPadTool(s),
  footingOpening: (s) => new FootingOpeningTool(s),
  roof: (s) => (roofDefaults(s).method === 'building' ? new RoofBuildingTool(s) : new SlabTool(s, 'roof')),
  dormer: (s) => new DormerTool(s),
  roofWindow: (s) => new RoofWindowTool(s),
  distribute: distributeSelected,
  drain: (s) => new DrainTool(s),
  drainageLine: (s) => new DrainageLineTool(s),
  scupper: (s) => new ScupperTool(s),
  stair: (s) => new StairTool(s),
  railing: (s) => new RailingTool(s),
  item: (s) => new ItemTool(s),
  fixture: (s) => new FixtureTool(s),
  electro: (s) => new ElectroTool(s),
  beam: (s) => (beamMethod(s, 'plan') === 'line' ? new BeamTool(s) : new BeamPlaceTool(s)),
  join: (s) => new JoinTool(s),
  hideLine: (s) => new HideLineTool(s),
  room: (s) => new RoomTool(s),
  section: (s) => new SectionTool(s),
  levelDim: (s) => new LevelDimTool(s),
  compositionTag: () => new CompositionTagTool(),
  symbol: (s) => new SymbolTool(s),
  draftLine: (s) => new DraftTool(s, 'draftLine'),
  draftPolyline: (s) => new DraftTool(s, 'draftPolyline'),
  draftArc: (s) => new DraftTool(s, 'draftArc'),
  draftCircle: (s) => new DraftTool(s, 'draftCircle'),
  draftRect: (s) => new DraftTool(s, 'draftRect'),
  draftHatch: (s) => new DraftTool(s, 'draftHatch'),
  draftText: (s) => new DraftTool(s, 'draftText'),
  draftLabel: (s) => new DraftTool(s, 'draftLabel'),
  // Úpravy 2D kresby (ED1) – motor draft-edit/ (stejný v řezu a na papíře).
  draftOffset: (s) => new DraftEditTool(s, 'draftOffset'),
  draftFillet: (s) => new DraftEditTool(s, 'draftFillet'),
  draftChamfer: (s) => new DraftEditTool(s, 'draftChamfer'),
  draftBreak: (s) => new DraftEditTool(s, 'draftBreak'),
  draftJoin: (s) => new DraftEditTool(s, 'draftJoin'),
  draftExplode: (s) => new DraftEditTool(s, 'draftExplode'),
  draftScale: (s) => new DraftEditTool(s, 'draftScale'),
  draftRotate: (s) => new DraftEditTool(s, 'draftRotate'),
  draftStretch: (s) => new DraftEditTool(s, 'draftStretch'),
  draftPolar: (s) => new DraftEditTool(s, 'draftPolar'),
  draftGrid: (s) => new DraftEditTool(s, 'draftGrid'),
  draftMatch: (s) => new DraftEditTool(s, 'draftMatch'),
  draftMeasure: (s) => new DraftEditTool(s, 'draftMeasure'),
  draftTrim: (s) => new DraftEditTool(s, 'draftTrim'),
  draftExtend: (s) => new DraftEditTool(s, 'draftExtend'),
  draftArcTangent: (s) => new DraftEditTool(s, 'draftArcTangent'),
  draftCircleTTR: (s) => new DraftEditTool(s, 'draftCircleTTR'),
  draftLineTT: (s) => new DraftEditTool(s, 'draftLineTT'),
  draftPolygon: (s) => new DraftEditTool(s, 'draftPolygon'),
  draftEllipse: (s) => new DraftEditTool(s, 'draftEllipse'),
  draftSpline: (s) => new DraftEditTool(s, 'draftSpline'),
  draftHatchPick: (s) => new DraftEditTool(s, 'draftHatchPick'),
  draftMove: (s) => new DraftEditTool(s, 'draftMove'),
  draftCopy: (s) => new DraftEditTool(s, 'draftCopy'),
  draftMirror: (s) => new DraftEditTool(s, 'draftMirror'),
  draftDimAligned: (s) => new DraftEditTool(s, 'draftDimAligned'),
  draftDimRadius: (s) => new DraftEditTool(s, 'draftDimRadius'),
  draftDimDiameter: (s) => new DraftEditTool(s, 'draftDimDiameter'),
  draftDimAngle: (s) => new DraftEditTool(s, 'draftDimAngle'),
  draftDimArc: (s) => new DraftEditTool(s, 'draftDimArc'),
  draftDimValue: (s) => new DraftEditTool(s, 'draftDimValue'),
};

/** Nástroje, které pracují s výběrem (otočení, zrcadlení, měřítko se stěnami; zrcadlení i s otvory). */
export const NEEDS_SELECTION: readonly ToolId[] = [
  'move',
  'copy',
  'rotate',
  'mirror',
  'array',
  'distribute',
  'scale',
];
const OPENING_OK: readonly ToolId[] = ['mirror'];
/** Přesun, kopie, pole, otočení a zrcadlení: všechny druhy prvků přes společnou službu jádra. */
const ANY_OK: readonly ToolId[] = ['move', 'copy', 'array', 'distribute', 'rotate', 'mirror'];

export function createTool(id: ToolId, s: Session): Tool {
  const openings = OPENING_OK.includes(id) && s.selection.openings.length > 0;
  const any = ANY_OK.includes(id) && hasMovable(s.selection);
  if (NEEDS_SELECTION.includes(id) && !s.selection.walls.length && !openings && !any) {
    s.toast(ANY_OK.includes(id) ? 'Nejdřív vyber prvky.' : 'Nejdřív vyber stěny.', 'bad');
    return new SelectTool(s);
  }
  // Ve 3D okně jen nástroje, které tam fungují (view3d/tool-3d.ts); ostatní = Výběr s hláškou.
  if (is3DFocused(s) && !TOOLS_3D.has(id)) {
    s.toast(`Tento nástroj ${NOT_IN_3D} – přepni do půdorysu.`, 'bad');
    return new SelectTool(s);
  }
  if (id === 'paste' && !s.clipboard) {
    s.toast('Schránka je prázdná.', 'bad');
    return new SelectTool(s);
  }
  return FACTORIES[id](s);
}
