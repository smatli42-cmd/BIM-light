// Jedna tabulka klávesových zkratek (návrh nápovědy, etapa N1): z ní se berou zkratky nástrojů
// (TOOL_KEYS v interaction/keyboard.ts), klávesa v bublině ikony i přehled „Všechny klávesy“ v nápovědě.
// Zápis kláves stejný jako `shortcut` v registru příkazů: „Ctrl+Shift+G“, „Space“, „Delete“.
// Test `key-table.test.ts` hlídá kolize a shodu s registrem.
import type { ToolId } from '../interaction/types.ts';

/** Kde klávesa platí. „Celá aplikace“ koliduje se vším; ostatní kontexty jen samy se sebou. */
export type KeyContext =
  | 'Celá aplikace'
  | 'Výkres'
  | 'Výběr'
  | 'Kreslení stěny'
  | 'Kreslení schodiště'
  | 'Kreslení 2D'
  | 'Trám'
  | 'Okno a dveře'
  | 'Dělení podlahy'
  | 'Vkládání nábytku'
  | 'Výkres obkladu'
  | 'Seznam v Obsahu'
  | 'Seznam vrstev'
  | 'Zadávání čísel'
  | 'Editor razítka'
  | 'Editor 2D';

export interface KeyEntry {
  readonly keys: string;
  readonly context: KeyContext;
  /** Co klávesa udělá (krátce, česky). */
  readonly action: string;
  /** Zapne nástroj (jednopísmenná zkratka nebo Shift+písmeno ve výkresu). */
  readonly tool?: ToolId;
  /** Příkaz registru, ke kterému klávesa patří (registr pak musí mít stejnou zkratku, je-li ji uvedenou). */
  readonly command?: string;
}

const V = 'Výkres' as const;
const tool = (keys: string, t: ToolId, action: string, command?: string): KeyEntry => ({
  keys,
  context: V,
  action,
  tool: t,
  ...(command ? { command } : {}),
});

/** Zkratky nástrojů (pravidla interakce, katalog kreslení 2.3). */
const TOOLS: readonly KeyEntry[] = [
  tool('W', 'wall', 'Stěna', 'wall.create'),
  tool('B', 'rect', 'Stěna – obdélník', 'wall.rectangle'),
  tool('A', 'arc', 'Stěna – oblouk'),
  tool('V', 'pickline', 'Stěna z čáry'),
  tool('O', 'opening', 'Otvor', 'opening.create'),
  tool('Shift+O', 'window', 'Okno'),
  tool('Shift+D', 'door', 'Dveře'),
  tool('S', 'slab', 'Deska', 'slab.create'),
  tool('H', 'roof', 'Střecha', 'roof.create'),
  tool('J', 'beam', 'Trám', 'beam.create'),
  tool('Shift+S', 'stair', 'Schodiště', 'stair.create'),
  tool('Shift+R', 'railing', 'Zábradlí', 'railing.create'),
  tool('N', 'room', 'Místnost', 'room.create'),
  tool('D', 'dimension', 'Kóta', 'dimension.create'),
  tool('U', 'angle', 'Úhlová kóta'),
  tool('M', 'move', 'Přesunout', 'selection.move'),
  tool('K', 'copy', 'Kopírovat', 'selection.copy'),
  tool('R', 'rotate', 'Otočit', 'wall.rotate'),
  tool('F', 'mirror', 'Zrcadlit'),
  tool('P', 'array', 'Pole'),
  tool('L', 'align', 'Zarovnat', 'wall.align'),
  tool('T', 'trim', 'Do rohu', 'wall.trimToCorner'),
  tool('Shift+E', 'extend', 'Prodloužit', 'element.extend'),
  tool('Shift+T', 'trimElement', 'Oříznout', 'element.trim'),
  tool('E', 'join', 'Spojit prvky'),
  tool('X', 'split', 'Rozdělit', 'wall.split'),
  // 2D kresba (základ 22): Shift + písmeno (AutoCAD L, PL, A, REC, H; K = kružnice).
  tool('Shift+L', 'draftLine', 'Čára (2D kresba)', 'draft.create'),
  tool('Shift+P', 'draftPolyline', 'Řetězová čára (2D kresba)'),
  tool('Shift+A', 'draftArc', 'Oblouk (2D kresba)'),
  tool('Shift+K', 'draftCircle', 'Kružnice (2D kresba)'),
  tool('Shift+B', 'draftRect', 'Obdélník (2D kresba)'),
  tool('Shift+H', 'draftHatch', 'Šrafa (2D kresba)'),
];

/** Nástroje okna výkresu obkladu (návrh ovládání výkresu obkladu VO1); panel nástrojů bere klávesy odsud. */
/** Zámek nástroje okna výkresu obkladu (VO1): po akci nástroj zůstane, jinak zpět Výběr. */
export const ELEVATION_LOCK_KEY = {
  keys: 'L',
  action: 'Zamknout nástroj (po akci zůstane, jinak zpět Výběr)',
} as const;

export const ELEVATION_TOOL_KEYS = {
  select: { keys: 'V', action: 'Výběr' },
  'divide-v': { keys: 'X', action: 'Dělit svisle' },
  'divide-h': { keys: 'Shift+X', action: 'Dělit vodorovně' },
  'divide-free': { keys: 'Alt+X', action: 'Dělit šikmo' },
  rect: { keys: 'R', action: 'Plocha (obdélník)' },
  origin: { keys: 'O', action: 'Počátek spárořezu' },
  brush: { keys: 'B', action: 'Štětec (typ úpravy)' },
} as const;

const k = (keys: string, context: KeyContext, action: string, command?: string): KeyEntry => ({
  keys,
  context,
  action,
  ...(command ? { command } : {}),
});

/** Seznam vrstev s fokusem (docs/maketa-panel-hladin.md; ui/layers/row-keys.ts). */
const LAYER_LIST_KEYS: readonly KeyEntry[] = [
  k('Arrows', 'Seznam vrstev', '↑ ↓ další řádek, → rozbalit, ← sbalit nebo na rodiče'),
  k('Shift+Arrows', 'Seznam vrstev', 'Rozšířit výběr řádků; 1, 2, 3 a Z pak platí pro všechny'),
  k('Home', 'Seznam vrstev', 'První řádek (End poslední)'),
  k('1', 'Seznam vrstev', 'Normální'),
  k('2', 'Seznam vrstev', 'Šedá'),
  k('3', 'Seznam vrstev', 'Skrytá'),
  k('Space', 'Seznam vrstev', 'Skrýt / zobrazit'),
  k('Z', 'Seznam vrstev', 'Zamknout / odemknout'),
  k('Ctrl+F', 'Seznam vrstev', 'Do pole Hledat vrstvu'),
  k('Escape', 'Seznam vrstev', 'Zrušit výběr řádků, pak hledání, pak vrátit klávesy výkresu'),
];

/** Ostatní klávesy (interaction/keyboard.ts, nástroje, ui/use-*-keys.ts). */
const OTHER: readonly KeyEntry[] = [
  k('Ctrl+S', 'Celá aplikace', 'Uložit projekt'),
  k('Ctrl+Shift+S', 'Celá aplikace', 'Uložit jako…'),
  k('Alt+H', 'Celá aplikace', 'Dočasně skrýt vybrané', 'view.hideTemporary'),
  k('Alt+I', 'Celá aplikace', 'Dočasně izolovat vybrané', 'view.isolateTemporary'),
  k('Alt+R', 'Celá aplikace', 'Zrušit dočasné skrytí', 'view.resetTemporary'),
  { ...k('Escape', V, 'Zrušit rozdělanou akci, pak nástroj Výběr, pak výběr'), tool: 'select' },
  k('Ctrl+Z', V, 'Zpět'),
  k('Ctrl+Y', V, 'Znovu'),
  k('Ctrl+Shift+Z', V, 'Znovu'),
  k('Ctrl+A', V, 'Vybrat vše na podlaží'),
  k('Ctrl+C', V, 'Kopírovat výběr do schránky'),
  k('Ctrl+V', V, 'Vložit ze schránky', 'wall.paste'),
  k('Ctrl+D', V, 'Zkopírovat a hned vložit'),
  k('Ctrl+K', V, 'Změnit velikost', 'wall.scale'),
  k('Ctrl+T', V, 'Nastavení vybraného prvku (krov, trám…)'),
  k('Ctrl+G', V, 'Vytvořit skupinu', 'group.create'),
  k('Ctrl+Shift+G', V, 'Zrušit skupinu', 'group.ungroup'),
  k('Alt+G', V, 'Pozastavit skupiny (vybírat prvky uvnitř)'),
  k('Ctrl++', V, 'Přiblížit výkres'),
  k('Ctrl+-', V, 'Oddálit výkres'),
  k('Delete', V, 'Smazat výběr', 'selection.delete'),
  k('F4', V, 'Zobrazit výběr ve 3D'),
  k('Shift+F2', V, 'Trasování zapnout / vypnout (šedý odkaz jiného podlaží)'),
  k('F3', 'Celá aplikace', 'Úchop objektů (body prvků) zapnout / vypnout (ED2)'),
  k('F7', 'Celá aplikace', 'Zobrazení rastru zapnout / vypnout (ED2)'),
  k('F8', 'Celá aplikace', 'Ortho: jen vodorovně a svisle, Shift ho obrátí (ED2)'),
  k('F9', 'Celá aplikace', 'Krok rastru: kurzor po uzlech rastru (ED2)'),
  k('F10', 'Celá aplikace', 'Polární úhly zapnout / vypnout (ED2)'),
  k('F11', 'Celá aplikace', 'Vodítka (pomocné čáry) zapnout / vypnout (ED2)'),
  k('Enter', 'Editor 2D', 'Spustit zkratku z příkazového řádku (L, PL, O, F, TR…), prázdný = zopakovat'),
  k('Space', 'Editor 2D', 'Jako Enter, když je v příkazovém řádku napsaná zkratka'),
  k('Ctrl+F4', V, 'Zobrazit vše ve 3D (také Shift+F4)'),
  k('Home', V, 'Přiblížit na celý výkres'),
  k('Z', V, 'Přiblížit na výběr'),
  k('C', V, 'Další možnost přichycení'),
  k('Shift+Z', V, 'Značka 2D; znovu = okno Knihovna › Značky 2D (?flags=znacky-menu)'),
  k('Arrows', V, 'Posunout výběr o 10 mm (Shift 100 mm, Ctrl 1 m)'),
  k('Arrows', 'Editor razítka', 'Posunout vybranou kresbu o 0,5 mm (Shift o hodnotu Posun o v info boxu)'),
  k(
    'Shift+Z',
    'Editor razítka',
    'Zamknout / odemknout vybranou kresbu (i na výkrese; zamčenou kóta ani tah neposune)',
  ),
  k('Backspace', 'Výběr', 'Smazat výběr'),
  k('Tab', 'Výběr', 'Další prvek pod kurzorem (karta ho ukáže)'),
  k('Shift+Tab', 'Výběr', 'Předchozí prvek pod kurzorem'),
  k('Space', 'Výběr', 'Otočit vybraný nábytek o 90°; u vybraných oken a dveří levé ↔ pravé', 'item.rotate90'),
  k('Space', 'Kreslení stěny', 'Převrátit stranu stěny', 'wall.flipSide'),
  k('Space', 'Vkládání nábytku', 'Otočit vkládaný předmět / volnou skříň o 90°'),
  k('M', 'Kreslení stěny', 'Druh úseku řetězu (úsečka / oblouk)'),
  k('Enter', 'Kreslení stěny', 'Dokončit řetěz'),
  k('Backspace', 'Kreslení stěny', 'Ubrat poslední bod'),
  k('Space', 'Kreslení schodiště', 'Poloha čáry: levý okraj / osa / pravý okraj'),
  k('Enter', 'Kreslení schodiště', 'Vytvořit schodiště z nakreslených ramen'),
  k('Backspace', 'Kreslení schodiště', 'Ubrat poslední rameno'),
  k('Space', 'Trám', 'Svislé zarovnání trámu'),
  k('Tab', 'Trám', 'Další prvek pod kurzorem'),
  k('Shift+Tab', 'Trám', 'Předchozí prvek pod kurzorem'),
  k('Space', 'Okno a dveře', 'Zrcadlit stranu otevírání'),
  k('Space', 'Dělení podlahy', 'Dělit podlahu: směr čáry svisle / vodorovně / šikmo'),
  k(
    'Delete',
    'Dělení podlahy',
    'Smazat vybranou čáru podlahy / zrušit dělení vybraných dílů (místnost zůstane)',
  ),
  k('M', 'Kreslení 2D', 'Druh úseku řetězové čáry a šrafy (úsečka / oblouk)'),
  k('Enter', 'Kreslení 2D', 'Dokončit řetězovou čáru / uzavřít šrafu'),
  k('Backspace', 'Kreslení 2D', 'Ubrat poslední bod'),
  ...Object.values(ELEVATION_TOOL_KEYS).map((t) => k(t.keys, 'Výkres obkladu', `Nástroj ${t.action}`)),
  k(ELEVATION_LOCK_KEY.keys, 'Výkres obkladu', ELEVATION_LOCK_KEY.action),
  k('Space', 'Výkres obkladu', 'Dělit: směr čáry svisle / vodorovně / šikmo (zvýrazní se ikona směru)'),
  k(
    'Delete',
    'Výkres obkladu',
    'Odebrat vybraný pohled z výkresu (VO4) / smazat vybranou dělicí čáru / zrušit dělení vybraných dílů',
  ),
  k('Arrows', 'Výkres obkladu', 'Posunout vybranou dělicí čáru o 10 mm (Shift 100, Ctrl 1000)'),
  k('Home', 'Výkres obkladu', 'Přiblížit na celý výkres'),
  k('Z', 'Výkres obkladu', 'Přiblížit na celý výkres'),
  k('Escape', 'Výkres obkladu', 'Zpět na Výběr (konec nástroje, štětce a menu)'),
  k('F2', 'Seznam v Obsahu', 'Přejmenovat pohled nebo výkres na řádku'),
  k('Delete', 'Seznam v Obsahu', 'Smazat uložený pohled na řádku'),
  ...LAYER_LIST_KEYS,
  k('Tab', 'Zadávání čísel', 'Další pole trackeru (ΔX, ΔY, délka, úhel)'),
  k('Enter', 'Zadávání čísel', 'Potvrdit zadané číslo'),
];

export const KEY_TABLE: readonly KeyEntry[] = [...TOOLS, ...OTHER];

/** Zkratky nástrojů podle písmena (malým), bez Shiftu a se Shiftem – odvozené z tabulky. */
function toolKeys(shift: boolean): Record<string, ToolId> {
  const out: Record<string, ToolId> = {};
  const re = shift ? /^Shift\+([A-Z])$/ : /^([A-Z])$/;
  for (const e of KEY_TABLE) {
    const m = e.tool && re.exec(e.keys);
    if (m?.[1] && e.tool) out[m[1].toLowerCase()] = e.tool;
  }
  return out;
}

export const TOOL_KEYS: Readonly<Record<string, ToolId>> = toolKeys(false);
export const SHIFT_TOOL_KEYS: Readonly<Record<string, ToolId>> = toolKeys(true);

/** Klávesa nástroje pro bublinu ikony (undefined = nástroj zkratku nemá). */
export const toolShortcut = (t: ToolId): string | undefined => KEY_TABLE.find((e) => e.tool === t)?.keys;

const NAMES: Readonly<Record<string, string>> = {
  Space: 'Mezerník',
  Delete: 'Del',
  Escape: 'Esc',
  Arrows: 'Šipky',
};

/** Klávesa k zobrazení (česky): „Space“ → „Mezerník“. */
export const keyLabel = (keys: string): string =>
  keys
    .split('+')
    .map((p) => NAMES[p] ?? p)
    .join('+');
