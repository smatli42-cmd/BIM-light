// Ruční umístění kusu společně pro všechny plochy editoru skříně (docs/standard-rucni-kresleni.md; maketa menu nábytku 5
// a 6): z místa pod kurzorem spočítá přichycení, uložení a náhled, řídí klávesy (čísla, Tab, C, mezerník, Enter)
// a klik zapíše jedním příkazem item.place nebo item.update. Plocha dodá jen místo pod kurzorem.
import {
  FITTING_PREFIX,
  betweenState,
  centreFromEdges,
  draftItem,
  faceExtent,
  facePose,
  itemPickId,
  itemPickKind,
  parseNumber,
  snapOnFace,
  type BetweenMount,
  type FaceGuide,
  type FaceMount,
  type Id,
  type Item,
  type Model,
  type RowGap,
} from '@bim-light/core';
import { gapAssembly } from '../session/assembly-soft.ts';
import { pickBoard } from '../session/cabinet-board.ts';
import { turnedGraphic } from '../session/graphic-draft.ts';
import { boardClick } from './board-placer.ts';
import { acceptJoin, dismissJoin } from './gap-join.ts';
import {
  panelDraft,
  patchPlaceState,
  patchPlaceTool,
  placeStateOf,
  setPanelDraft,
  setPlaceTool,
  type PlaceCursor,
  type TypedField,
} from '../session/item-place-tool.ts';
import type { Session } from '../session/session.ts';

/** Dosah přichycení na obrazovce (px, standard 2.4). */
export const PLACE_SNAP_PX = 10;
const NO_GAP = 'Tady mezera není. Ukažte mezi dva kusy.';
const NO_HOLD = 'Na tuhle plochu se kus nevejde. Ukažte jinam nebo ho zmenšete.';

/** Co by klik udělal: kus na místě (nezapsaný), čáry přichycení a popisek. */
export interface PlacePlan {
  readonly model: Model;
  readonly item: Item;
  readonly mount: FaceMount | BetweenMount;
  readonly guides: readonly FaceGuide[];
  readonly label: string | null;
  /** Kolik míst je v dosahu – víc nabízí klávesa C. */
  readonly count: number;
  readonly gap: RowGap | null;
  /** Proč sem kus nejde; klik pak jen řekne důvod. */
  readonly problem: string | null;
}

type State = NonNullable<ReturnType<typeof placeStateOf>>;
export const typedNumber = (t: string | undefined) => {
  const v = t ? parseNumber(t) : NaN;
  return Number.isFinite(v) ? v : null;
};

/** Kus v ruce: přesouvaný, nebo návrh nového. */
function inHand(s: Session, id: Id, st: State) {
  const { t } = st;
  const own = t.moving ? s.model.items[t.moving] : undefined;
  if (t.moving && !own) return null;
  if (own) return { model: s.model, item: own };
  const c = s.model.cabinets[id];
  return c ? draftItem(s.model, c.storeyId, t.template, t.params) : null;
}

/** Panel se měří ke krajům, díl ke svému středu (maketa 5 a 6). */
export const toCentre = (m: Model, it: Item) => itemPickKind(m, it) === 'dil';

/** Psaná vzdálenost zleva nebo shora má přednost před kurzorem. */
function typedMount(m: Model, it: Item, mount: FaceMount, st: State): FaceMount {
  const [left, top] = [typedNumber(st.typed.left), typedNumber(st.typed.top)];
  const x = left === null && top === null ? null : faceExtent(m, it, mount);
  if (!x) return mount;
  const mid = toCentre(m, { ...it, mount });
  const { w, h } = mid ? { w: 0, h: 0 } : x;
  const at = centreFromEdges(
    { ...x, w, h },
    { ...(left !== null && { left }), ...(top !== null && { top }) },
  );
  return { ...mount, ...(left !== null && { u: at.u }), ...(top !== null && { v: at.v }) };
}

function onFace(st: State, at: PlaceCursor, h: { model: Model; item: Item }): PlacePlan | null {
  if (!at.spot) return null;
  const snap = snapOnFace(h.model, h.item, at.spot, { angle: st.t.angle, tol: at.tol, pick: st.pick });
  if (!snap) return null;
  const mount = typedMount(h.model, h.item, snap.mount, st);
  const pose = facePose(h.model, { ...h.item, mount }, mount);
  const typed = mount !== snap.mount;
  return {
    ...{ model: h.model, mount, gap: null, count: snap.count },
    item: { ...h.item, ...pose, mount },
    guides: typed ? [] : snap.guides,
    label: typed ? null : snap.label,
    problem: pose ? null : NO_HOLD,
  };
}

/** Výška sedu nového sedáku a spodní hrana opěráku (maketa 6.4); opěrák navazuje na sedák v mezeře. */
const LEVEL = 420;
export function levelIn(m: Model, gap: RowGap, pose: BetweenMount['pose']): number {
  const seat = Object.values(m.items).find(
    (x) =>
      x.mount?.kind === 'between' &&
      x.mount.pose === 'seat' &&
      gap.cabinets.every((c) => x.mount?.kind === 'between' && x.mount.cabinets.includes(c)),
  );
  return pose === 'back' && seat?.mount?.kind === 'between' ? seat.mount.level : LEVEL;
}

function inGap(st: State, at: PlaceCursor, h: { model: Model; item: Item }): PlacePlan | null {
  const { gap } = at;
  if (!gap || !st.t.pose) return null;
  const typed = typedNumber(st.typed.left);
  // Přesouvaný kus si nechá svou výšku, odsazení i způsob šířky.
  const kept = st.t.moving && h.item.mount?.kind === 'between' ? h.item.mount : null;
  const base: BetweenMount = kept ?? {
    ...{ kind: 'between', cabinets: gap.cabinets, pose: st.t.pose, offset: 0, fit: 'width' },
    level: levelIn(h.model, gap, st.t.pose),
  };
  const mount: BetweenMount = {
    ...{ ...base, cabinets: gap.cabinets },
    ...(typed !== null && { level: typed }),
  };
  const r = betweenState(h.model, h.item, mount);
  return {
    ...{ model: h.model, mount, gap, guides: [], label: null, count: 0 },
    item: { ...h.item, ...r.place, mount },
    problem: r.problem ? `Sem to nejde: ${r.problem}.` : null,
  };
}

/** Náhled pod kurzorem; null = kurzor není nad plochou ani mezerou. */
export function placePlan(s: Session, id: Id): PlacePlan | null {
  const st = placeStateOf(id);
  if (!st?.at || st.t.job) return null;
  const h = inHand(s, id, st);
  if (!h) return null;
  return st.t.pose ? inGap(st, st.at, h) : onFace(st, st.at, h);
}

/** Přesouvaný kus mezitím někdo smazal: není co položit, nástroj končí. */
function movedGone(s: Session, id: Id): boolean {
  const moving = placeStateOf(id)?.t.moving;
  if (!moving || s.model.items[moving]) return false;
  setPlaceTool(s, id, null);
  return true;
}

/** Nový kurzor nad plochou; null = mimo. */
export function placeHover(s: Session, id: Id, at: PlaceCursor | null) {
  if (movedGone(s, id)) return;
  if (at && !placeStateOf(id)?.at) leaveField();
  patchPlaceState(s, id, { at, pick: 0 });
}

/** Kurzor přišel nad plochu: čísla teď patří nástroji, ne poli panelu, kde uživatel naposled psal. */
function leaveField() {
  const el = globalThis.document?.activeElement;
  if (el && /^(input|textarea)$/i.test(el.tagName)) (el as HTMLElement).blur();
}

function write(s: Session, id: Id, st: State, p: PlacePlan): Id | null {
  const { t } = st;
  const { mount } = p;
  if (t.moving) return s.run('item.update', { itemId: t.moving, mount }).ok ? t.moving : null;
  const r = s.run('item.place', {
    ...{ template: t.template, params: t.params, mount, status: s.options.newStatus },
    ...(t.materials && { materials: t.materials }),
  });
  if (!r.ok) return null;
  if (t.template === 'cushionPanel' && !t.pose)
    setPanelDraft(s, { params: t.params, ...(t.materials && { materials: t.materials }) });
  return r.created[0] ?? null;
}

/** Zapíše kus v ruce na dané místo; null = příkaz neprošel. */
export function writeAt(s: Session, id: Id, at: PlaceCursor): Id | null {
  patchPlaceState(s, id, { at });
  const [st, p] = [placeStateOf(id), placePlan(s, id)];
  return st && p && !p.problem ? write(s, id, st, p) : null;
}

/** Klik nebo Enter: zapíše kus, vybere ho a nástroj skončí. Vrací, jestli nástroj klik převzal. */
export function placeClick(s: Session, id: Id): boolean {
  if (movedGone(s, id)) return true;
  const st = placeStateOf(id);
  if (!st) return false;
  if (st.t.job) return boardClick(s, id);
  const p = placePlan(s, id);
  if (!p) {
    s.toast(st.t.pose ? NO_GAP : 'Tady žádná plocha není. Ukažte na desku.', 'bad');
    return true;
  }
  if (p.problem) return (s.toast(p.problem, 'bad'), true);
  // Sedák patří sestavě: skříně mimo jednu sestavu program nejdřív nabídne spojit.
  if (p.gap && !gapAssembly(s, p.gap.cabinets))
    return (patchPlaceState(s, id, { join: p.gap }), s.changed(), true);
  const made = write(s, id, st, p);
  const it = made && s.model.items[made];
  if (!it) return true;
  setPlaceTool(s, id, null);
  pickBoard(s, id, itemPickId(s.model, it));
  if (st.t.pose && p.gap) s.toast(`Šířka ${Math.round(Number(it.params['width']))} mm je převzatá z mezery.`);
  return true;
}

/** Přesun nebo umístění končí bez zápisu; přesouvaný kus zůstane, kde byl, a zase se vybere. */
export function placeCancel(s: Session, id: Id): boolean {
  const st = placeStateOf(id);
  if (!st) return false;
  setPlaceTool(s, id, null);
  const it = st.t.moving && s.model.items[st.t.moving];
  if (it) pickBoard(s, id, itemPickId(s.model, it));
  const job = st.t.job;
  if ((job?.kind === 'fitting' || job?.kind === 'graphic') && job.moving)
    pickBoard(s, id, FITTING_PREFIX + job.moving);
  return true;
}

export interface PlaceKey {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
}

function typing(s: Session, id: Id, st: State, key: string): boolean {
  const field: TypedField = st.t.pose ? 'left' : st.field;
  const was = st.typed[field] ?? '';
  if (/^[0-9.,-]$/.test(key))
    return (patchPlaceState(s, id, { typed: { ...st.typed, [field]: was + key.replace('.', ',') } }), true);
  if (key === 'Backspace')
    return (patchPlaceState(s, id, { typed: { ...st.typed, [field]: was.slice(0, -1) } }), true);
  if (key === 'Tab' && !st.t.pose)
    return (patchPlaceState(s, id, { field: field === 'left' ? 'top' : 'left' }), true);
  if (key !== 'Escape' || !(st.typed.left || st.typed.top)) return false;
  patchPlaceState(s, id, { typed: {}, field: 'left' });
  return true;
}

/** Klávesa nástroje (standard 2.6–2.9); vrací, jestli ji převzal. */
export function placeKey(s: Session, id: Id, e: PlaceKey): boolean {
  if (movedGone(s, id)) return false;
  const st = placeStateOf(id);
  if (!st || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (st.join) {
    if (e.key === 'Enter') return acceptJoin(s, id);
    if (e.key === 'Escape') return dismissJoin(s, id);
  }
  if (typing(s, id, st, e.key)) return true;
  if (e.key === 'Escape') return placeCancel(s, id);
  if (e.key === 'Enter') return placeClick(s, id);
  const { job } = st.t;
  if (e.key === ' ' && !st.t.pose && (!job || job.kind === 'graphic')) {
    patchPlaceTool(s, id, job ? { job: turnedGraphic(job) } : { angle: (st.t.angle + 90) % 360 });
    return true;
  }
  if (e.key.toLowerCase() !== 'c') return false;
  patchPlaceState(s, id, { pick: st.pick + 1 });
  return true;
}

/** Vezme do ruky další kus se vzorem posledního panelu. */
export const lastPanel = (s: Session) => {
  const { params, materials } = panelDraft(s);
  return { params, ...(materials && { materials }) };
};
