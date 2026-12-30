// Podhled popsaný po řádcích (maketa podhledů, stav #ai, tabulka Návrh): výška, úrovně s rozměrem a tvarem hrany,
// ukončení u stěn a zařízení. Totéž ukazuje stránka Popsat slovy a vrací příkaz ceiling.compose.
import { fixturePlace, fixtures } from '../ceiling-fixture/place.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { edgeRows, wallRows, type EdgeSummary } from './edge-rows.ts';
import type { CeilingEdgeType } from './edge-types.ts';
import type { CeilingSolved } from './solve.ts';
import { ceilingSummary, type LevelSummary } from './summary.ts';

export interface DesignRow {
  readonly name: string;
  /** Rozměr, tvar hrany nebo místo; může chybět. */
  readonly note: string;
  readonly value: string;
}

const num = (v: number) =>
  Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, ' ');
const mm = (v: number) => `${num(v)} mm`;

/** Hrany, které k úrovni patří: k vyšším sousedům, u úrovně výš než okolí všechny kolem ní. */
export function ownEdges(rows: readonly EdgeSummary[], levelId: Id): EdgeSummary[] {
  const down = rows.filter((e) => e.lower.id === levelId);
  return down.length ? down : rows.filter((e) => e.upper?.id === levelId);
}

/** Tvar hrany, který má úroveň po celém obvodu, nebo první z nich; null = rovné čelo nebo bez hrany. */
export function levelEdge(rows: readonly EdgeSummary[], levelId: Id): CeilingEdgeType | null {
  return ownEdges(rows, levelId).find((e) => e.type.kind !== 'straight')?.type ?? null;
}

const lower = (name: string) => (/^\p{Lu}\p{Ll}/u.test(name) ? name[0]?.toLowerCase() + name.slice(1) : name);

function levelRow(l: LevelSummary, edge: CeilingEdgeType | null): DesignRow {
  const size = l.band !== undefined ? mm(l.band) : l.box ? `${num(l.box.width)} × ${num(l.box.depth)}` : '';
  const note = [size, edge && lower(edge.name)].filter(Boolean).join(', ');
  return { name: l.name, note, value: mm(l.clearHeight) };
}

/** Ukončení u stěn kromě zatmeleného, stejné druhy dohromady. */
function wallDesign(m: Model, s: CeilingSolved): DesignRow[] {
  const all = wallRows(m, s);
  const kinds = new Map<Id, CeilingEdgeType>();
  for (const w of all) if (w.type.kind !== 'fixed') kinds.set(w.type.id, w.type);
  return [...kinds.values()].map((t) => {
    const own = all.filter((w) => w.type.id === t.id);
    const facing = own.map((w) => w.facing).join(', ');
    const note =
      own.length === all.length
        ? 'u všech stěn'
        : own.every((w) => w.windows)
          ? 'u oken'
          : `${own.length > 1 ? 'stěny' : 'stěna'} ${facing}`;
    return { name: t.name, note, value: t.width === undefined ? '' : mm(t.width) };
  });
}

/** Zařízení v podhledu po druzích. */
function fixtureDesign(m: Model, s: CeilingSolved): DesignRow[] {
  const count = new Map<string, number>();
  for (const f of fixtures(m))
    if (fixturePlace(m, f).ceilingId === s.ceiling.id)
      count.set(f.type.name, (count.get(f.type.name) ?? 0) + 1);
  return [...count].map(([name, n]) => ({ name, note: '', value: `${n} ks` }));
}

export function ceilingDesign(m: Model, s: CeilingSolved): DesignRow[] {
  const rows = edgeRows(m, s);
  const [base, ...levels] = ceilingSummary(m, s).levels;
  return [
    ...(base
      ? [
          {
            name: s.ceiling.attic?.ridge ? 'Výška v hřebeni' : 'Základní výška',
            note: '',
            value: mm(base.clearHeight),
          },
        ]
      : []),
    ...levels.map((l) => levelRow(l, levelEdge(rows, l.id))),
    ...wallDesign(m, s),
    ...fixtureDesign(m, s),
  ];
}
