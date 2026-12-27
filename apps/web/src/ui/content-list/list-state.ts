// Co si seznamy Obsahu pamatují v prohlížeči (navrh-obsah 2.4): sbalené a rozbalené skupiny obou záložek a dělení
// Pohledů. Stav okna, ne modelu: bez příkazu, bez Zpět a bez změny souboru projektu.
import type { Session } from '../../session/session.ts';
import { plainObject, readStored, writeStored, type StoredSpec } from '../../platform/stored.ts';
import { allItems, allKeys, pathTo, viewsWord, type ListGroup } from './types.ts';
import { DIVISIONS, type Division } from './view-items.ts';

export type ListTab = 'project' | 'views';

interface ListUi {
  readonly by: Division;
  /** „záložka.dělení.skupina“ → rozbalená; co tu není, má výchozí stav. */
  readonly open: Readonly<Record<string, boolean>>;
}

/** Kolik skupin si prohlížeč drží (klíče nesou id kusů všech otevřených projektů); nejstarší vypadnou. */
export const OPEN_MAX = 400;

const isDivision = (x: unknown): x is Division => DIVISIONS.some(([k]) => k === x);

export const LIST_UI: StoredSpec<ListUi> = {
  key: 'bim-light.contents',
  version: 1,
  fallback: () => ({ by: 'folder', open: {} }),
  parse: (data) => {
    const d = plainObject(data);
    const open = plainObject(d?.['open']);
    if (!d || !open || !isDivision(d['by'])) return undefined;
    const rows = Object.entries(open).filter((e): e is [string, boolean] => typeof e[1] === 'boolean');
    return { by: d['by'], open: Object.fromEntries(rows) };
  },
};

const states = new WeakMap<Session, ListUi>();

export function listUi(s: Session): ListUi {
  let ui = states.get(s);
  if (!ui) states.set(s, (ui = readStored(LIST_UI)));
  return ui;
}

function save(s: Session, ui: ListUi) {
  states.set(s, ui);
  writeStored(LIST_UI, ui);
  s.changed();
}

export const setDivision = (s: Session, by: Division) => save(s, { ...listUi(s), by });

/** Předpona klíčů: Pohledy si pamatují sbalení pro každé dělení zvlášť. */
export const scopeOf = (s: Session, tab: ListTab): string =>
  tab === 'project' ? 'project' : `views.${listUi(s).by}`;

/** Rozbalí nebo sbalí skupiny; naposledy změněné jsou v paměti poslední. */
export function setOpen(s: Session, scope: string, keys: readonly string[], on: boolean) {
  const ui = listUi(s);
  const names = keys.map((k) => `${scope}.${k}`);
  const rest = Object.entries(ui.open).filter(([k]) => !names.includes(k));
  const all = [...rest, ...names.map((k) => [k, on] as const)].slice(-OPEN_MAX);
  save(s, { ...ui, open: Object.fromEntries(all) });
}

/** Výchozí stav skupin při otevření seznamu. */
export interface Defaults {
  /** Krátký seznam: všechno rozbalené, není co schovávat. */
  readonly all: boolean;
  readonly keys: ReadonlySet<string>;
}

/** Do kolika řádků se seznam vejde celý. */
const SHORT = 20;

/** Dlouhý seznam ukáže Podlaží, kusy a skupinu s otevřeným pohledem; krátký všechno. */
export function defaultsFor(groups: readonly ListGroup[], openKey: string | null): Defaults {
  // Výkazů má i prázdný projekt přes patnáct, stojí dole a délku stromu neurčují.
  const rows = groups.reduce((n, g) => n + (g.key === 'schedules' ? 0 : allItems(g).length), 0);
  return {
    all: rows <= SHORT,
    keys: new Set(['storeys', 'pieces', ...(openKey ? pathTo(groups, openKey) : [])]),
  };
}

export const isOpen = (s: Session, scope: string, key: string, d: Defaults): boolean =>
  listUi(s).open[`${scope}.${key}`] ?? (d.all || d.keys.has(key));

/** Je rozbalená aspoň jedna skupina? (tlačítko Sbalit vše / Rozbalit vše) */
export const anyOpen = (s: Session, scope: string, groups: readonly ListGroup[], d: Defaults): boolean =>
  allKeys(groups).some((k) => isOpen(s, scope, k, d));

/** Bublina počtu: v Pohledech i kolik pohledů už je na výkresu. */
export function countTitle(g: ListGroup): string {
  const items = allItems(g);
  // Podlaží, výkazy a prázdná složka stav výkresů nemají.
  if (!items.some((x) => x.view)) return viewsWord(items.length);
  const done = items.filter((x) => x.view?.sheets.length).length;
  const state = !done
    ? 'nic na výkresu'
    : done === items.length
      ? 'vše na výkresech'
      : `na výkresu ${done} z ${items.length}`;
  return `${viewsWord(items.length)}, ${state}`;
}
