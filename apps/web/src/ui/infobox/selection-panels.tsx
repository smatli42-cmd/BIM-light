// Rozcestník info boxu nad výběrem (revize 59-3): jedna tabulka „klíč výběru → panel a nadpis“ místo řetězu
// ručních podmínek. Klíče jsou z registru druhů jádra (`PICK_KEYS`), takže chybějící řádek pro nový klíč
// neprojde překladem. Pořadí řádků = pořadí panelů v info boxu. Panely si vybrané prvky čtou samy a bez nich
// nevykreslí nic – při výběru více druhů se ukážou pod sebou.
import {
  findSlab,
  findWall,
  openingsTitle,
  wallDrawProblem,
  type PickKey,
  type Slab,
  type Wall,
} from '@bim-light/core';
import type { JSX } from 'preact';
import { SelectedSymbolsInfo } from './SymbolInfo.tsx';
import type { Session } from '../../session/session.ts';
import { openDimensionSettings } from '../dimension-settings/DimensionSettingsDialog.tsx';
import { ComposeDormer } from '../dormer/ComposeDormer.tsx';
import { SelectedDormerInfo } from '../dormer/DormerInfo.tsx';
import { OpeningPanel } from '../OpeningPanel.tsx';
import { SelectedRailingInfo } from '../railing/RailingInfo.tsx';
import { AssemblyInfo, selectedAssembly } from '../assembly/AssemblyInfo.tsx';
import { SelectedCabinetInfo } from '../cabinet/CabinetInfo.tsx';
import { SelectedItemsInfo } from '../item/ItemInfo.tsx';
import { SelectedWorktopsInfo } from '../worktop/WorktopInfo.tsx';
import { SelectedStairInfo } from '../stair/StairInfo.tsx';
import { SelectedBeamsInfo } from './BeamInfo.tsx';
import { SelectedCompositionTagsInfo } from './CompositionTagInfo.tsx';
import { SelectedDimItems } from './DimItems.tsx';
import { DraftSelection } from './DraftInfo.tsx';
import { SelectedLevelDimsInfo } from './LevelDimInfo.tsx';
import { lookText } from './own-look.ts';
import { SelectedRoofsInfo } from './RoofInfo.tsx';
import { SelectedRoomsInfo } from './RoomInfo.tsx';
import { SelectedSectionsInfo } from './SectionInfo.tsx';
import { SelectedSlabsInfo } from './SlabInfo.tsx';
import { SelectedSlabOpenings } from './SlabOpeningInfo.tsx';
import { SelectedWallsInfo } from './WallInfo.tsx';
import { BrokenWalls } from './BrokenWalls.tsx';
import { SelectedElectroInfo } from '../electro/ElectroInfo.tsx';
import { SelectedBeamBoxesInfo } from '../beam-box/BeamBoxInfo.tsx';
import { CeilingsPanel } from '../ceiling/CeilingPanel.tsx';
import { SelectedFootingsInfo } from '../footing/FootingInfo.tsx';
import { SelectedDrainsInfo } from './DrainInfo.tsx';
import { slovo } from '../../session/sada-okna.ts';

type Panel = (p: { s: Session }) => JSX.Element | null;

export interface InfoRow {
  /** Panel vlastností vybraných prvků; null = rozhraní tento druh nevybírá, panel nemá. */
  readonly Panel: Panel | null;
  /** Nadpis info boxu, když je vybraný jen tento druh: [jeden, více], nebo funkce. */
  readonly title: readonly [string, string] | ((s: Session) => string);
  /** Podnadpis místo „vybráno: N“. */
  readonly sub?: (n: number) => string;
}

function WallsPanel({ s }: { s: Session }) {
  const all = s.selection.walls.map((id) => findWall(s.model, id)).filter((w): w is Wall => !!w);
  // Stěnu, kterou nejde spočítat (revize 34-1), panel vlastností neukáže – místo něj důvod a Smazat.
  const walls = all.filter((w) => wallDrawProblem(s.model, w) === null);
  return (
    <>
      <BrokenWalls s={s} walls={all.filter((w) => !walls.includes(w))} />
      {walls.length > 0 && <SelectedWallsInfo key={walls.map((w) => w.id).join()} s={s} walls={walls} />}
    </>
  );
}

function SlabsPanel({ s }: { s: Session }) {
  const slabs = s.selection.slabs.map((id) => findSlab(s.model, id)).filter((x): x is Slab => !!x);
  if (!slabs.length) return null;
  return <SelectedSlabsInfo key={slabs.map((x) => x.id).join()} s={s} slabs={slabs} />;
}

function StairsPanel({ s }: { s: Session }) {
  const stairs = s.selection.stairs.flatMap((id) => s.model.stairs[id] ?? []);
  if (!stairs.length) return null;
  return <SelectedStairInfo key={stairs.map((x) => x.id).join()} s={s} stairs={stairs} />;
}

function CabinetsPanel({ s }: { s: Session }) {
  const a = selectedAssembly(s);
  if (a) return <AssemblyInfo key={a.id} s={s} a={a} />;
  const cabinets = s.selection.of('cabinetIds').flatMap((id) => s.model.cabinets[id] ?? []);
  if (!cabinets.length) return null;
  return <SelectedCabinetInfo key={cabinets.map((x) => x.id).join()} s={s} cabinets={cabinets} />;
}

function ItemsPanel({ s }: { s: Session }) {
  const items = s.selection.of('itemIds').flatMap((id) => s.model.items[id] ?? []);
  if (!items.length) return null;
  return <SelectedItemsInfo key={items.map((x) => x.id).join()} s={s} items={items} />;
}

function SymbolsPanel({ s }: { s: Session }) {
  const symbols = s.selection.of('symbolIds').flatMap((id) => s.model.symbols[id] ?? []);
  if (!symbols.length) return null;
  return <SelectedSymbolsInfo key={symbols.map((x) => x.id).join()} s={s} symbols={symbols} />;
}

function ElectroPanel({ s }: { s: Session }) {
  const els = s.selection.of('electroIds').flatMap((id) => s.model.electroElements[id] ?? []);
  if (!els.length) return null;
  return <SelectedElectroInfo key={els.map((x) => x.id).join()} s={s} elements={els} />;
}

function WorktopsPanel({ s }: { s: Session }) {
  if (selectedAssembly(s)) return null;
  const worktops = s.selection.of('worktopIds').flatMap((id) => s.model.worktops[id] ?? []);
  if (!worktops.length) return null;
  return <SelectedWorktopsInfo key={worktops.map((x) => x.id).join()} s={s} worktops={worktops} />;
}

function FootingsPanel({ s }: { s: Session }) {
  const footings = s.selection.of('footingIds').flatMap((id) => s.model.footings[id] ?? []);
  if (!footings.length) return null;
  return <SelectedFootingsInfo key={footings.map((x) => x.id).join()} s={s} footings={footings} />;
}

function RailingsPanel({ s }: { s: Session }) {
  const railings = s.selection.railings.flatMap((id) => s.model.railings[id] ?? []);
  if (!railings.length) return null;
  return <SelectedRailingInfo key={railings.map((x) => x.id).join()} s={s} railings={railings} />;
}

/** Střechy; před nimi vikýř, kterému patří vybraný díl (stěna, střecha nebo otvor). */
function RoofsPanel({ s }: { s: Session }) {
  return (
    <>
      <SelectedDormerInfo s={s} />
      <ComposeDormer s={s} />
      <SelectedRoofsInfo s={s} />
    </>
  );
}

/** Výškové kóty (okna řezu i půdorysu) a popisy skladby v řezu – sdílejí klíče výběru. */
function LevelsPanel({ s }: { s: Session }) {
  return (
    <>
      <SelectedLevelDimsInfo s={s} />
      <SelectedCompositionTagsInfo s={s} />
    </>
  );
}

function DimsPanel({ s }: { s: Session }) {
  const dims = s.selection.dims.length;
  if (!dims) return null;
  return (
    <section>
      <h2 data-testid="sel-dims">Vybrané kóty ({dims})</h2>
      <SelectedDimItems s={s} />
      <button onClick={() => s.run('selection.delete', { dimensionIds: s.selection.dims })}>
        Smazat <kbd>Del</kbd>
      </button>
      <button
        data-testid="sel-dims-settings"
        title={slovo(
          'Barva, typ čáry, pera, značka a písmo kót stylu pohledu',
          'Barva, typ čáry, pera, značka a písmo kót v sadě pohledu',
        )}
        onClick={() => openDimensionSettings(s)}
      >
        Kótovací styl…
      </button>
    </section>
  );
}

/** Okno / Dveře / Nika / Otvor podle výplně (jádro opening/name.ts). */
const openingTitle = (s: Session) =>
  openingsTitle(
    s.model,
    s.selection.openings.map((id) => s.model.openings[id]).filter((o) => !!o),
  );

/** Nadpis vybraných otvorů v desce / střešních oken. */
function slabOpeningTitle(s: Session): string {
  const ops = s.selection.slabOpenings.map((id) => s.model.slabOpenings[id]);
  const roof = ops.length > 0 && ops.every((o) => !!o?.roofPlace);
  const many = ops.length > 1;
  return roof ? (many ? 'Střešní okna' : 'Střešní okno') : many ? 'Otvory v desce' : 'Otvor v desce';
}

function levelTitle(s: Session): string {
  const ids = s.selection.levelDims;
  const many = ids.length > 1;
  if (ids.every((id) => s.model.compositionTags[id])) return many ? 'Popisy skladby' : 'Popis skladby';
  if (ids.every((id) => s.model.sectionDims[id])) return many ? 'Kóty' : 'Kóta';
  return many ? 'Výškové kóty' : 'Výšková kóta';
}

const FOOTING_TITLES = {
  strip: ['Základový pas', 'Základové pasy'],
  pad: ['Základová patka', 'Základové patky'],
} as const;

function footingTitle(s: Session): string {
  const ids = s.selection.of('footingIds');
  const shapes = ids.map((id) => s.model.footingTypes[s.model.footings[id]?.typeId ?? '']?.shape ?? 'strip');
  const one = shapes.every((x) => x === shapes[0]) && shapes[0];
  return one ? FOOTING_TITLES[one][ids.length > 1 ? 1 : 0] : 'Základy';
}

const LEVELS: InfoRow = { Panel: LevelsPanel, title: levelTitle };

/** Řádek pro každý klíč výběru; pořadí řádků = pořadí panelů v info boxu. */
export const INFO_ROWS: Readonly<Record<PickKey, InfoRow>> = {
  wallIds: { Panel: WallsPanel, title: ['Stěna', 'Stěny'], sub: (n) => `Označené: ${n}` },
  openingIds: { Panel: OpeningPanel, title: openingTitle },
  slabOpeningIds: { Panel: SelectedSlabOpenings, title: slabOpeningTitle },
  roomIds: { Panel: SelectedRoomsInfo, title: ['Místnost', 'Místnosti'] },
  sectionIds: { Panel: SelectedSectionsInfo, title: ['Řez', 'Řezy'] },
  levelDimIds: LEVELS,
  planLevelDimIds: LEVELS,
  roofIds: { Panel: RoofsPanel, title: ['Střecha', 'Střechy'] },
  beamIds: { Panel: SelectedBeamsInfo, title: ['Trám', 'Trámy'] },
  stairIds: { Panel: StairsPanel, title: ['Schodiště', 'Schodiště'] },
  railingIds: { Panel: RailingsPanel, title: ['Zábradlí', 'Zábradlí'] },
  cabinetIds: { Panel: CabinetsPanel, title: ['Skříň', 'Skříně'] },
  itemIds: { Panel: ItemsPanel, title: ['Předmět', 'Předměty'] },
  worktopIds: { Panel: WorktopsPanel, title: ['Pracovní deska', 'Pracovní desky'] },
  draftIds: { Panel: DraftSelection, title: ['2D kresba', '2D kresba'] },
  slabIds: { Panel: SlabsPanel, title: ['Deska', 'Desky'] },
  ceilingIds: { Panel: CeilingsPanel, title: ['Podhled', 'Podhledy'] },
  beamBoxIds: { Panel: SelectedBeamBoxesInfo, title: ['Kaslík na trám', 'Kaslíky na trám'] },
  footingIds: {
    Panel: FootingsPanel,
    title: footingTitle,
    sub: (n) => `Označené: ${n}`,
  },
  dimensionIds: { Panel: DimsPanel, title: ['Kóta', 'Kóty'] },
  electroIds: { Panel: ElectroPanel, title: ['Elektro prvek', 'Elektro prvky'] },
  drainIds: { Panel: SelectedDrainsInfo, title: ['Vpusť', 'Vpusti'] },
  symbolIds: { Panel: SymbolsPanel, title: ['Značka', 'Značky'] },
};

/** Panely nad výběrem v pořadí tabulky (panel sdílený více klíči jen jednou). */
export const SELECTION_PANELS: readonly Panel[] = [
  ...new Set(Object.values(INFO_ROWS).flatMap((r) => r.Panel ?? [])),
];

/** Nadpis info boxu nad výběrem: jeden druh = jeho název, více druhů = „Výběr“; null = nic vybraného. */
export function selectionHeading(s: Session): { title: string; sub: string } | null {
  const keys = Object.keys(s.selection.byKind()) as PickKey[];
  const n = s.selection.ids().length;
  if (!n) return null;
  const a = selectedAssembly(s);
  if (a) return { title: 'Nábytková sestava', sub: `${a.mark} ${a.name}` };
  const rows = [...new Set(keys.map((k) => INFO_ROWS[k]))];
  const row = rows[0];
  if (rows.length !== 1 || !row) return { title: 'Výběr', sub: `vybráno: ${n}` };
  const title = typeof row.title === 'function' ? row.title(s) : row.title[n > 1 ? 1 : 0];
  const own = lookText(s, s.selection.ids()) ? ' · vlastní vzhled' : '';
  return { title, sub: `${row.sub?.(n) ?? `vybráno: ${n}`}${own}` };
}
