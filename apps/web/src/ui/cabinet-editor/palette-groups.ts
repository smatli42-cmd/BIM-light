// Paleta editoru skříně (schválená maketa okna, R3 B + R7 A): Výběr dílce a skupiny Vnitřek, Čela, Dílce. Tady
// je jen pořadí a krátké názvy; akci a ikonu má každý nástroj v toolbar-tools.ts pod stejným klíčem (testid).
// V nízkém okně se od spodní skupiny sloučí příbuzné nástroje pod jednu ikonu s trojúhelníkem, a když ani to
// nestačí, sbalí se celá skupina do jednoho tlačítka – nikdy se neposouvá.

export interface PalTool {
  readonly id: string;
  readonly label: string;
  /** Příbuzné nástroje; první je nástroj ikony. */
  readonly family?: readonly PalTool[];
}

export interface PalGroup {
  readonly id: string;
  readonly name: string;
  readonly tools: readonly PalTool[];
}

const fam = (id: string, label: string, family: readonly PalTool[]): PalTool => ({ id, label, family });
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
      t('tb-face-tool', 'Otvor nebo deska na ploše'),
      t('tb-double', 'Zdvojená deska'),
      t('tb-fillers', 'Dolištování'),
      fam('tb-dim', 'Kóta', [t('tb-dim', 'Kóta'), t('tb-dims-reset', 'Obnovit automatické kóty')]),
      t('tb-lock', 'Zámek úpravy'),
      t('tb-delete', 'Smazat dílec'),
    ],
  },
];

/** Všechny nástroje skupiny bez rodin. */
export const flatTools = (g: PalGroup): readonly PalTool[] => g.tools.flatMap((x) => x.family ?? [x]);

/** 0 = všechny nástroje, 1 = příbuzné pod jednou ikonou, 2 = celá skupina jedním tlačítkem. */
export type Level = 0 | 1 | 2;

/** Výšky makety v rem: tlačítko Výběr s okrajem, nadpis skupiny, řada nástrojů. */
const TOP = 3.75;
const HEAD = 1.83;
const ROW = 2.83;

function groupHeight(g: PalGroup, level: Level): number {
  const n = level === 2 ? 1 : (level ? g.tools : flatTools(g)).length;
  return HEAD + Math.ceil(n / 2) * ROW;
}

/** Jak moc se které skupiny sbalí, aby se paleta vešla na výšku `avail` (rem) bez posouvání. */
export function paletteLevels(groups: readonly PalGroup[], avail: number): readonly Level[] {
  const lv: Level[] = groups.map(() => 0);
  const sum = () => TOP + groups.reduce((n, g, i) => n + groupHeight(g, lv[i] ?? 0), 0);
  for (const l of [1, 2] as const)
    for (let i = groups.length - 1; i >= l - 1 && sum() > avail; i--) lv[i] = l;
  return lv;
}
