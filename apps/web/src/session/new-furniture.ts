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

/** Volby prázdného korpusu navíc k mírám (dosavadní úvodní formulář nové skříně). */
export type EmptyForm = Omit<CabinetForm, 'width' | 'height' | 'depth'>;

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
}

const { width: _w, height: _h, depth: _d, ...EMPTY } = CABINET_START;
const INITIAL: NewFurniture = {
  ...{ tab: 'skrine', page: null, query: '', piece: null, elevation: null, mark: '', turn: 0 },
  size: { width: 0, depth: 0, height: 0 },
  empty: EMPTY,
};

const states = new WeakMap<Session, NewFurniture>();
export const newFurniture = (s: Session): NewFurniture => states.get(s) ?? INITIAL;

export function setNewFurniture(s: Session, patch: Partial<NewFurniture>) {
  states.set(s, { ...newFurniture(s), ...patch });
  s.changed();
}

/** Přehled druhů; nástroj čeká na výběr. */
export function openNewFurniture(s: Session) {
  setNewFurniture(s, { piece: null, page: null, query: '' });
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

/** Klik na druh v přehledu: kus drží pod kurzorem s výchozími mírami. */
export function choosePiece(s: Session, x: Piece) {
  if (!isInsert(x)) {
    if ('page' in x.source) setNewFurniture(s, { page: x.source.page, tab: x.tab, query: '' });
    return;
  }
  const { elevation, ...size } = pieceStart(s.model, x.source);
  states.set(s, { ...newFurniture(s), piece: x.id, size, elevation, empty: EMPTY, mark: '', turn: 0 });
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
      return {
        name: 'cabinet.create',
        params: { ...at, ...own, ...plinth, thickness: e.thickness, back: e.back },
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
