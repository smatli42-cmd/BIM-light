// Obsah projektu (koncepce rozhraní, část 4): záložky Projekt / Pohledy / Výkresy (výkresy V2, za
// ?flags=vykresy; bez přepínače zašedlá); Export přijde později (je vidět zašedlý, aby bylo jasné, kam patří).
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { ProjectTab } from './ProjectTab.tsx';
import { ViewsTab } from './ViewsTab.tsx';
import { SheetsTab } from './SheetsTab.tsx';
import { flag } from '../../flags.ts';

type Tab = 'project' | 'views' | 'sheets';

export function Contents({ s }: { s: Session }) {
  const [tab, setTab] = useState<Tab>('project');
  return (
    <div data-testid="contents">
      <nav class="content-tabs" role="tablist">
        <button
          role="tab"
          data-testid="ct-project"
          aria-selected={tab === 'project'}
          onClick={() => setTab('project')}
        >
          Projekt
        </button>
        <button
          role="tab"
          data-testid="ct-views"
          aria-selected={tab === 'views'}
          onClick={() => setTab('views')}
        >
          Pohledy
        </button>
        <button
          role="tab"
          data-testid="ct-sheets"
          disabled={!flag('vykresy')}
          title={flag('vykresy') ? 'Výkresy (listy s razítkem) po složkách' : 'Výkresy přijdou s etapou 7'}
          aria-selected={tab === 'sheets'}
          onClick={() => setTab('sheets')}
        >
          Výkresy
        </button>
        <button role="tab" disabled title="Export sad přijde s etapou 7">
          Export
        </button>
      </nav>
      {tab === 'project' ? <ProjectTab s={s} /> : tab === 'views' ? <ViewsTab s={s} /> : <SheetsTab s={s} />}
    </div>
  );
}
