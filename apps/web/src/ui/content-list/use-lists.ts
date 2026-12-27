// Data obou seznamů Obsahu pro současný model, záložku, dělení, filtr a hledání. Řádky se počítají znovu jen při
// změně modelu, ne při každém překreslení programu (dlouhý projekt).
import { useMemo } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { defaultsFor, listUi, scopeOf, type Defaults, type ListTab } from './list-state.ts';
import { projectGroups } from './project-items.ts';
import { searchGroups } from './search.ts';
import { allItems, type ListGroup, type ListItem } from './types.ts';
import { divideViews, filterViews, viewItems, type ViewFilter } from './view-items.ts';

export interface Lists {
  /** Skupiny otevřené záložky po filtru a hledání. */
  readonly shown: readonly ListGroup[];
  /** Skupiny záložek celé: pro rozbalení, Sbalit vše a hledání otevřeného pohledu. */
  readonly whole: Readonly<Record<ListTab, readonly ListGroup[]>>;
  /** Kolik řádků vyhoví hledání v druhé záložce. */
  readonly elsewhere: number;
  readonly keys: ReadonlySet<string>;
  readonly scope: string;
  readonly defaults: Defaults;
}

const rowsOf = (groups: readonly ListGroup[]): ListItem[] => groups.flatMap(allItems);

export function useLists(
  s: Session,
  p: { tab: ListTab; query: string; filter: ViewFilter; openKey: string },
): Lists {
  const { model, storeyId } = s;
  const { tab, query, filter } = p;
  const { by } = listUi(s);
  const project = useMemo(() => projectGroups(model, storeyId), [model, storeyId]);
  const views = useMemo(() => viewItems(model), [model]);
  const divided = useMemo(() => divideViews(model, views, by), [model, views, by]);
  const whole = useMemo(() => ({ project, views: divided }), [project, divided]);
  const shown = useMemo(() => {
    const base =
      tab === 'project'
        ? project
        : divideViews(model, filterViews(views, filter), by, filter.free || filter.set !== null);
    return searchGroups(model, base, query);
  }, [whole, tab, query, filter]);
  const elsewhere = useMemo(() => {
    if (!query.trim()) return 0;
    const other = tab === 'project' ? divideViews(model, views, 'sort') : project;
    return rowsOf(searchGroups(model, other, query)).length;
  }, [whole, tab, query]);
  const keys = useMemo(() => new Set([...rowsOf(project), ...views].map((x) => x.key)), [project, views]);
  const scope = scopeOf(s, tab);
  // Výchozí rozbalení platí od otevření seznamu; pozdější přepínání oken ho nemění.
  const defaults = useMemo(() => defaultsFor(whole[tab], p.openKey), [scope, model.project.id]);
  return { shown, whole, elsewhere, keys, scope, defaults };
}
