// Druhy nového nábytku v přehledu „Nový kus nábytku“ (schválená maketa docs/navrh-menu-nabytku/data.js DRUHY): název,
// poznámka, obrázek a z čeho kus vznikne. Typy skříní projektu mají vlastní druh `type:<id>`. Jen data.
import {
  cabinetBox,
  kitState,
  cabinetTemplate,
  ROW_KINDS,
  tableTemplate,
  type Cabinet,
  type CabinetRowKind,
  type CabinetType,
  type Model,
} from '@bim-light/core';
import { CABINET_START } from './cabinet-start.ts';

export type NewTab = 'skrine' | 'stoly' | 'sezeni' | 'sestavy';
export const NEW_TABS: readonly (readonly [NewTab, string])[] = [
  ['skrine', 'Skříně'],
  ['stoly', 'Stoly'],
  ['sezeni', 'Sezení, pulty'],
  ['sestavy', 'Sestavy'],
];

/** Stránky přehledu s dalšími obrázky. */
export type NewPage = 'zidle' | 'atypy' | 'predmety';

export type PieceSource =
  | { readonly by: 'empty' }
  | { readonly by: 'row'; readonly key: CabinetRowKind }
  | { readonly by: 'template' | 'table' | 'type'; readonly key: string };

export interface Piece {
  readonly id: string;
  readonly name: string;
  readonly note?: string;
  readonly tab: NewTab;
  /** Obrázek (pics/kinds.ts); chybí = stejný jako id. */
  readonly pic?: string;
  /** Co se vloží, nebo stránka, kterou dlaždice otevře. */
  readonly source: PieceSource | { readonly page: NewPage };
  /** Běžná slova pro hledání. */
  readonly words?: string;
}

const t = (key: string): PieceSource => ({ by: 'template', key });
const table = (key: string): PieceSource => ({ by: 'table', key });
const row = (key: CabinetRowKind): PieceSource => ({ by: 'row', key });
const p = (
  tab: NewTab,
  id: string,
  name: string,
  note: string,
  source: Piece['source'],
  words = '',
): Piece => ({ tab, id, name, ...(note && { note }), source, ...(words && { words }) });

export const PIECES: readonly Piece[] = [
  p('skrine', 'd_prazdny', 'Prázdný korpus', '', { by: 'empty' }, 'skříň na míru nová'),
  p('skrine', 'd_satni', 'Šatní', 'tyč a police', t('wardrobe'), 'skříň šatna'),
  p('skrine', 'd_dvirka', 'S dvířky', '', t('doors'), 'skříň'),
  p('skrine', 'd_vestavna', 'S posuv\u00adnými dveřmi', '', t('sliding'), 'skříň vestavěná posuvné'),
  p('skrine', 'd_komoda', 'Komoda', 'zásuvky', t('chest'), 'skříňka kontejner šuplíky televizní TV nízká'),
  p('skrine', 'd_podkrovi', 'Podkrovní', 'pod šikminu', t('attic'), 'skříň střecha'),
  p('skrine', 'd_regal', 'Regál', 'bez zad', t('open-back'), 'knihovna police'),
  p('skrine', 'd_kuchS', 'Kuchyňská spodní', '', t('kitchen-base'), 'skříňka linka ostrůvek'),
  p('skrine', 'd_drez', 'Pod dřez', '', t('kitchen-sink'), 'kuchyňská skříňka'),
  p('skrine', 'd_kuchH', 'Kuchyňská horní', '', t('kitchen-upper'), 'skříňka linka'),
  p('stoly', 'd_stul', 'Pracovní', 'rám z jeklu', table('table-office'), 'stůl kancelářský'),
  p('stoly', 'd_stulJ', 'Jídelní', 'čtyři nohy', table('table-dining'), 'stůl'),
  p('stoly', 'd_stulK', 'Kulatý', 'centrální noha', table('table-round'), 'stůl kruh'),
  p(
    'stoly',
    'd_kontejner',
    'Kontejner',
    'pod stůl, na kolečkách',
    t('pedestal'),
    'zásuvky šuplíky skříňka nožky',
  ),
  p('stoly', 'd_stolek', 'Konferen\u00adční', '', table('table-coffee'), 'stůl stolek'),
  p('sezeni', 'd_lavice', 'Lavice', 'sedák a opěrák', t('bench'), 'sezení čalounění'),
  p('sezeni', 'd_zidle', 'Židle', 'a křesla', { page: 'zidle' }, 'sezení pohovka křeslo'),
  p('sezeni', 'd_pult', 'Recepční pult', 'se zvýšenou deskou', t('counter'), 'výdejní bar přesah'),
  p('sezeni', 'd_deska', 'Volná deska', 'na podpěrách', t('top-supports'), 'stůl pult'),
  p('sezeni', 'd_policeK', 'Police na konzolích', '', t('shelf-wall'), 'polička'),
  p('sezeni', 'd_policeP', 'Police plovoucí', 'skryté trny', t('shelf-floating'), 'polička'),
  p('sezeni', 'd_satniD', 'Šatní deska', 'na stěnu', t('wall-panel'), 'věšák háčky zrcadlo předsíň'),
  p('sestavy', 'd_atyp', 'Moje atypy', 'uložené kusy', { page: 'atypy' }, 'knihovna vlastní šablona'),
  p(
    'sestavy',
    'd_sestava',
    'Kuchyňská linka',
    'skříňky a deska',
    row('kitchen'),
    'kuchyně sestava pracovní ostrůvek přesah',
  ),
  {
    ...p('sestavy', 'satniStena', 'Šatní stěna', 'víc skříní v řadě', row('wardrobe'), 'šatna sestava skříň'),
    pic: 'd_satni',
  },
  p('sestavy', 'd_predmety', 'Předměty', 'lampa, rostlina…', { page: 'predmety' }, 'spotřebiče vybavení'),
];

export const isInsert = (x: Piece): x is Piece & { source: PieceSource } => 'by' in x.source;

export interface Size {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

/** Míry uložené lavice, pultu nebo kusu z dílců (typ sám polohu nemá, výpočet ji chce). */
export const typeKit = (m: Model, x: CabinetType) =>
  kitState(m, { ...x.body, id: x.id, position: { x: 0, y: 0 }, angle: 0 } as Cabinet);

/** Míry uloženého typu, jak je bere cabinetType.place: lavice po opěrák (bez něj po sed), pult po zvýšenou desku. */
export function typeSize(m: Model, x: CabinetType): Size {
  const kit = typeKit(m, x);
  if (kit?.kind === 'bench')
    return { width: kit.width, depth: kit.depth, height: kit.backHeight ?? kit.seatHeight };
  if (kit?.kind === 'counter') return { width: kit.width, depth: kit.depth, height: kit.ledgeHeight };
  const own = x.body.table ?? x.body.corpus;
  if (own) return { width: own.width, depth: own.depth, height: own.height };
  const k = cabinetBox(x.body as Cabinet);
  return { width: Math.round(k.dx), depth: Math.round(k.dy), height: Math.round(k.dz) };
}

/** Typ skříně projektu jako druh přehledu. */
export const typePiece = (x: CabinetType, pic: string): Piece => ({
  ...{ id: `type:${x.id}`, name: x.name, note: 'z projektu', tab: 'sestavy', pic },
  source: { by: 'type', key: x.id },
});

/** Výchozí míry druhu a výška nad podlahou (null = stojí na podlaze). */
export function pieceStart(m: Model, source: PieceSource): Size & { elevation: number | null } {
  if (source.by === 'empty') {
    const { width, depth, height } = CABINET_START;
    return { width, depth, height, elevation: null };
  }
  if (source.by === 'row') {
    const { width, depth, height } = ROW_KINDS[source.key];
    return { width, depth, height, elevation: null };
  }
  if (source.by === 'type') {
    const x = m.cabinetTypes[source.key];
    return { ...(x ? typeSize(m, x) : { width: 0, depth: 0, height: 0 }), elevation: null };
  }
  const x = source.by === 'table' ? tableTemplate(source.key) : cabinetTemplate(source.key);
  const lift = x && 'elevation' in x ? x.elevation : undefined;
  return {
    ...{ width: x?.width ?? 0, depth: x?.depth ?? 0, height: x?.height ?? 0 },
    elevation: lift ?? null,
  };
}
