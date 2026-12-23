// Obsah projektu (koncepce rozhraní, část 4): záložky Projekt / Pohledy / Výkresy (výkresy V2);
// Export = PDF výkresů (přepínač export-pdf; vypnutý je záložka zašedlá).
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { ProjectTab } from './ProjectTab.tsx';
import { ViewsTab } from './ViewsTab.tsx';
import { SheetsTab } from './SheetsTab.tsx';
import { flag } from '../../flags.ts';
import { PdfExportPanel } from '../pdf-export/PdfExportPanel.tsx';

type Tab = 'project' | 'views' | 'sheets' | 'export';

function TabBody({ s, tab }: { s: Session; tab: Tab }) {
  if (tab === 'project') return <ProjectTab s={s} />;
  if (tab === 'views') return <ViewsTab s={s} />;
  return tab === 'sheets' ? <SheetsTab s={s} /> : <PdfExportPanel s={s} />;
}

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
          title="Výkresy (listy s razítkem) po složkách"
          aria-selected={tab === 'sheets'}
          onClick={() => setTab('sheets')}
        >
          Výkresy
        </button>
        <button
          role="tab"
          data-testid="ct-export"
          disabled={!flag('export-pdf')}
          title={flag('export-pdf') ? 'Export výkresů do PDF' : 'Export sad přijde s etapou 7'}
          aria-selected={tab === 'export'}
          onClick={() => setTab('export')}
        >
          Export
        </button>
      </nav>
      <TabBody s={s} tab={tab} />
    </div>
  );
}
