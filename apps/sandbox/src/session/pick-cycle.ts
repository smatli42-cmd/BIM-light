// Tab jako v Revitu (pravidla-interakce: Výběr – Tab, Skupiny prvků 3): kandidáti pod kurzorem ve všech oknech
// (půdorys, řez). Prvek ve skupině nabídne nejdřív celou skupinu, pak sám sebe. Tab posune předvýběr
// (zvýraznění) na dalšího kandidáta, klik vybere zvýrazněného (Shift / Ctrl přidá / ubere). Kandidát je
// vidět ve stavovém řádku. Jen stav rozhraní – model se nemění. Stejný mechanismus používají nástroje, které
// čekají klik na prvek (Trám – pásek, kleština, výměna, sloupek; připomínka uživatele 2026-11-29: sloupek pod
// vaznicí v půdorysu): jen jednotlivé prvky, klik použije zvýrazněného kandidáta.
import { BEAM_ROLE_NAMES, leafMembers, openingName, topGroupOf, type Id, type Model } from '@bim-light/core';
import { groupUi, selectedIds, selectIds } from './groups.ts';
import type { Session } from './session.ts';

export interface Candidate {
  readonly kind: 'group' | 'element';
  /** Id skupiny nebo prvku. */
  readonly id: Id;
  /** Co se vybere (u skupiny všichni její členové). */
  readonly ids: readonly Id[];
}

/**
 * Kandidáti z prvků pod kurzorem (v pořadí přednosti): prvek ve skupině nahradí jeho skupina, jednotlivé
 * prvky skupin jdou až za ní. V režimu Upravit skupinu jen jednotlivé prvky.
 */
export function candidates(m: Model, under: readonly Id[], single = false): Candidate[] {
  const ids = [...new Set(under)];
  const out: Candidate[] = [];
  const seen = new Set<Id>();
  for (const id of ids) {
    const g = single ? undefined : topGroupOf(m, id);
    if (!g) out.push({ kind: 'element', id, ids: [id] });
    else if (!seen.has(g)) {
      seen.add(g);
      out.push({ kind: 'group', id: g, ids: leafMembers(m, g) });
    }
  }
  for (const id of ids) if (!single && topGroupOf(m, id)) out.push({ kind: 'element', id, ids: [id] });
  return out;
}

const CATEGORY: Readonly<Record<string, string>> = {
  wall: 'Stěna',
  slab: 'Deska',
  roof: 'Střecha',
  beam: 'Trám',
};

/** Název kandidáta pro stavový řádek. */
export function candidateLabel(m: Model, c: Candidate): string {
  if (c.kind === 'group') {
    const g = m.groups[c.id];
    const name = (g && m.groupTypes[g.typeId]?.name) ?? 'Skupina';
    return `Skupina „${name}“ (${c.ids.length} prvků)`;
  }
  const el = m.elements[c.id];
  if (el?.category === 'beam' && 'role' in el)
    return `Trám – ${(BEAM_ROLE_NAMES[el.role as keyof typeof BEAM_ROLE_NAMES] ?? el.role).toLowerCase()}`;
  if (el) return CATEGORY[el.category] ?? el.category;
  const o = m.openings[c.id];
  if (o) return openingName(m, o);
  if (m.rooms[c.id]) return 'Místnost';
  return 'Prvek';
}

/** Vybere kandidáta; toggle (Shift / Ctrl) ho přidá, nebo ubere, když je celý vybraný. */
export function pickCandidate(s: Session, c: Candidate, toggle: boolean) {
  if (!toggle) return selectIds(s, c.ids);
  const now = selectedIds(s);
  const all = c.ids.every((id) => now.includes(id));
  selectIds(s, all ? now.filter((id) => !c.ids.includes(id)) : [...now, ...c.ids]);
}

const status = new WeakMap<Session, string>();

/** Text stavového řádku pro kandidáta Tabu (nebo null). */
export const cycleStatus = (s: Session): string | null => status.get(s) ?? null;

/** Nastavení cyklu: jen jednotlivé prvky (nástroj), sloveso ve stavovém řádku. */
export interface PickCycleOptions {
  readonly single?: boolean;
  readonly verb?: string;
}

/** Kandidáti pod kurzorem jednoho okna a pořadí Tabu. */
export class PickCycle {
  private list: Candidate[] = [];
  private key = '';
  private i = 0;
  /** Byl stisknut Tab – klik vybere přesně zvýrazněného kandidáta. */
  tabbed = false;

  constructor(
    private readonly s: Session,
    private readonly opts: PickCycleOptions = {},
  ) {
    // Nový nástroj / okno: text Tabu z předchozího nezůstane ve stavovém řádku.
    status.delete(s);
  }

  /** Nový seznam pod kurzorem; když se změní, Tab začne znovu od prvního. */
  update(under: readonly Id[]) {
    const ui = groupUi(this.s);
    const list = candidates(this.s.model, under, !!this.opts.single || !!ui.edit || ui.suspended);
    const key = list.map((c) => `${c.kind}:${c.id}`).join(',');
    if (key === this.key) return;
    this.list = list;
    this.key = key;
    this.reset();
  }

  /** Tab: další kandidát; false = pod kurzorem není z čeho vybírat. */
  next(): boolean {
    if (this.list.length < 2) return false;
    this.i = (this.i + 1) % this.list.length;
    this.tabbed = true;
    this.show();
    return true;
  }

  get current(): Candidate | null {
    return this.list[this.i] ?? null;
  }

  /** Zvýrazněná id (předvýběr). */
  get highlighted(): readonly Id[] {
    return this.current?.ids ?? [];
  }

  /** Klik po Tabu: vybere zvýrazněného kandidáta; true = vybráno (další zpracování kliku se přeskočí). */
  click(toggle: boolean): boolean {
    const c = this.current;
    if (!this.tabbed || !c) return false;
    pickCandidate(this.s, c, toggle);
    this.reset();
    return true;
  }

  reset() {
    this.i = 0;
    this.tabbed = false;
    status.delete(this.s);
  }

  private show() {
    const c = this.current;
    if (!c) return;
    const n = `${this.i + 1}/${this.list.length}`;
    const verb = this.opts.verb ?? 'klik vybere';
    status.set(this.s, `Tab ${n}: ${candidateLabel(this.s.model, c)} – ${verb}, Tab další`);
  }
}
