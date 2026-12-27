// Rychlé skládání skříně klikem na ikonu (pokyn uživatele 2026-12-27): jeden krok přidá, nebo ubere právě jednu věc
// a zbylé rozmístí rovnoměrně. Příčky, pevné police a spáry v čele řeší řada (inside-row.ts), nastavitelné a výsuvné
// police a tyče obsah přihrádky. Ukládá příkaz cabinet.stepInside; vložení na místo pod myší je inside-plan.ts.
import { nodeAt, replaceAt } from '../panel-grid/edit.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { barOfBoard } from './double.ts';
import type { RowKind } from './inside-equal.ts';
import { addRails } from './inside-rails.ts';
import { addToRow, rowCells, rowPlaces, takeFromRow } from './inside-row.ts';
import { handProblem } from './hand-boards.ts';
import { freeShelves, shelvesIn } from './inside-shelves.ts';
import { withTree } from './inside-split.ts';
import { INSIDE_NAMES } from './inside-types.ts';
import { cabinetRails, isRailId, nextRailId, railPath } from './rails.ts';
import { laidSpaces, spaceKey, spacesOf } from './spaces.ts';
import type { Cabinet, CabinetSpace } from './types.ts';

export const STEP_NAMES = {
  divider: INSIDE_NAMES.divider,
  fixedShelf: INSIDE_NAMES.fixedShelf,
  frontSplit: 'Rozdělené čelo',
  shelf: INSIDE_NAMES.shelf,
  pullout: INSIDE_NAMES.pullout,
  rail: INSIDE_NAMES.rail,
  railPair: INSIDE_NAMES.railPair,
  railPullout: INSIDE_NAMES.railPullout,
} as const;
export type StepKind = keyof typeof STEP_NAMES;
export const STEP_KINDS = Object.keys(STEP_NAMES) as readonly StepKind[];

const ROWS: Readonly<Partial<Record<StepKind, RowKind>>> = {
  divider: { dir: 'cols', front: false },
  fixedShelf: { dir: 'rows', front: false },
  frontSplit: { dir: 'rows', front: true },
};

export interface StepIn {
  readonly kind: StepKind;
  readonly path: GridPath;
  /** true = ubrat jednu. */
  readonly remove?: boolean | undefined;
  /** Stojí v přihrádce spotřebič? Taková se při ubírání vynechá, dokud je jiná. */
  readonly busy?: ((path: GridPath) => boolean) | undefined;
}

export interface Stepped {
  readonly cabinet: Cabinet;
  /** Nové cesty přihrádek po ubrání desky (spotřebiče v nich); chybí = cesty se nezměnily. */
  readonly moves?: ReadonlyMap<string, GridPath>;
}

const panelAt = (c: Cabinet, path: GridPath) => nodeAt<CabinetSpace>(spacesOf(c), path) as CabinetSpace;
const setPanel = (c: Cabinet, path: GridPath, next: CabinetSpace) =>
  replaceAt<CabinetSpace>(spacesOf(c), path, () => next);

/** Bez cest, které leží uvnitř jiné cesty, a bez opakování. */
const outer = (all: readonly GridPath[]) =>
  all.filter(
    (p, i) =>
      all.findIndex((q) => spaceKey(q) === spaceKey(p)) === i &&
      !all.some((q) => q.length < p.length && q.every((v, k) => p[k] === v)),
  );

/** Místa, na která krok působí: u desek celé řady, jinak všechny přihrádky pod vybranými cestami. */
export function stepPlaces(c: Cabinet, kind: StepKind, paths: readonly GridPath[]): GridPath[] {
  // Bez druhu řady se dojde až k jednotlivým přihrádkám.
  const row = ROWS[kind];
  const tree = spacesOf(c);
  const cells = (p: GridPath): GridPath[] => {
    const n = nodeAt<CabinetSpace>(tree, p);
    return n.kind === 'panel' ? [p] : n.children.flatMap((_, i) => cells([...p, i]));
  };
  return outer(paths).flatMap((p) => (row ? rowPlaces(nodeAt<CabinetSpace>(tree, p), p, row) : cells(p)));
}

/** Kolik z `n` polic přihrádky je smazaných rukou (nejsou vidět, počítat se nemají). */
const removedOf = (c: Cabinet, kind: 'shelf' | 'pullout', path: GridPath, n: number) =>
  Array.from({ length: n }, (_, i) => `${kind}:${spaceKey(path)}:${i}`).filter((g) => c.removed?.includes(g))
    .length;

/** Kolik věcí daného druhu na místě je (příček v řadě, polic v přihrádce, tyčí). */
export function stepCount(c: Cabinet, kind: StepKind, path: GridPath): number {
  const row = ROWS[kind];
  if (row) return rowCells(nodeAt<CabinetSpace>(spacesOf(c), path), path, row).length - 1;
  const s = panelAt(c, path);
  if (kind === 'shelf') return s.shelves - removedOf(c, 'shelf', path, s.shelves);
  if (kind === 'pullout') return (s.pullOuts ?? 0) - removedOf(c, 'pullout', path, s.pullOuts ?? 0);
  return s.rails?.filter((r) => (r.kind === 'pullout') === (kind === 'railPullout')).length ?? 0;
}

/** Nastavitelná nebo výsuvná police: o jednu víc nebo míň, všechny police přihrádky rovnoměrně. */
function stepShelf(c: Cabinet, path: GridPath, pull: boolean, by: 1 | -1): Stepped | string {
  const s = panelAt(c, path);
  if (s.front === 'drawers' && by > 0) return 'V přihrádce jsou zásuvky – police do ní nejde';
  const why = handProblem(c, shelvesIn(c, path), 'z');
  if (why) return why;
  const n = stepCount(c, pull ? 'pullout' : 'shelf', path) + by;
  const next = pull ? { ...s, pullOuts: n } : { ...s, shelves: n };
  const gen = `${pull ? 'pullout' : 'shelf'}:${spaceKey(path)}:`;
  const cabinet = withTree(
    freeShelves(c, path),
    setPanel(c, path, next),
    c.removed?.filter((g) => !g.startsWith(gen)),
  );
  return typeof cabinet === 'string' ? cabinet : { cabinet };
}

function addRail(c: Cabinet, path: GridPath, kind: 'rail' | 'railPair' | 'railPullout'): Stepped | string {
  const laid = laidSpaces(c).spaces.find((x) => spaceKey(x.path) === spaceKey(path));
  if (!laid) return 'Tady není přihrádka skříně';
  const { rect: r, panel: s } = laid;
  if (kind !== 'rail') return addRails(c, laid, kind, { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
  if (stepCount(c, 'rail', path)) return 'Šatní tyč už tu je – druhou dá Dvě tyče nad sebou';
  // Bez výšky visí pod horní deskou i po změně skříně.
  const rails = [...(s.rails ?? []), { id: nextRailId(s.rails ?? []), kind: 'fixed' as const }];
  const cabinet = { ...c, spaces: setPanel(c, path, { ...s, rails }) };
  const drawn = cabinetRails(cabinet).length > cabinetRails(c).length;
  return drawn ? { cabinet } : 'Tyč se do téhle přihrádky nevejde';
}

function takeRail(c: Cabinet, path: GridPath, pull: boolean): Stepped {
  const { rails = [], ...bare } = panelAt(c, path);
  const last = rails.filter((r) => (r.kind === 'pullout') === pull).at(-1);
  const left = rails.filter((r) => r !== last);
  return { cabinet: { ...c, spaces: setPanel(c, path, left.length ? { ...bare, rails: left } : bare) } };
}

/** Jeden krok na jednom místě ze stepPlaces; text = proč to nejde. */
export function stepInside(c: Cabinet, i: StepIn): Stepped | string {
  const { kind, path } = i;
  if (i.remove && !stepCount(c, kind, path)) return `${STEP_NAMES[kind]}: tady už není co ubrat`;
  const row = ROWS[kind];
  if (row) {
    if (row.front && c.sliding) return 'Skříň má posuvné dveře – jejich čelo se takhle nedělí';
    if (row.front && c.fronts)
      return 'Čela jsou nezávislá na přihrádkách – rozdělí je Dělení čel (cabinet.splitFront)';
    if (i.remove) return takeFromRow(c, path, row, i.busy ?? (() => false)) ?? 'Tady už není co ubrat';
    const cabinet = addToRow(c, path, row);
    return typeof cabinet === 'string' ? cabinet : { cabinet };
  }
  if (kind === 'shelf' || kind === 'pullout')
    return stepShelf(c, path, kind === 'pullout', i.remove ? -1 : 1);
  return i.remove
    ? takeRail(c, path, kind === 'railPullout')
    : addRail(c, path, kind as 'rail' | 'railPair' | 'railPullout');
}

/** Přihrádka nebo řada, ke které patří dílec nebo tyč `id`; null = dílec k žádné nepatří (bok, záda, volná deska). */
export function placeOfPick(c: Cabinet, id: string, kind: StepKind): GridPath | null {
  if (isRailId(id)) return railPath(id);
  const bar = barOfBoard(c, id);
  const gen = c.boards.find((b) => b.id === id)?.gen ?? '';
  if (bar) {
    // Pod pevnou polici jde tyč nebo police, řadu mění jen další deska.
    const n = nodeAt<CabinetSpace>(spacesOf(c), bar.path);
    const under = !ROWS[kind] && n.kind === 'split' && n.dir === 'rows';
    return under ? [...bar.path, Number(/^bar:[^:]+:(\d+)/.exec(gen)?.[1] ?? 0) + 1] : bar.path;
  }
  const key = /^(?:shelf|pullout|front|drawer):([^:]+):/.exec(gen)?.[1];
  if (!key) return null;
  return key === 'r' ? [] : key.split('.').map(Number);
}
