// Tab jako v Revitu (pravidla-interakce: Výběr – Tab, Skupiny prvků 3): kandidáti pod kurzorem ve všech oknech
// (půdorys, řez). Prvek ve skupině nabídne nejdřív celou skupinu, pak sám sebe. Tab posune předvýběr
// (zvýraznění) na dalšího kandidáta (u sestavy ve skupině: skupina → sestava → kus), klik vybere zvýrazněného (Shift / Ctrl přidá / ubere). Kandidát je
// vidět ve stavovém řádku. Jen stav rozhraní – model se nemění. Stejný mechanismus používají nástroje, které
// čekají klik na prvek (Trám – pásek, kleština, výměna, sloupek; připomínka uživatele 2026-11-29: sloupek pod
// vaznicí v půdorysu): jen jednotlivé prvky, klik použije zvýrazněného kandidáta. Karta prvku ukazuje vždy
// kandidáta Tabu i s pořadím, Shift+Tab jde zpět (připomínka uživatele 2026-11-30, jako tooltip v Revitu).
import { elementsWord } from '../ui/content-list/types.ts';
import {
  assemblyPickIds,
  BEAM_ROLE_NAMES,
  leafMembers,
  openingName,
  topGroupOf,
  type Id,
  type Model,
} from '@bim-light/core';
import { pickAssemblyOf } from './assembly-pick.ts';
import { groupUi, selectedIds, selectIds } from './groups.ts';
import type { Session } from './session.ts';

export interface Candidate {
  readonly kind: 'group' | 'assembly' | 'element';
  /** Id skupiny nebo prvku. */
  readonly id: Id;
  /** Co se vybere (u skupiny všichni její členové). */
  readonly ids: readonly Id[];
  /** Prvek pod kurzorem, který kandidáta zastupuje (karta prvku); u prvku on sám. */
  readonly rep: Id;
}

/** Karta prvku pro kandidáta Tabu: prvek a pořadí („2 / 3 – Tab další“). */
export interface CycleCard {
  readonly id: Id;
  readonly order: string;
}

/**
 * Kandidáti z prvků pod kurzorem (v pořadí přednosti): prvek ve skupině nahradí jeho skupina, za ní sestava
 * ve skupině (navrh-skupina-sestava 3.5, Rozhodl Code S2 5), jednotlivé prvky skupin a sestav až nakonec.
 * V režimu Upravit skupinu jen jednotlivé prvky.
 */
export function candidates(m: Model, under: readonly Id[], single = false): Candidate[] {
  const ids = [...new Set(under)];
  if (single) return ids.map((id) => ({ kind: 'element', id, ids: [id], rep: id }));
  const out: Candidate[] = [];
  const seen = new Set<Id>();
  const once = (c: Candidate) => {
    if (!seen.has(c.id)) out.push(c);
    seen.add(c.id);
  };
  const asm = (id: Id) => {
    const a = pickAssemblyOf(m, id);
    if (a) once({ kind: 'assembly', id: a.id, ids: assemblyPickIds(m, a), rep: id });
  };
  for (const id of ids) {
    const g = topGroupOf(m, id);
    if (g) once({ kind: 'group', id: g, ids: leafMembers(m, g), rep: id });
    else if (pickAssemblyOf(m, id)) asm(id);
    else out.push({ kind: 'element', id, ids: [id], rep: id });
  }
  for (const id of ids) if (topGroupOf(m, id)) asm(id);
  for (const id of ids)
    if (topGroupOf(m, id) || pickAssemblyOf(m, id)) out.push({ kind: 'element', id, ids: [id], rep: id });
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
  if (c.kind === 'assembly') {
    const a = m.furnitureAssemblies[c.id];
    return `Nábytková sestava „${a ? `${a.mark} ${a.name}` : ''}“ (${elementsWord(c.ids.length)})`;
  }
  if (c.kind === 'group') {
    const g = m.groups[c.id];
    const name = (g && m.groupTypes[g.typeId]?.name) ?? 'Skupina';
    return `Skupina „${name}“ (${elementsWord(c.ids.length)})`;
  }
  const el = m.elements[c.id];
  if (el?.category === 'beam' && 'role' in el)
    return `Trám – ${(BEAM_ROLE_NAMES[el.role as keyof typeof BEAM_ROLE_NAMES] ?? el.role).toLowerCase()}`;
  if (el) return CATEGORY[el.category] ?? el.category;
  const o = m.openings[c.id];
  if (o) return openingName(m, o);
  if (m.rooms[c.id]) return 'Místnost';
  if (m.sections[c.id]) return 'Řez';
  if (m.worktops?.[c.id]) return 'Pracovní deska';
  const footing = m.footings[c.id];
  if (footing) return m.footingTypes[footing.typeId]?.shape === 'pad' ? 'Základová patka' : 'Základový pas';
  if (m.ceilings[c.id]) return 'Podhled';
  const cab = m.cabinets?.[c.id];
  if (cab) return `Skříň ${cab.mark}`;
  return 'Prvek';
}

/** Vybere kandidáta; toggle (Shift / Ctrl) ho přidá, nebo ubere, když je celý vybraný. */
export function pickCandidate(s: Session, c: Candidate, toggle: boolean) {
  if (!toggle) return selectIds(s, c.ids);
  const now = selectedIds(s);
  const all = c.ids.every((id) => now.includes(id));
  selectIds(s, all ? now.filter((id) => !c.ids.includes(id)) : [...now, ...c.ids], true);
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

  /** Tab: další kandidát (Shift+Tab = `back` předchozí); false = pod kurzorem není z čeho vybírat. */
  next(back = false): boolean {
    const n = this.list.length;
    if (n < 2) return false;
    this.i = (this.i + (back ? n - 1 : 1)) % n;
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

  /** Karta prvku po Tabu: zvýrazněný kandidát a pořadí; bez Tabu null (karta se chová jako dřív). */
  get card(): CycleCard | null {
    const c = this.current;
    if (!this.tabbed || !c) return null;
    return { id: c.rep, order: `${this.i + 1} / ${this.list.length} – Tab další` };
  }

  /**
   * Klik po Tabu: vybere zvýrazněného kandidáta; true = vybráno (další zpracování kliku se přeskočí).
   * Kandidát zůstane zvýrazněný i s kartou, dokud kurzor neodjede z prvků pod ním (Revit).
   */
  click(toggle: boolean): boolean {
    const c = this.current;
    if (!this.tabbed || !c) return false;
    pickCandidate(this.s, c, toggle);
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
