// Obsah se seznamy podle schválené makety (docs/navrh-obsah.md, Projekt A a Pohledy A; přepínač obsah-seznam):
// záložky, jeden seznam s lištou nahoře a patičkou dole. Výkresy a Export zůstávají, jak jsou.
import { useMemo, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { PdfExportPanel } from '../pdf-export/PdfExportPanel.tsx';
import { SheetsTab } from '../content/SheetsTab.tsx';
import { ListMenu, type OpenMenu } from './menu.tsx';
import { ListPanel, type PanelTab } from './ListPanel.tsx';

const TABS: readonly (readonly [PanelTab, string, string?])[] = [
  ['project', 'Projekt'],
  ['views', 'Pohledy'],
  ['sheets', 'Výkresy', 'Výkresy (listy s razítkem) po složkách'],
  ['export', 'Export', 'Export výkresů do PDF'],
];

export function ContentLists({ s }: { s: Session }) {
  const [tab, setTab] = useState<PanelTab>('project');
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [query, setQuery] = useState('');
  const openMenu = useMemo(
    () => (m: OpenMenu, toggle: boolean) => setMenu((old) => (toggle && old?.anchor === m.anchor ? null : m)),
    [],
  );
  const list = tab === 'project' || tab === 'views';
  return (
    <div class="cl" data-testid="contents">
      <nav class="content-tabs" role="tablist">
        {TABS.map(([id, name, title]) => (
          <button
            key={id}
            role="tab"
            data-testid={`ct-${id}`}
            title={title}
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </nav>
      {list && (
        <ListPanel s={s} tab={tab} setTab={setTab} query={query} setQuery={setQuery} openMenu={openMenu} />
      )}
      {tab === 'sheets' && (
        <div class="cl-plain">
          <SheetsTab s={s} />
        </div>
      )}
      {tab === 'export' && (
        <div class="cl-plain">
          <PdfExportPanel s={s} />
        </div>
      )}
      {menu && <ListMenu menu={menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
