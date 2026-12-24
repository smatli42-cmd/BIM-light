// Změny víc propojených instancí téže skupiny z jednoho příkazu (08-4) se provedou postupně, jako by je uživatel
// udělal po sobě: první se přenese do ostatních, na výsledek se použije druhá… Stejná změna ve všech
// instancích (hromadná změna výběru) se podruhé neprovádí; změní-li příkaz totéž různě, odmítne se.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mappedIds } from '../transform/relink-copies.ts';
import {
  deltaOf,
  json,
  recordsOf,
  refersTo,
  refuse,
  slotsOf,
  wholeContent,
  withoutDeltas,
  type Delta,
  type Edit,
  type Rec,
} from './instance-delta.ts';
import type { Group } from './types.ts';

type IdMap = ReadonlyMap<Id, Id>;
type Follow = (before: Model, after: Model) => Model;

/** Číslo kusu nábytku patří kusu, ne obsahu skupiny: zapíše se vždy, i když ho má každá instance jiné. */
const OWN_KEYS: ReadonlySet<string> = new Set(['mark', 'manualMark']);

/** Shodné hodnoty; čísla s tolerancí přenosu mezi instancemi (otočení). */
function near(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.01;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a === b;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => near(x[k], y[k]));
}

const nearRecord = (a: Rec, b: Rec) =>
  near({ ...a, id: '', mark: 0, manualMark: 0 }, { ...b, id: '', mark: 0, manualMark: 0 });

/**
 * Záznam rozložený na vlastnosti, které jde měnit nezávisle. Konce stěny a trámu jsou samostatné: posun jedné
 * stěny skupiny hne koncem sousední, její druhý konec smí měnit jiná instance.
 */
function flat(rec: Rec | undefined): Rec {
  if (!rec) return { id: '' };
  const path = rec['path'] as Record<string, unknown> | undefined;
  if (!path || typeof path !== 'object' || Array.isArray(path)) return rec;
  const { path: _, ...rest } = rec;
  return { ...rest, ...Object.fromEntries(Object.entries(path).map(([k, v]) => [`path.${k}`, v])) } as Rec;
}

function unflat(rec: Record<string, unknown>): Record<string, unknown> {
  const all = Object.entries(rec).filter(([, v]) => v !== undefined);
  const path = all.flatMap(([k, v]) => (k.startsWith('path.') ? [[k.slice(5), v]] : []));
  if (!path.length) return Object.fromEntries(all);
  const rest = Object.fromEntries(all.filter(([k]) => !k.startsWith('path.')));
  return { ...rest, path: Object.fromEntries(path) };
}

function keysOf(e: Edit): string[] {
  const [was, now] = [flat(e.was), flat(e.now)];
  return [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(
    (k) => json(was[k]) !== json(now[k]),
  );
}

/** Prvky instance `to` po přenosu z instance `from`: starý prvek → prvek na stejném místě obsahu. */
function successors(prev: Model, m: Model, from: Id, to: Id): Map<Id, Id> {
  const source = new Map([...slotsOf(prev, from)].map(([id, slot]) => [slot, id]));
  const now = slotsOf(m, from);
  const fresh = new Map([...slotsOf(m, to)].map(([id, slot]) => [slot, id]));
  const kept = new Set(fresh.values());
  const out = new Map<Id, Id>();
  for (const [id, slot] of slotsOf(prev, to)) {
    const next = fresh.get(now.get(source.get(slot) ?? '') ?? '');
    if (kept.has(id)) out.set(id, id);
    else if (next) out.set(id, next);
  }
  return out;
}

/** Co už dřívější změny udělaly na místech obsahu: místo → změněné vlastnosti, nebo smazáno. */
type Touched = Map<string, Set<string> | 'deleted'>;

function touch(done: Touched, d: Delta, slots: ReadonlyMap<Id, string>) {
  for (const e of d.edits) {
    const slot = slots.get(e.id);
    if (slot === undefined || !e.was) continue;
    const had = done.get(slot);
    if (!e.now) done.set(slot, 'deleted');
    else if (had !== 'deleted') done.set(slot, new Set([...(had ?? []), ...keysOf(e)]));
  }
}

class Replay {
  constructor(
    private m: Model,
    private readonly d: Delta,
    private map: IdMap,
    private readonly slots: ReadonlyMap<Id, string>,
    private readonly done: Touched,
  ) {}

  run(): Model {
    const start = this.m;
    // Nejdřív nové prvky (odkazují na ně změněné), nakonec mazání.
    for (const e of this.d.edits) if (!e.was) this.add(e);
    for (const e of this.d.edits) if (e.was && e.now) this.change(e, e.was, e.now);
    for (const e of this.d.edits) if (!e.now) this.remove(e);
    this.members();
    return this.m === start ? start : this.m;
  }

  private refuse(): never {
    refuse(this.m, this.d.was);
  }

  private put(part: Edit['part'], rec: Rec) {
    this.m = { ...this.m, [part]: { ...recordsOf(this.m, part), [rec.id]: rec } };
  }

  /** Prvek instance (nebo napojení jejích stěn) v současném modelu. */
  private find(e: Edit): Rec | undefined {
    const all = recordsOf(this.m, e.part);
    const direct = all[this.map.get(e.id) ?? e.id];
    if (direct || this.slots.has(e.id) || !e.was) return direct;
    const was = mappedIds(e.was, this.map);
    return Object.values(all).find((r) => nearRecord(r, was));
  }

  /** Hodnota s id prvků po přenosu; odkaz na prvek, který dřívější změna smazala, nejde provést. */
  private mapped<T>(value: T): T {
    const lost = new Set([...this.slots.keys()].filter((id) => !this.map.has(id)));
    if (refersTo(value, lost)) this.refuse();
    return mappedIds(value, this.map);
  }

  private add(e: Edit) {
    if (!e.now) return;
    const rec = this.mapped(e.now);
    const known = new Set(this.map.values());
    const pool =
      e.part === 'relations' ? Object.keys(this.m.relations) : [...wholeContent(this.m, this.d.group)];
    // Stejný nový prvek už přinesl přenos z první instance.
    const twin = pool
      .filter((id) => !known.has(id))
      .flatMap((id) => recordsOf(this.m, e.part)[id] ?? [])
      .find((r) => nearRecord(r, rec));
    if (twin) this.map = new Map([...this.map, [e.id, twin.id]]);
    else this.put(e.part, rec);
  }

  private change(e: Edit, was: Rec, now: Rec) {
    const slot = this.slots.get(e.id);
    const before = slot === undefined ? undefined : this.done.get(slot);
    const target = this.find(e);
    if (!target || before === 'deleted') return slot === undefined ? undefined : this.refuse();
    const next: Record<string, unknown> = { ...flat(target) };
    for (const k of keysOf({ ...e, was, now })) {
      const value = this.mapped(flat(now)[k]);
      if (near(next[k], value)) continue;
      if (before?.has(k) && !OWN_KEYS.has(k)) this.refuse();
      next[k] = value;
    }
    if (json(next) !== json(flat(target))) this.put(e.part, { ...unflat(next), id: target.id });
  }

  private remove(e: Edit) {
    const target = this.find(e);
    if (!target) return;
    const before = this.done.get(this.slots.get(e.id) ?? '');
    if (before && before !== 'deleted' && [...before].some((k) => !OWN_KEYS.has(k))) this.refuse();
    const { [target.id]: _, ...rest } = recordsOf(this.m, e.part);
    this.m = { ...this.m, [e.part]: rest };
  }

  /** Členové instance: smazaní pryč, noví na konec. */
  private members() {
    const g = this.m.groups[this.d.group];
    if (!g) return this.refuse();
    const { was, now } = this.d;
    const to = (id: Id) => this.map.get(id) ?? id;
    const out = new Set(was.memberIds.filter((id) => !now.memberIds.includes(id)).map(to));
    const added = now.memberIds.filter((id) => !was.memberIds.includes(id)).map(to);
    const kept = g.memberIds.filter((id) => !out.has(id));
    const memberIds = [...kept, ...added.filter((id) => !kept.includes(id))];
    const excluded = json(was.excluded) === json(now.excluded) ? g.excluded : now.excluded?.map(to);
    if (json(memberIds) === json(g.memberIds) && excluded === g.excluded) return;
    const { excluded: _, ...rest } = g;
    const next: Group = { ...rest, memberIds, ...(excluded ? { excluded } : {}) };
    this.m = { ...this.m, groups: { ...this.m.groups, [g.id]: next } };
  }
}

/** `raw` = model hned po příkazu, `sources` = instance, které změnil, `follow` = všechny navázané přepočty. */
export function followInTurn(before: Model, raw: Model, sources: readonly Group[], follow: Follow): Model {
  const [first, ...rest] = sources.map((g) => deltaOf(before, raw, g));
  if (!first) return follow(before, raw);
  const done: Touched = new Map();
  const slots = new Map(sources.map((g) => [g.id, slotsOf(before, g.id)]));
  let m = follow(before, withoutDeltas(before, raw, rest));
  let maps = new Map(rest.map((d) => [d.group, successors(before, m, first.group, d.group)]));
  touch(done, first, slots.get(first.group) ?? new Map());
  for (const d of rest) {
    const own = slots.get(d.group) ?? new Map<Id, string>();
    const next = new Replay(m, d, maps.get(d.group) ?? new Map(), own, done).run();
    touch(done, d, own);
    if (next === m) continue;
    const prev = m;
    m = follow(prev, next);
    maps = new Map(
      [...maps].map(([group, map]) => {
        const step = successors(prev, m, d.group, group);
        return [group, new Map([...map].flatMap(([a, b]) => (step.has(b) ? [[a, step.get(b) as Id]] : [])))];
      }),
    );
  }
  return m;
}
