// Obsah info boxu podle situace (koncepce rozhraní, část 2 D): příkaz nad výběrem → jeho volby;
// výběr → vlastnosti vybraných prvků; nástroj Stěna → výchozí nastavení nových stěn; Otvor → rozměry
// nového otvoru; Deska → výchozí nastavení nové desky; Výběr bez výběru → metoda výběru.
import { NewSymbolInfo } from './NewSymbolInfo.tsx';
import { NewFootingInfo } from '../footing/NewFootingInfo.tsx';
import { NewOpeningInfo } from '../footing/OpeningsSection.tsx';
import { NewBeamBoxInfo } from '../beam-box/NewBeamBoxInfo.tsx';
import { NewPadInfo } from '../footing/NewPadInfo.tsx';
import { NewElectroInfo } from '../electro/NewElectroInfo.tsx';
import { NewDormerInfo } from '../dormer/DormerInfo.tsx';
import { NewStairInfo } from '../stair/StairInfo.tsx';
import { NewRailingInfo } from '../railing/RailingInfo.tsx';
import { WALL_TOOLS } from '../../interaction/tools/wall-method.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { OpeningPanel } from '../OpeningPanel.tsx';
import { CommandOptions, DimensionOptions, SelectOptions } from './ToolOptions.tsx';
import { TagAllSection } from './WallTags.tsx';
import { ModelCheckSection } from './ModelCheck.tsx';
import { NewWallInfo } from './WallInfo.tsx';
import { NewSlabInfo } from './SlabInfo.tsx';
import { NewRoofInfo } from './RoofNewInfo.tsx';
import { HideLineInfo } from './HideLineInfo.tsx';
import { JoinInfo } from './JoinInfo.tsx';
import { NewRoomPanel } from './RoomInfo.tsx';
import { NewSectionInfo } from './SectionInfo.tsx';
import { NewLevelDimInfo } from './LevelDimInfo.tsx';
import { NewCompositionTagInfo } from './CompositionTagInfo.tsx';
import { TempSection } from './TempSection.tsx';
import { SelectedGroupsInfo } from './GroupInfo.tsx';
import { BackToGroup, EditModeInfo } from '../group-edit/MemberList.tsx';
import { groupUi } from '../../session/groups.ts';
import { SELECTION_PANELS } from './selection-panels.tsx';
import { NewDraftInfo } from './DraftInfo.tsx';
import { SelectedFurnitureLabels } from '../furniture/FurnitureLabels.tsx';
import { OpenPieceCut } from '../piece-drawing/PieceCutFields.tsx';
import { SelectedFurnitureStatus } from '../furniture/FurnitureStatus.tsx';
import { SelectedPlanOrder } from '../furniture/PlanOrder.tsx';
import { DRAFT_TOOLS, isDraftTool } from '../../interaction/tools/draft/draft-kinds.ts';

const COMMANDS: readonly ToolId[] = ['move', 'copy', 'rotate', 'mirror', 'array', 'align', 'trim', 'split'];

/** Vlastnosti výběru: skupina, panely druhů podle tabulky (selection-panels.tsx), zobrazení v okně. */
function Selection({ s }: { s: Session }) {
  return (
    <>
      <BackToGroup s={s} />
      <OpenPieceCut s={s} />
      <SelectedGroupsInfo s={s} />
      {/* Seznam je pevný (pořadí řádků tabulky), klíčem je proto pořadí. */}
      {SELECTION_PANELS.map((Panel, i) => (
        <Panel key={i} s={s} />
      ))}
      <SelectedFurnitureStatus s={s} />
      <SelectedPlanOrder s={s} />
      <SelectedFurnitureLabels s={s} />
      <TempSection s={s} />
    </>
  );
}

/** Nástroje, které kreslí nové prvky (info box = výchozí nastavení nových prvků). */
export const CREATE_TOOLS: readonly ToolId[] = [
  ...WALL_TOOLS,
  'slab',
  'ceiling',
  'beamBox',
  'footing',
  'footingPad',
  'footingOpening',
  'roof',
  'dormer',
  'roofWindow',
  'stair',
  'railing',
  'item',
  'electro',
  'beam',
  'room',
  'section',
  'levelDim',
  'compositionTag',
  ...DRAFT_TOOLS,
];
export const isCreateTool = (id: ToolId) => CREATE_TOOLS.includes(id);

/** Nástroje, které mají svůj info box i nad výběrem. */
const OWN_INFO: readonly ToolId[] = [...COMMANDS, 'opening', 'window', 'door', 'join', 'hideLine', 'atyp'];
/** Ukazuje info box vlastnosti výběru (a ne nastavení nástroje)? */
export const showsSelection = (s: Session): boolean =>
  !s.selection.empty && !isCreateTool(s.tool.id) && !OWN_INFO.includes(s.tool.id);

export function InfoContent({ s }: { s: Session }) {
  const id = s.tool.id;
  const any = !s.selection.empty;
  if (COMMANDS.includes(id)) return <CommandOptions s={s} />;
  if (id === 'opening') return <OpeningPanel s={s} />;
  if (id === 'join') return <JoinInfo s={s} />;
  if (id === 'hideLine') return <HideLineInfo s={s} />;
  if (id === 'dimension' && !any) return <DimensionOptions s={s} />;
  if (id === 'symbol' && !any) return <NewSymbolInfo s={s} />;
  // Kreslicí nástroj ukáže svoje nastavení i při výběru (hlášení uživatele 2026-11-28: po Střeše klik na
  // Trám ukazoval dál vybranou střechu, takže to vypadalo, že nástroj zůstal Střecha).
  if (showsSelection(s)) return <Selection s={s} />;
  if (groupUi(s).edit && id === 'select') return <EditModeInfo s={s} />;
  if (WALL_TOOLS.includes(id)) return <NewWallInfo s={s} />;
  if (id === 'slab') return <NewSlabInfo s={s} />;
  if (id === 'beamBox') return <NewBeamBoxInfo s={s} />;
  if (id === 'footing') return <NewFootingInfo s={s} />;
  if (id === 'footingPad') return <NewPadInfo s={s} />;
  if (id === 'footingOpening') return <NewOpeningInfo s={s} />;
  if (id === 'roof') return <NewRoofInfo s={s} />;
  if (id === 'dormer') return <NewDormerInfo s={s} />;
  if (id === 'stair') return <NewStairInfo s={s} />;
  if (id === 'railing') return <NewRailingInfo s={s} />;
  if (id === 'electro') return <NewElectroInfo s={s} />;
  if (id === 'room') return <NewRoomPanel s={s} />;
  if (id === 'section') return <NewSectionInfo s={s} />;
  if (id === 'levelDim') return <NewLevelDimInfo s={s} />;
  if (id === 'compositionTag') return <NewCompositionTagInfo s={s} />;
  if (isDraftTool(id)) return <NewDraftInfo s={s} />;
  return (
    <>
      <SelectOptions s={s} />
      <TempSection s={s} />
      <TagAllSection s={s} />
      <ModelCheckSection s={s} />
    </>
  );
}
