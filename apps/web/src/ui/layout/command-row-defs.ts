// Řádek příkazů s popisky (revize rozhraní R4, schválená varianta B): stejné nástroje jako původní lišta
// úprav (EDITS), jen sloučené do příbuzných skupin. Tlačítko s ▾ otevře nabídku celé skupiny; první položka
// je nástroj tlačítka. Popis a zkratka dál z registru a tabulky kláves (describeTool, základ 15).
import { flag } from '../../flags.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { WholeHouseMode } from '../../session/whole-house.ts';
import type { IconName } from '../icons/paths.ts';

export interface RowItem {
  readonly tool: ToolId;
  readonly icon: IconName;
  readonly label: string;
}

export interface RowButton extends RowItem {
  /** Nabídka ▾ (první položka = nástroj tlačítka). */
  readonly menu?: readonly RowItem[];
  readonly menuHead?: string;
  /**
   * Položka *Celý dům…* – jde i bez výběru a otevře okno s čísly (návrhy 30. 12., B2). Tlačítko bez vlastní
   * nabídky spouští nástroj rovnou a položku má na šipce ▾ vedle.
   */
  readonly whole?: WholeHouseMode;
}

export interface RowGroup {
  readonly id: string;
  /** Úpravy vybraného: bez výběru zašedlé (nástroj bere výběr při spuštění). */
  readonly needsSelection?: boolean;
  readonly buttons: readonly RowButton[];
}

export const ROW_GROUPS: readonly RowGroup[] = [
  {
    id: 'transform',
    needsSelection: true,
    buttons: [
      {
        tool: 'move',
        icon: 'move',
        label: 'Přesunout',
        whole: 'move',
      },
      { tool: 'copy', icon: 'copy', label: 'Kopírovat' },
      {
        tool: 'rotate',
        icon: 'rotate',
        label: 'Otočit',
        menu: [
          { tool: 'rotate', icon: 'rotate', label: 'Otočit' },
          { tool: 'draftRotate', icon: 'cad-rotate', label: 'Otočit podle úsečky' },
        ],
        whole: 'turn',
      },
      { tool: 'mirror', icon: 'mirror', label: 'Zrcadlit' },
      {
        tool: 'array',
        icon: 'array',
        label: 'Pole',
        menu: [
          { tool: 'array', icon: 'array', label: 'V řadě' },
          { tool: 'draftPolar', icon: 'cad-array-polar', label: 'Do kruhu' },
          { tool: 'draftGrid', icon: 'cad-array-grid', label: 'Do mřížky' },
          // Rozmístit vybrané rovnoměrně (RK7) – v nabídce Pole, ať řádek nezabere místo jiným tlačítkům.
          { tool: 'distribute', icon: 'distribute', label: 'Rozmístit rovnoměrně' },
        ],
      },
      {
        tool: 'scale',
        icon: 'scale',
        label: 'Velikost',
        menu: [
          { tool: 'scale', icon: 'scale', label: 'Změnit velikost' },
          { tool: 'draftScale', icon: 'cad-scale', label: 'Podle úsečky' },
          { tool: 'draftStretch', icon: 'cad-stretch', label: 'Protáhnout' },
        ],
      },
    ],
  },
  {
    id: 'model',
    buttons: [
      { tool: 'align', icon: 'align', label: 'Zarovnat' },
      { tool: 'trim', icon: 'trim', label: 'Do rohu' },
      {
        tool: 'extend',
        icon: 'extend',
        label: 'Prodloužit',
        menu: [
          { tool: 'extend', icon: 'extend', label: 'Prodloužit' },
          { tool: 'trimElement', icon: 'trim-element', label: 'Oříznout' },
        ],
      },
      { tool: 'join', icon: 'beam-join', label: 'Spojit' },
      {
        tool: 'split',
        icon: 'split',
        label: 'Rozdělit',
        menu: [
          { tool: 'split', icon: 'split', label: 'Rozdělit stěnu' },
          { tool: 'demolish', icon: 'demolish', label: 'Bourat část' },
        ],
      },
    ],
  },
  {
    id: 'draft',
    buttons: [
      {
        tool: 'draftOffset',
        icon: 'cad-offset',
        label: 'Upravit 2D',
        menuHead: 'Úpravy čar a šraf',
        menu: [
          { tool: 'draftOffset', icon: 'cad-offset', label: 'Odsadit' },
          { tool: 'draftFillet', icon: 'cad-fillet', label: 'Zaoblit' },
          { tool: 'draftChamfer', icon: 'cad-chamfer', label: 'Zkosit' },
          { tool: 'draftBreak', icon: 'cad-break', label: 'Přerušit čáru' },
          { tool: 'draftJoin', icon: 'cad-join', label: 'Spojit čáry' },
          { tool: 'draftExplode', icon: 'cad-explode', label: 'Rozložit' },
        ],
      },
    ],
  },
  {
    id: 'info',
    buttons: [
      { tool: 'draftMatch', icon: 'cad-match', label: 'Vlastnosti' },
      { tool: 'draftMeasure', icon: 'cad-measure', label: 'Měřit' },
      ...(flag('skryt-caru') ? [{ tool: 'hideLine', icon: 'hide-line', label: 'Skrýt čáru' } as const] : []),
    ],
  },
];
