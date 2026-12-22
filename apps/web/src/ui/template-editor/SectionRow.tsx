// Řádek sekce levého panelu (schválená maketa var. A): ikona, název, souhrn a šipka; otevřená sekce má podklad.
import type { ComponentChildren } from 'preact';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

export function SectionRow(p: {
  icon: IconName;
  title: string;
  sum: string;
  /** Souhrn hlásí chybu (červeně). */
  bad?: boolean;
  open: boolean;
  testid: string;
  toggle: () => void;
  children: ComponentChildren;
}) {
  return (
    <section class={`tpl-sec${p.open ? ' open' : ''}`} data-testid={p.testid}>
      <button
        type="button"
        class="tpl-sr"
        aria-expanded={p.open}
        data-testid={`${p.testid}-row`}
        onClick={p.toggle}
      >
        <Icon name={p.icon} size={20} />
        <span>
          <b>{p.title}</b>
          <small class={p.bad ? 'bad' : ''} title={p.sum} data-testid={`${p.testid}-sum`}>
            {p.sum}
          </small>
        </span>
        <Icon name={p.open ? 'chevron-down' : 'chevron-right'} size={12} />
      </button>
      {p.open && <div class="tpl-so">{p.children}</div>}
    </section>
  );
}
