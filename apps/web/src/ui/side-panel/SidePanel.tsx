// Pravý panel po revizi R6 (docs/STAV-pravy-panel.md, ?flags=rozhrani-sekce): lišta šesti sekcí s názvy a panel
// otevřené sekce. Na malém okně panel vyjíždí přes výkres, nebo stojí vedle něj (volba v Nastavení ▾ › Program
// i tlačítkem v hlavičce); na velkém okně je vedle výkresu vždy.
import type { Session } from '../../session/session.ts';
import {
  closeSide,
  setPanelMode,
  sidePanel,
  toggleSide,
  type SideSection,
} from '../../session/side-panel.ts';
import { AiPanel } from '../ai/AiPanel.tsx';
import { ContentLists } from '../content-list/ContentLists.tsx';
import { Guard } from '../guard/Guard.tsx';
import { HelpPanel } from '../help/HelpPanel.tsx';
import { Icon, IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { Splitter } from '../layout/Splitter.tsx';
import { LayersPanel } from '../LayersPanel.tsx';
import { ProjectInfoPanel } from '../project-info/ProjectInfoPanel.tsx';
import { useSession } from '../use-session.ts';
import { HelpHome } from './HelpHome.tsx';
import { Library } from './library/Library.tsx';
import { useAutoClose, useNarrow, useRequests } from './use-side-panel.ts';

/** Sekce v pořadí makety: klíč, ikona, název v liště a nadpis panelu, když je delší. */
const SECTIONS: readonly (readonly [SideSection, IconName, string, string?])[] = [
  ['contents', 'contents', 'Obsah'],
  ['layers', 'layers', 'Vrstvy'],
  ['library', 'materials', 'Knihovna'],
  ['info', 'project-info', 'Údaje', 'Údaje o projektu'],
  ['ai', 'ai', 'AI'],
  ['help', 'book', 'Nápověda'],
];

/** Panel na malém okně: jedno tlačítko přepíná vyjíždění a místo vedle výkresu. */
function PinButton({ s, beside }: { s: Session; beside: boolean }) {
  return (
    <IconButton
      icon="layout-two"
      label={beside ? 'Nechat vyjíždět přes výkres' : 'Nechat vedle výkresu'}
      testid="panel-pin"
      pressed={beside}
      onClick={() => setPanelMode(s, beside ? 'slide' : 'beside')}
    />
  );
}

/** Obsah otevřené sekce. */
function Body({ s, open }: { s: Session; open: SideSection }) {
  const name = SECTIONS.find((x) => x[0] === open)?.[2] ?? '';
  return (
    <Guard key={open} name={name}>
      {open === 'contents' && <ContentLists s={s} />}
      {open === 'layers' && <LayersPanel s={s} comboOnTop />}
      {open === 'library' && <Library s={s} />}
      {open === 'info' && <ProjectInfoPanel s={s} />}
      {open === 'ai' && <AiPanel s={s} />}
      {open === 'help' && <HelpPanel s={s} home={(links) => <HelpHome s={s} links={links} />} />}
    </Guard>
  );
}

function Strip({ s, open }: { s: Session; open: SideSection | null }) {
  return (
    <nav class="sections sd-strip" aria-label="Panely">
      {SECTIONS.map(([id, icon, label, title]) => (
        <button
          key={id}
          type="button"
          class="sd-tab"
          data-testid={`tab-${id}`}
          title={title}
          aria-pressed={open === id}
          onClick={() => toggleSide(s, id)}
        >
          <Icon name={icon} size={19} />
          {label}
        </button>
      ))}
    </nav>
  );
}

export function SidePanel({ s }: { s: Session }) {
  useSession(s);
  const narrow = useNarrow();
  const slides = narrow && sidePanel(s).mode === 'slide';
  useRequests(s, slides);
  const { open, taken } = sidePanel(s);
  const over = slides && open !== null;
  const hold = useAutoClose(s, over);
  const section = SECTIONS.find((x) => x[0] === open);
  return (
    <>
      {open && section && (
        <div
          class={over ? 'sd-wrap sd-over' : 'sd-wrap'}
          onDblClickCapture={hold}
          onPointerLeave={() => over && taken && closeSide(s)}
        >
          <Splitter panel="side" dir={-1} />
          <aside
            class={`content panel sd-side${open === 'contents' ? ' cl-panel' : ''}`}
            data-testid="panel"
            data-over={over}
          >
            <div class="content-head sd-head">
              <h2 class="content-title">{section[3] ?? section[2]}</h2>
              {narrow && <PinButton s={s} beside={!slides} />}
              <IconButton
                icon="close"
                label="Skrýt panel"
                testid="panel-close"
                onClick={() => closeSide(s)}
              />
            </div>
            <Body s={s} open={open} />
          </aside>
        </div>
      )}
      <Strip s={s} open={open} />
    </>
  );
}
