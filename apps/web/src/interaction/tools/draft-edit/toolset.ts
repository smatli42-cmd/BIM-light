// Sada úprav 2D kresby (ED1, návrh Editor 2D -2, 4.2 a 4.6): jeden seznam pro každou plochu s 2D kresbou
// (půdorys, řez, výkres, razítko; později Editor 2D). Lišty ploch ho jen vykreslí (EditBar), hlídač
// tools/kresleni-plochy.test.mjs kontroluje, že ho každá plocha nabízí a připojuje motor úprav.
import type { IconName } from '../../../ui/icons/paths.ts';
import type { ToolId } from '../../types.ts';
import { flag } from '../../../flags.ts';
import { ED34_TOOLS } from './toolset-ed34.ts';

export interface DraftEditDef {
  readonly tool: ToolId;
  readonly icon: IconName;
  readonly label: string;
  /** Příkaz jádra (popis pro propisku, základ 15). */
  readonly command: string;
  /** Zkratky příkazového řádku Editoru 2D (AutoCAD, ED2); první je hlavní. */
  readonly alias: readonly string[];
  /** Skupina palety (ED2b okno Editoru 2D: Kreslit, Šrafy, Upravit, Kóta); chybí = Upravit. */
  readonly group?: 'draw' | 'hatch' | 'edit' | 'dim';
}

const ED1_TOOLS: readonly DraftEditDef[] = [
  { tool: 'draftOffset', icon: 'cad-offset', label: 'Odsadit', command: 'draft.offset', alias: ['O'] },
  { tool: 'draftFillet', icon: 'cad-fillet', label: 'Zaoblit', command: 'draft.fillet', alias: ['F'] },
  { tool: 'draftChamfer', icon: 'cad-chamfer', label: 'Zkosit', command: 'draft.chamfer', alias: ['CHA'] },
  { tool: 'draftBreak', icon: 'cad-break', label: 'Rozdělit', command: 'draft.break', alias: ['BR'] },
  { tool: 'draftJoin', icon: 'cad-join', label: 'Spojit', command: 'draft.join', alias: ['J'] },
  { tool: 'draftExplode', icon: 'cad-explode', label: 'Rozložit', command: 'draft.explode', alias: ['X'] },
  {
    tool: 'draftRotate',
    icon: 'cad-rotate',
    label: 'Otočit (i referencí)',
    command: 'selection.transform',
    alias: ['RO'],
  },
  {
    tool: 'draftScale',
    icon: 'cad-scale',
    label: 'Měřítko (i referencí)',
    command: 'selection.transform',
    alias: ['SC'],
  },
  {
    tool: 'draftStretch',
    icon: 'cad-stretch',
    label: 'Protáhnout',
    command: 'selection.stretch',
    alias: ['S'],
  },
  {
    tool: 'draftPolar',
    icon: 'cad-array-polar',
    label: 'Polární pole',
    command: 'selection.copyArray',
    alias: ['AR', 'ARRAYPOLAR'],
  },
  {
    tool: 'draftGrid',
    icon: 'cad-array-grid',
    label: 'Mřížka',
    command: 'selection.copyArray',
    alias: ['ARRAYRECT'],
  },
  {
    tool: 'draftMatch',
    icon: 'cad-match',
    label: 'Kopírovat vlastnosti',
    command: 'draft.matchProps',
    alias: ['MA'],
  },
  {
    tool: 'draftMeasure',
    icon: 'cad-measure',
    label: 'Měřit (jen změří, nic nekreslí – kótu dělá Kóta)',
    command: 'draft.measure',
    alias: ['MEA', 'DI'],
  },
];

/**
 * Sada nabízená plochami: úpravy ED1 a s přepínačem ed34 kreslení a kóty ED3 / ED4 (toolset-ed34.ts) – každá
 * plocha a paleta okna Editoru 2D je dostane jen tímto seznamem (hlídač tools/kresleni-plochy.test.mjs).
 */
export const DRAFT_EDIT_TOOLS: readonly DraftEditDef[] = flag('ed34')
  ? [...ED34_TOOLS, ...ED1_TOOLS]
  : ED1_TOOLS;

/** Všechny nástroje motoru úprav (i vypnuté přepínačem – registrace nástrojů a testy). */
export const ALL_DRAFT_EDIT_TOOLS: readonly DraftEditDef[] = [...ED34_TOOLS, ...ED1_TOOLS];

export const DRAFT_EDIT_IDS: ReadonlySet<ToolId> = new Set(ALL_DRAFT_EDIT_TOOLS.map((d) => d.tool));
export const isDraftEditTool = (id: ToolId): boolean => DRAFT_EDIT_IDS.has(id);
