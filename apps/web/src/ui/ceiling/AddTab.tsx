// Karta Přidat (docs/navrh-podhledy, stavy #rovny a #uroven): úrovně, tvary hran a ukončení u stěny obrázkem. Bez
// výběru se tvar hrany „nabije“ a dá ho klik do výkresu, u otevřené úrovně platí hned pro celou hranu dokola.
import { CEILING_EDGE_KINDS, CEILING_WALL_KINDS, type Ceiling, type CeilingSummary } from '@bim-light/core';
import { armedEdge, pickEdgeTile } from '../../interaction/tools/select/edge-arm.ts';
import { ceilingTab, setCeilingTab, type CeilingTab } from '../../session/ceiling-tab.ts';
import type { Session } from '../../session/session.ts';
import { Tabs } from '../cabinet-menu/parts.tsx';
import { KindTiles } from './EdgePage.tsx';
import { AddFixture } from './FixtureTiles.tsx';
import { AddLevel } from './Levels.tsx';

interface Q {
  readonly s: Session;
  readonly c: Ceiling;
  readonly sum: CeilingSummary;
}

const TABS: readonly (readonly [CeilingTab, string])[] = [
  ['add', 'Přidat'],
  ['set', 'Nastavit'],
];

export const TabBar = ({ s }: { s: Session }) => (
  <div class="cl-karty">
    <Tabs
      testid="ceiling-tab"
      label="Co s podhledem"
      value={ceilingTab(s)}
      items={TABS}
      on={(tab) => setCeilingTab(s, tab)}
    />
  </div>
);

export function AddToWhole(q: Q) {
  const armed = armedEdge(q.s);
  return (
    <div class="cm-in" data-testid="ceiling-add">
      <AddLevel {...q} title="Úrovně" />
      {/* Nad tvary hran: řada bodovek je častější a pod nimi by se k ní muselo rolovat. */}
      <AddFixture s={q.s} c={q.c} />
      <KindTiles
        title="Hrana mezi výškami"
        kinds={CEILING_EDGE_KINDS}
        value={armed}
        on={(kind) => pickEdgeTile(q.s, q.c.id, kind)}
      />
      <KindTiles
        title="U stěny"
        kinds={CEILING_WALL_KINDS}
        value={armed}
        on={(kind) => pickEdgeTile(q.s, q.c.id, kind)}
      />
    </div>
  );
}
