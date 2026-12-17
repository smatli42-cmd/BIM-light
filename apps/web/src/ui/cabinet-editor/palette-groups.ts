// Paleta editoru skříně (schválená maketa okna, R3 B + R7 A): Výběr dílce a skupiny Vnitřek, Čela, Dílce. Tady
// je jen pořadí a krátké názvy; akci a ikonu má každý nástroj v toolbar-tools.ts pod stejným klíčem (testid).
// V nízkém okně se od spodní skupiny sloučí příbuzné nástroje pod jednu ikonu s trojúhelníkem, a když ani to
// nestačí, sbalí se celá skupina do jednoho tlačítka – nikdy se neposouvá.

import { FACE_TOOL_MODES, FACE_TOOL_NAMES } from '@bim-light/core';
import type { PalGroup, PalTool } from '../palette/pal-model.ts';

export { flatTools, paletteLevels, type Level, type PalGroup, type PalTool } from '../palette/pal-model.ts';

/** Na plochu: jeden nástroj, klik otevře jeho režimy (otvor, deska…). */
const FACE_MODES: readonly PalTool[] = FACE_TOOL_MODES.map((m) => ({
  id: `cab-face-${m}`,
  label: FACE_TOOL_NAMES[m],
}));

const fam = (id: string, label: string, family: readonly PalTool[], arm = false): PalTool =>
  arm ? { id, label, family, arm } : { id, label, family };
const t = (id: string, label: string): PalTool => ({ id, label });

export const CAB_PALETTE: readonly PalGroup[] = [
  {
    id: 'vnitrek',
    name: 'Vnitřek',
    tools: [
      t('tb-split-cols', 'Rozdělit svisle'),
      t('tb-split-rows', 'Rozdělit vodorovně'),
      fam('tb-shelves', 'Police', [
        t('tb-shelves', 'Nastavitelné police'),
        t('tb-shelf-fixed', 'Pevná police'),
        t('tb-rail', 'Šatní tyč'),
      ]),
      t('tb-merge', 'Sloučit přihrádky'),
      t('tb-equal', 'Srovnat na stejné'),
    ],
  },
  {
    id: 'cela',
    name: 'Čela',
    tools: [
      fam('tb-doors', 'Dvířka', [
        t('tb-doors', 'Pár dvířek'),
        t('tb-door-left', 'Pant vlevo'),
        t('tb-door-right', 'Pant vpravo'),
        t('tb-front-only', 'Rozdělit jen dvířka'),
      ]),
      t('tb-drawers', 'Zásuvky'),
      fam('tb-filler', 'Výplň', [t('tb-filler', 'Pevná výplň'), t('tb-open', 'Otevřená přihrádka')]),
      fam('tb-handle-bar', 'Úchytka', [
        t('tb-handle-bar', 'Madlo'),
        t('tb-handle-knob', 'Knoflík'),
        t('tb-handle-edge', 'Lišta'),
        t('tb-handle-push', 'Tlačný otvírač'),
        t('tb-handle-none', 'Bez úchytky'),
      ]),
    ],
  },
  {
    id: 'dilce',
    name: 'Dílce',
    tools: [
      { id: 'tb-face-tool', label: 'Otvor nebo deska na ploše', menu: FACE_MODES },
      t('tb-double', 'Zdvojená deska'),
      t('tb-fillers', 'Dolištování'),
      // Kóta se zapne už klikem na ikonu (jediná rodina, která je nástrojem, ne úpravou skříně).
      fam('tb-dim', 'Kóta', [t('tb-dim', 'Kóta'), t('tb-dims-reset', 'Obnovit automatické kóty')], true),
      t('tb-lock', 'Zámek úpravy'),
      t('tb-delete', 'Smazat dílec'),
    ],
  },
];
