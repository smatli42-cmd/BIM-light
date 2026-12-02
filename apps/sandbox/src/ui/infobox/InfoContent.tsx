// Obsah info boxu podle situace (koncepce rozhraní, část 2 D): příkaz nad výběrem → jeho volby;
// výběr → vlastnosti vybraných prvků; nástroj Stěna → výchozí nastavení nových stěn; Otvor → rozměry
// nového otvoru; Deska → výchozí nastavení nové desky; Výběr bez výběru → metoda výběru.
import { NewDormerInfo, SelectedDormerInfo } from '../dormer/DormerInfo.tsx';
import { NewStairInfo, SelectedStairInfo } from '../stair/StairInfo.tsx';
import { NewRailingInfo, SelectedRailingInfo } from '../railing/RailingInfo.tsx';
import { findSlab, findWall, type Slab, type Wall } from '@bim-light/core';
import { WALL_TOOLS } from '../../interaction/tools/wall-method.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { OpeningPanel } from '../OpeningPanel.tsx';
import { NewWindowInfo } from './WindowNewInfo.tsx';
import { CommandOptions, DimensionOptions, SelectOptions } from './ToolOptions.tsx';
import { TagAllSection } from './WallTags.tsx';
import { ModelCheckSection } from './ModelCheck.tsx';
import { NewWallInfo, SelectedWallsInfo } from './WallInfo.tsx';
import { NewSlabInfo, SelectedSlabsInfo } from './SlabInfo.tsx';
import { SelectedSlabOpenings } from './SlabOpeningInfo.tsx';
import { SelectedRoofsInfo } from './RoofInfo.tsx';
import { NewRoofInfo } from './RoofNewInfo.tsx';
import { SelectedBeamsInfo } from './BeamInfo.tsx';
import { NewBeamInfo } from './BeamNewInfo.tsx';
import { JoinInfo } from './JoinInfo.tsx';
import { NewRoomPanel, SelectedRoomsInfo } from './RoomInfo.tsx';
import { NewSectionInfo, SelectedSectionsInfo } from './SectionInfo.tsx';
import { NewLevelDimInfo, SelectedLevelDimsInfo } from './LevelDimInfo.tsx';
import { NewCompositionTagInfo, SelectedCompositionTagsInfo } from './CompositionTagInfo.tsx';
import { TempSection } from './TempSection.tsx';
import { SelectedGroupsInfo } from './GroupInfo.tsx';
import { DraftSelection, NewDraftInfo } from './DraftInfo.tsx';
import { DRAFT_TOOLS, isDraftTool } from '../../interaction/tools/draft/draft-kinds.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';

const COMMANDS: readonly ToolId[] = ['move', 'copy', 'rotate', 'mirror', 'array', 'align', 'trim', 'split'];

function Selection({ s }: { s: Session }) {
  const walls = s.selection.walls.map((id) => findWall(s.model, id)).filter((w): w is Wall => !!w);
  const slabs = s.selection.slabs.map((id) => findSlab(s.model, id)).filter((x): x is Slab => !!x);
  const dims = s.selection.dims.length;
  const stairs = s.selection.stairs.flatMap((id) => s.model.stairs[id] ?? []);
  const railings = s.selection.railings.flatMap((id) => s.model.railings[id] ?? []);
  return (
    <>
      <SelectedGroupsInfo s={s} />
      {walls.length > 0 && <SelectedWallsInfo key={walls.map((w) => w.id).join()} s={s} walls={walls} />}
      <OpeningPanel s={s} />
      <SelectedSlabOpenings s={s} />
      <SelectedRoomsInfo s={s} />
      <SelectedSectionsInfo s={s} />
      <SelectedLevelDimsInfo s={s} />
      <SelectedCompositionTagsInfo s={s} />
      <SelectedDormerInfo s={s} />
      <SelectedRoofsInfo s={s} />
      <SelectedBeamsInfo s={s} />
      {stairs.length > 0 && <SelectedStairInfo key={stairs.map((x) => x.id).join()} s={s} stairs={stairs} />}
      {railings.length > 0 && (
        <SelectedRailingInfo key={railings.map((x) => x.id).join()} s={s} railings={railings} />
      )}
      <DraftSelection s={s} />
      {slabs.length > 0 && <SelectedSlabsInfo key={slabs.map((x) => x.id).join()} s={s} slabs={slabs} />}
      {dims > 0 && (
        <section>
          <h2 data-testid="sel-dims">Vybrané kóty ({dims})</h2>
          <button onClick={() => s.run('selection.delete', { dimensionIds: s.selection.dims })}>
            Smazat <kbd>Del</kbd>
          </button>
          <button data-testid="sel-dims-settings" onClick={() => openDimensionSettings(s)}>
            Nastavení kót…
          </button>
        </section>
      )}
      <TempSection s={s} />
    </>
  );
}

/** Nástroje, které kreslí nové prvky (info box = výchozí nastavení nových prvků). */
export const CREATE_TOOLS: readonly ToolId[] = [
  ...WALL_TOOLS,
  'slab',
  'roof',
  'dormer',
  'stair',
  'railing',
  'beam',
  'room',
  'section',
  'levelDim',
  'compositionTag',
  ...DRAFT_TOOLS,
];
export const isCreateTool = (id: ToolId) => CREATE_TOOLS.includes(id);

export function InfoContent({ s }: { s: Session }) {
  const id = s.tool.id;
  const any = !s.selection.empty;
  if (COMMANDS.includes(id)) return <CommandOptions s={s} />;
  if (id === 'opening') return <OpeningPanel s={s} />;
  if (id === 'window' || id === 'door') return <NewWindowInfo s={s} kind={id} />;
  if (id === 'join') return <JoinInfo s={s} />;
  if (id === 'dimension' && !any) return <DimensionOptions s={s} />;
  // Kreslicí nástroj ukáže svoje nastavení i při výběru (hlášení uživatele 2026-11-28: po Střeše klik na
  // Trám ukazoval dál vybranou střechu, takže to vypadalo, že nástroj zůstal Střecha).
  if (any && !isCreateTool(id)) return <Selection s={s} />;
  if (WALL_TOOLS.includes(id)) return <NewWallInfo s={s} />;
  if (id === 'slab') return <NewSlabInfo s={s} />;
  if (id === 'roof') return <NewRoofInfo s={s} />;
  if (id === 'dormer') return <NewDormerInfo s={s} />;
  if (id === 'stair') return <NewStairInfo s={s} />;
  if (id === 'railing') return <NewRailingInfo s={s} />;
  if (id === 'beam') return <NewBeamInfo s={s} />;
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
