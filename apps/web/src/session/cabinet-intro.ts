// Nová skříň v editoru (připomínka uživatele 2026-12-11 / 3): „Vytvořit novou skříň“ v nabídce Nábytek
// založí výchozí skříň a otevře její editor s úvodním formulářem korpusu (rozměry, desky, sokl, záda).
// Změna pole se hned ukáže (cabinet.setCorpus po vrácení na stav po založení), Vytvořit vše sloučí do
// jednoho kroku Zpět „Nová skříň“, Zrušit skříň zahodí. Stejný postup časem převezmou editory typů.
import type { HistoryMark, Id, Model } from '@bim-light/core';
import { openCabinetEditor } from './section-windows.ts';
import type { Session } from './session.ts';

export interface CabinetForm {
  width: number;
  height: number;
  depth: number;
  thickness: number;
  plinthOn: boolean;
  plinth: number;
  /** Předsazený sokl (přes celou šířku, líc v líci dvířek / korpusu – STAV-nabytek 83). */
  plinthFlush: boolean;
  back: boolean;
}

export const CABINET_START: CabinetForm = {
  width: 800,
  height: 2000,
  depth: 600,
  thickness: 18,
  plinthOn: true,
  plinth: 80,
  plinthFlush: false,
  back: true,
};

interface Intro {
  id: Id;
  /** Stav před založením (Zrušit, sloučení) a po něm (živé změny formuláře). */
  before: HistoryMark;
  after: HistoryMark;
  /** Model hned po založení (s ním i materiály z knihovny): podle něj se pozná cizí práce. */
  born: Model;
  /** Stav po poslední změně formuláře; jiný = mezitím jiná úprava v editoru (ta se nevrací). */
  last: HistoryMark;
  form: CabinetForm;
}

const intros = new WeakMap<Session, Intro>();

/** Úvodní formulář editoru skříně `id`, když běží. */
export const cabinetIntro = (s: Session, id: Id): CabinetForm | null =>
  intros.get(s)?.id === id ? (intros.get(s)?.form ?? null) : null;

/** Skříň v počátku aktivního podlaží podle formuláře; vrátí id, nebo null (chybu ukáže hláška). */
export function createCabinet(s: Session, f: CabinetForm): Id | null {
  const r = s.run('cabinet.create', {
    storeyId: s.storeyId,
    point: { x: 0, y: 0 },
    angle: 0,
    width: f.width,
    height: f.height,
    depth: f.depth,
    thickness: f.thickness,
    plinth: f.plinthOn ? f.plinth : 0,
    back: f.back,
    status: s.options.newStatus,
  });
  return r.ok ? (r.created[0] ?? null) : null;
}

/** Vytvořit novou skříň: výchozí korpus, editor s úvodním formulářem. */
export function startNewCabinet(s: Session): Id | null {
  const before = s.editor.mark();
  const id = createCabinet(s, CABINET_START);
  if (!id) return null;
  const after = s.editor.mark();
  intros.set(s, { id, before, after, born: after.model, last: after, form: CABINET_START });
  openCabinetEditor(s, id);
  return id;
}

/** Změna pole formuláře: skříň se hned přestaví (jeden pozdější krok Zpět). */
export function updateIntro(s: Session, patch: Partial<CabinetForm>) {
  const it = intros.get(s);
  if (!it) return;
  const f = { ...it.form, ...patch };
  const now = s.editor.mark();
  const mine = now.seq === it.last.seq && now.model === it.last.model;
  const after = mine ? it.after : now;
  if (mine) s.editor.rollback(after);
  const r = s.run('cabinet.setCorpus', {
    cabinetId: it.id,
    width: f.width,
    height: f.height,
    depth: f.depth,
    plinth: f.plinthOn ? f.plinth : 0,
    plinthStyle: f.plinthFlush ? 'flush' : 'recessed',
    thickness: f.thickness,
    back: f.back,
  });
  if (r.ok) intros.set(s, { ...it, after, form: f, last: s.editor.mark() });
  s.changed();
}

/** Od založení se změnila jen skříň `id` (jiná práce ve výkresu se nesmí slít ani zahodit). */
function onlyCabinet(a: Model, b: Model, id: Id): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Model>;
  keys.delete('cabinets');
  if ([...keys].some((k) => a[k] !== b[k])) return false;
  const ids = new Set([...Object.keys(a.cabinets), ...Object.keys(b.cabinets)] as Id[]);
  ids.delete(id);
  return [...ids].every((x) => a.cabinets[x] === b.cabinets[x]);
}

/** Vytvořit: založení a úpravy = jeden krok Zpět; formulář zmizí, editor zůstane. */
export function finishIntro(s: Session) {
  const it = intros.get(s);
  if (!it) return;
  if (onlyCabinet(it.born, s.model, it.id)) s.editor.squash(it.before, 'Nová skříň');
  intros.delete(s);
  s.changed();
}

/** Zrušit: skříň zmizí (editor se zavře sám – skříň už není). */
export function cancelIntro(s: Session) {
  const it = intros.get(s);
  if (!it) return;
  if (onlyCabinet(it.born, s.model, it.id)) s.editor.rollback(it.before);
  else s.run('selection.delete', { cabinetIds: [it.id] });
  intros.delete(s);
  s.changed();
}
