// Úvodní stránka Nápovědy v pravém panelu R6 (maketa: Průvodní lekce a Kapitoly). Kapitola se rozbalí na své
// stránky; lekce spustí totéž co okno Průvodní lekce (LessonsDialog.tsx).
import { useState } from 'preact/hooks';
import { pageSections, type HelpPage } from '../../help/pages.ts';
import { LESSONS, PLANNED } from '../../lessons/catalog.ts';
import { startLesson } from '../../lessons/runner.ts';
import type { Session } from '../../session/session.ts';
import type { HelpLinks } from '../help/Markdown.tsx';
import { Icon } from '../icons/Icon.tsx';
import { stepsText } from '../lessons/steps-text.ts';

function Chapter({ name, pages, links }: { name: string; pages: readonly HelpPage[]; links: HelpLinks }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        class="sd-row"
        aria-expanded={open}
        data-testid={`help-chapter-${name}`}
        onClick={() => setOpen(!open)}
      >
        <Icon name="book" size={16} />
        <span class="sd-name">{name}</span>
        <small>{pages.length}</small>
        <Icon name={open ? 'chevron-down' : 'chevron-right'} size={14} />
      </button>
      {open &&
        pages.map((p) => (
          <button
            key={p.id}
            type="button"
            class="sd-row sd-sub"
            data-testid={`help-page-${p.id}`}
            onClick={() => links.page(p.id)}
          >
            <span class="sd-name">{p.title}</span>
          </button>
        ))}
    </>
  );
}

export function HelpHome({ s, links }: { s: Session; links: HelpLinks }) {
  return (
    <div data-testid="help-home-lists">
      <h3 class="sd-th">Průvodní lekce</h3>
      {LESSONS.map((l) => (
        <button
          key={l.id}
          type="button"
          class="sd-row"
          title={l.description}
          data-testid={`lesson-${l.id}`}
          onClick={() => startLesson(s, l)}
        >
          <Icon name="help" size={16} />
          <span class="sd-name">{l.title}</span>
          <small>{stepsText(l.steps.length)}</small>
        </button>
      ))}
      {PLANNED.map((l) => (
        <button key={l.title} type="button" class="sd-row" disabled title={`Přibude ${l.when}.`}>
          <Icon name="help" size={16} />
          <span class="sd-name">{l.title}</span>
          <small>připravujeme</small>
        </button>
      ))}
      <h3 class="sd-th">Kapitoly</h3>
      {pageSections().map(([name, pages]) => (
        <Chapter key={name} name={name} pages={pages} links={links} />
      ))}
    </div>
  );
}
