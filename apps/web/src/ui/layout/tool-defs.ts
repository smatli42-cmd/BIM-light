// Nástroje palety (C) a úpravy lišty příkazů (B): ikona, popisek a zkratka. Bublina má větu z tool-hints.ts,
// jinak popis z registru příkazů jádra (základ 15), odkud je i zkratka; klávesa je z tabulky kláves
// (keys/key-table.ts). Nástroje bez vlastního příkazu mají popisek tady.
import { flag } from '../../flags.ts';
import type { ToolId } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import type { IconName } from '../icons/paths.ts';
import { keyLabel, toolShortcut } from '../../keys/key-table.ts';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import { TOOL_HINTS } from './tool-hints.ts';
import { DRAFT_GROUPS } from '../draft-edit/DraftEditButtons.tsx';

/**
 * Jedno Přesunout / Kopírovat / Zrcadlit pro celý výběr (ED 46; AutoCAD, Revit): tlačítka
 * lišty půdorysu volají selection.move / copy / transform se vším vybraným (stěny, prvky i 2D kresba), proto
 * se ze sady úprav 2D kresby v půdorysu tyto tři vynechají. V řezu, na výkrese a v Editoru 2D zůstávají.
 */
const PLAN_DUPLICATES: ReadonlySet<ToolId> = new Set([
  'draftMove',
  'draftCopy',
  'draftMirror',
  'draftTrim',
  'draftExtend',
]);

export interface ToolDef {
  readonly tool: ToolId;
  readonly icon: IconName;
  readonly command?: string;
  readonly label?: string;
  /** Další nástroje, při kterých je tlačítko zvýrazněné (metody Stěny). */
  readonly also?: readonly ToolId[];
  /** Skupina nástrojů ED3 / ED4 jedním tlačítkem s nabídkou (PaletteFlyout): draw / hatch / dim. */
  readonly flyout?: string;
}

/** Kreslení, šrafa klikem a kóty 2D (ED3, ED4) v paletě po skupinách jedním tlačítkem (paleta se nerozroste). */
const flyouts: ToolDef[] = DRAFT_GROUPS.flatMap((g) => {
  const tools = DRAFT_EDIT_TOOLS.filter((d) => d.group === g.id);
  const first = tools[0];
  if (!first) return [];
  return [
    { tool: first.tool, icon: first.icon, label: g.label, flyout: g.id, also: tools.map((d) => d.tool) },
  ];
});

/** Paleta nástrojů vlevo: výběr, modelování, anotace (koncepce rozhraní, část 2 C). */
export const PALETTE: readonly (readonly ToolDef[])[] = [
  [{ tool: 'select', icon: 'select', label: 'Výběr' }],
  [
    {
      tool: 'wall',
      icon: 'wall',
      label: 'Stěna',
      also: ['rect', 'arc', 'pickline', 'wallOutline', 'wallWand'],
    },
    { tool: 'window', icon: 'window', label: 'Okno' },
    { tool: 'door', icon: 'door', label: 'Dveře' },
    { tool: 'opening', icon: 'opening', label: 'Otvor' },
    { tool: 'slab', icon: 'slab', command: 'slab.create' },
    // Základy Z1: pas pod stěnou.
    // Podhled P1 (schváleno uživatelem 2026-12-27).
    { tool: 'ceiling', icon: 'ceiling', command: 'ceiling.create' },
    // Kaslík na trám (schváleno uživatelem 2026-12-31).
    { tool: 'beamBox', icon: 'ceiling', command: 'beamBox.create' },
    { tool: 'footing', icon: 'footing', label: 'Základy – pas', command: 'footing.create' },
    { tool: 'footingPad', icon: 'footing-pad', label: 'Základy – patka', command: 'footing.create' },
    {
      ...{ tool: 'footingOpening', icon: 'footing-opening' },
      ...{ label: 'Prostup základem', command: 'footing.addOpening' },
    },
    { tool: 'roof', icon: 'roof', command: 'roof.create' },
    { tool: 'dormer', icon: 'dormer', command: 'dormer.create' },
    // Střešní okna (schváleno uživatelem 2026-12-12).
    { tool: 'roofWindow', icon: 'roof-window', command: 'roofWindow.place' },
    // Plochá střecha P1: vpusť do desky s funkcí Střecha.
    { tool: 'drain', icon: 'drain', command: 'drain.place' },
    // Značky 2D (Z1).
    { tool: 'symbol', icon: 'symbol-2d', command: 'symbol.place' },
    { tool: 'stair', icon: 'stair', command: 'stair.create' },
    { tool: 'railing', icon: 'railing', command: 'railing.create' },
    // Přehled druhů nábytku s obrázky (menu nábytku E4, schváleno uživatelem 2026-12-26).
    { tool: 'newFurniture', icon: 'cabinet', label: 'Nový kus nábytku' },
    // Volný nábytek – předměty (schváleno uživatelem 2026-12-12).
    { tool: 'item', icon: 'item', command: 'item.place' },
    // Zařizovací předmět ke stěně.
    { tool: 'fixture', icon: 'fixture', label: 'Zařizovací předměty' },
    // Elektro E2a: vkládání elektro prvků.
    { tool: 'electro', icon: 'electro', command: 'electro.create' },
    { tool: 'beam', icon: 'beam', command: 'beam.create' },
    { tool: 'room', icon: 'room', command: 'room.create' },
  ],
  [{ tool: 'section', icon: 'section', command: 'section.create' }],
  [
    { tool: 'dimension', icon: 'dimension', label: 'Kóta' },
    { tool: 'angle', icon: 'angle', label: 'Úhel' },
    { tool: 'levelDim', icon: 'level-dim', command: 'levelDim.create' },
    { tool: 'compositionTag', icon: 'comp-tag', command: 'compositionTag.create' },
  ],
  // 2D kresba (základ 22, Archicad Čára, Oblouk / Kružnice, Křivka, Šrafa): Obdélník patří k řetězové čáře.
  [
    { tool: 'draftLine', icon: 'draft-line', label: 'Čára' },
    { tool: 'draftPolyline', icon: 'draft-polyline', label: 'Řetězová čára', also: ['draftRect'] },
    { tool: 'draftArc', icon: 'draft-arc', label: 'Oblouk / kružnice', also: ['draftCircle'] },
    { tool: 'draftHatch', icon: 'hatch', label: 'Šrafa' },
    // Text a popiska v půdorysu i v okně řezu (STAV-interier 2, 3).
    { tool: 'draftText', icon: 'draft-text', label: 'Text' },
    { tool: 'draftLabel', icon: 'draft-label', label: 'Popiska' },
  ],
  // Kreslení, šrafa klikem a kóty 2D (ED3, ED4): tři tlačítka s nabídkou (úpravy jsou jen v liště nahoře).
  flyouts,
];

/** Skrýt čáru jen v tomto výkresu (Linework). */
const HIDE_LINE: ToolDef = { tool: 'hideLine', icon: 'hide-line', label: 'Skrýt čáru' };

/** Úpravy výběru v liště příkazů nahoře (koncepce rozhraní, část 2 B). */
export const EDITS: readonly (readonly ToolDef[])[] = [
  [
    { tool: 'move', icon: 'move', command: 'selection.move', label: 'Přesunout (vše vybrané)' },
    { tool: 'copy', icon: 'copy', command: 'selection.copy', label: 'Kopírovat (vše vybrané)' },
    { tool: 'rotate', icon: 'rotate', command: 'wall.rotate' },
    { tool: 'mirror', icon: 'mirror', command: 'selection.transform', label: 'Zrcadlit (vše vybrané)' },
    { tool: 'array', icon: 'array', label: 'Pole' },
    { tool: 'distribute', icon: 'distribute', command: 'selection.distribute' },
    { tool: 'scale', icon: 'scale', command: 'wall.scale' },
  ],
  [
    { tool: 'align', icon: 'align', command: 'wall.align' },
    { tool: 'trim', icon: 'trim', command: 'wall.trimToCorner' },
    { tool: 'extend', icon: 'extend', command: 'element.extend' },
    { tool: 'trimElement', icon: 'trim-element', command: 'element.trim' },
    { tool: 'join', icon: 'beam-join', label: 'Spojit prvky' },
    { tool: 'split', icon: 'split', command: 'wall.split' },
    { tool: 'demolish', icon: 'demolish', command: 'wall.demolishPart' },
    ...(flag('skryt-caru') ? [HIDE_LINE] : []),
  ],
  // Úpravy 2D kresby (ED1, ED3 Přesunout / Kopírovat / Zrcadlit): stejná sada jako v řezu, na výkrese
  // a v razítku (DraftEditBar); kreslení a kóty ED3 / ED4 jsou v paletě.
  DRAFT_EDIT_TOOLS.filter((d) => (!d.group || d.group === 'edit') && !PLAN_DUPLICATES.has(d.tool)),
];

export function describeTool(s: Session, d: ToolDef) {
  const def = d.command ? s.registry.get(d.command) : undefined;
  return {
    label: d.label ?? def?.label ?? d.tool,
    key: keyLabel(toolShortcut(d.tool) ?? def?.shortcut ?? ''),
    description: TOOL_HINTS[d.tool] ?? def?.description ?? '',
  };
}

/** Název aktivního nástroje (hlavička info boxu). */
export function toolLabel(s: Session): string {
  const sub = DRAFT_EDIT_TOOLS.find((d) => d.tool === s.tool.id);
  if (sub) return sub.label;
  for (const d of [...PALETTE, ...EDITS].flat())
    if (d.tool === s.tool.id || d.also?.includes(s.tool.id)) return describeTool(s, d).label;
  return OTHER_LABELS[s.tool.id] ?? s.tool.id;
}

/** Nástroje mimo palety (spouští je jiné ovládání). */
const OTHER_LABELS: Partial<Record<string, string>> = {
  zoomwin: 'Přiblížit oknem',
  atyp: 'Vložit z Moje atypy',
  paste: 'Vložit ze schránky',
};
