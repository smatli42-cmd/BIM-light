// Stav přehledu „Nový kus nábytku“ (menu nábytku E4, maketa docs/maketa-menu-nabytku.md): záložka, hledání, stránka
// a vybraný druh s mírami, které jdou změnit před vložením. Z nich vzniká jeden příkaz – stejný, jaký pošle AI.
// Jen stav rozhraní, jeden na session.
import {
  cabinetTemplate,
  tableTemplate,
  type Id,
  type ItemParams,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { CABINET_START, type CabinetForm } from './cabinet-start.ts';
import { itemDefaults, ownParams } from './item-defaults.ts';
import {
  isInsert,
  pieceStart,
  PIECES,
  typeKit,
  typePiece,
  type NewPage,
  type NewTab,
  type Piece,
  type PieceSource,
  type Size,
} from './new-furniture-pieces.ts';
import type { Session } from './session.ts';

/** Volby prázdného korpusu navíc k mírám: úvodní formulář nové skříně, police a dvířka dřívějšího nástroje Skříň. */
export interface EmptyForm extends Omit<CabinetForm, 'width' | 'height' | 'depth'> {
  readonly shelves: number;
  readonly doors: 0 | 1 | 2;
}

/** Zadání, které si druh pamatuje pro další kus. */
type Form = Pick<NewFurniture, 'size' | 'elevation' | 'empty'>;

export interface NewFurniture {
  readonly tab: NewTab;
  readonly page: NewPage | null;
  readonly query: string;
  /** Vybraný druh (id z přehledu nebo `type:<id>`). */
  readonly piece: string | null;
  readonly size: Size;
  readonly elevation: number | null;
  readonly empty: EmptyForm;
  readonly mark: string;
  /** Natočení volně stojícího kusu (mezerník po 90°). */
  readonly turn: number;
  /** Vkládat dál: po kliku nástroj zůstane s týmž druhem; jinak se otevře editor kusu. */
  readonly again: boolean;
  /** Poslední zadání podle druhu. */
  readonly last: Readonly<Record<string, Form>>;
}

const { width: _w, height: _h, depth: _d, ...BOARDS } = CABINET_START;
const EMPTY: EmptyForm = { ...BOARDS, shelves: 0, doors: 0 };
const INITIAL: NewFurniture = {
  ...{ tab: 'skrine', page: null, query: '', piece: null, elevation: null, mark: '', turn: 0 },
  size: { width: 0, depth: 0, height: 0 },
  empty: EMPTY,
  again: false,
  last: {},
};

const states = new WeakMap<Session, NewFurniture>();
export const newFurniture = (s: Session): NewFurniture => states.get(s) ?? INITIAL;

export function setNewFurniture(s: Session, patch: Partial<NewFurniture>) {
  const n = { ...newFurniture(s), ...patch };
  const { size, elevation, empty } = n;
  // Uložený kus z projektu se vkládá vždy v uložených mírách, ostatní druhy si poslední zadání pamatují.
  const keep =
    !!n.piece &&
    !n.piece.startsWith('type:') &&
    ('size' in patch || 'elevation' in patch || 'empty' in patch);
  const last = keep ? { ...n.last, [n.piece as string]: { size, elevation, empty } } : n.last;
  states.set(s, { ...n, last });
  s.changed();
}

/** Výchozí zadání druhu. */
function startForm(s: Session, source: PieceSource): Form {
  const { elevation, ...size } = pieceStart(s.model, source);
  return { size, elevation, empty: EMPTY };
}

/** Liší se zadání vybraného druhu od výchozího (pamatuje si poslední)? */
export function isChangedForm(s: Session): boolean {
  const x = pieceOf(s);
  const { size, elevation, empty } = newFurniture(s);
  return !!x && JSON.stringify(startForm(s, x.source)) !== JSON.stringify({ size, elevation, empty });
}

/** Vrátí výchozí míry druhu. */
export function resetForm(s: Session) {
  const x = pieceOf(s);
  if (x) setNewFurniture(s, startForm(s, x.source));
}

/** Přehled druhů; nástroj čeká na výběr. Vkládat dál platí jen do dalšího otevření, výchozí je editor po vložení. */
export function openNewFurniture(s: Session) {
  setNewFurniture(s, { piece: null, page: null, query: '', again: false });
  s.setTool('newFurniture');
}

/** Vybraný druh; typ smazaný z projektu výběr zruší. */
export function pieceOf(s: Session): (Piece & { source: PieceSource }) | null {
  const id = newFurniture(s).piece;
  if (!id) return null;
  const type = id.startsWith('type:') ? s.model.cabinetTypes[id.slice(5)] : undefined;
  const x = type ? typePiece(type, 'd_atyp') : PIECES.find((q) => q.id === id);
  return x && isInsert(x) ? x : null;
}

/** Klik na druh v přehledu: kus drží pod kurzorem s mírami, se kterými se vkládal naposledy, poprvé s výchozími. */
export function choosePiece(s: Session, x: Piece) {
  if (!isInsert(x)) {
    if ('page' in x.source) setNewFurniture(s, { page: x.source.page, tab: x.tab, query: '' });
    return;
  }
  const n = newFurniture(s);
  states.set(s, { ...n, piece: x.id, ...(n.last[x.id] ?? startForm(s, x.source)), mark: '', turn: 0 });
  s.setTool('newFurniture');
}

/** Klik na židli, křeslo nebo předmět: vkládá ho nástroj Předmět se svými mírami. */
export function chooseItem(s: Session, template: string) {
  Object.assign(itemDefaults(s), { template, typeId: null, seating: null, own: null });
  s.setTool('item');
}

/** Zpět z vybraného druhu na přehled nebo stránku, ze které se přišlo. */
export function backToKinds(s: Session) {
  setNewFurniture(s, { piece: null });
  if (s.tool.id !== 'newFurniture') s.setTool('newFurniture');
}

/** Míry předmětu před vložením (jen pro dnešní šablonu). */
export function setItemParams(s: Session, patch: ItemParams) {
  const d = itemDefaults(s);
  const was = ownParams(d);
  d.own = { template: d.template, typeId: d.typeId, params: { ...was, ...patch } };
  s.changed();
}

export interface Where {
  readonly point: Vec2;
  readonly angle: number;
  readonly wallId: Id | null;
  /** Levý přední roh kusu (stůl stěnu nezná, dostane polohu). */
  readonly position: Vec2;
}

/** Příkaz, který vybraný druh vloží na místo `w`; null = nic není vybrané. */
export function insertCommand(
  s: Session,
  w: Where,
): { name: string; params: Record<string, unknown> } | null {
  const x = pieceOf(s);
  if (!x) return null;
  const n = newFurniture(s);
  const at = w.wallId
    ? { wallId: w.wallId, point: w.point }
    : { storeyId: s.storeyId, point: w.point, angle: w.angle };
  const own = { ...n.size, ...(n.mark && { mark: n.mark }), status: s.options.newStatus };
  const lift = n.elevation !== null && { elevation: n.elevation };
  const { source } = x;
  switch (source.by) {
    case 'empty': {
      const e = n.empty;
      const plinth = { plinth: e.plinthOn ? e.plinth : 0, plinthStyle: e.plinthFlush ? 'flush' : 'recessed' };
      const inside = { ...(e.shelves && { shelves: e.shelves }), ...(e.doors && { doors: e.doors }) };
      return {
        name: 'cabinet.create',
        params: { ...at, ...own, ...plinth, ...inside, thickness: e.thickness, back: e.back },
      };
    }
    case 'row': {
      const { mark: _m, ...row } = { mark: '', ...own };
      return { name: 'assembly.createRow', params: { ...at, kind: source.key, ...row } };
    }
    case 'template':
      return { name: 'cabinet.createFromTemplate', params: { ...at, template: source.key, ...own, ...lift } };
    case 'type': {
      // Jen změněné míry: nezměněný kus se vloží přesně tak, jak je uložený.
      const was = pieceStart(s.model, source);
      const size = Object.entries(n.size).filter(([k, v]) => v !== was[k as keyof Size]);
      const params = { ...Object.fromEntries(size), status: s.options.newStatus };
      return { name: 'cabinetType.place', params: { ...at, typeId: source.key, ...params } };
    }
    case 'table': {
      const { key: _k, category: _c, ...table } = tableTemplate(source.key) ?? { key: '', category: '' };
      const stand = { storeyId: s.storeyId, point: w.position, angle: w.angle };
      return { name: 'cabinet.createTable', params: { ...table, ...stand, ...own } };
    }
  }
}

/** Uložená lavice bez opěráku má jen výšku sedu; tu mění až editor. */
export function isLow(m: Model, source: PieceSource): boolean {
  const type = source.by === 'type' ? m.cabinetTypes[source.key] : undefined;
  const kit = type && typeKit(m, type);
  return kit?.kind === 'bench' && !kit.backrest;
}
/** Má druh výšku jen jako tloušťku (police)? */
export const isThin = (source: PieceSource): boolean =>
  source.by === 'template' && (cabinetTemplate(source.key)?.height ?? 100) < 60;
export const isRound = (source: PieceSource): boolean =>
  source.by === 'table' && tableTemplate(source.key)?.shape === 'round';
