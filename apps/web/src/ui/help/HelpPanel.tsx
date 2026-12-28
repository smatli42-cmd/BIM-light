// Nápověda v pravém panelu (rozhodnutí 2026-11-30, návrh nápovědy 9 bod 1): čte se vedle výkresu a jde hned
// zkoušet. „Otevřít v okně“ otevře stejnou stránku v novém okně prohlížeče (druhý monitor).
import { createCoreRegistry } from '@bim-light/core';
import { helpBack, helpState, helpWindowUrl, openHelp } from '../../help/help-state.ts';
import type { Session } from '../../session/session.ts';
import { openSample } from '../samples/open.ts';
import { useSession } from '../use-session.ts';
import { HelpView } from './HelpView.tsx';
import type { HelpLinks } from './Markdown.tsx';
import type { ComponentChildren } from 'preact';

/** `home` = seznamy na úvodní stránce (Průvodní lekce a Kapitoly pravého panelu R6). */
export function HelpPanel({ s, home }: { s: Session; home?: (links: HelpLinks) => ComponentChildren }) {
  useSession(s);
  const st = helpState(s);
  return (
    <HelpView
      r={s.registry}
      page={st.page}
      anchor={st.anchor}
      home={home}
      canBack={st.back.length > 0}
      onBack={() => helpBack(s)}
      onWindow={() => window.open(helpWindowUrl(window.location.href, st.page), '_blank', 'noopener')}
      links={{ page: (t) => openHelp(s, t), sample: (k) => void openSample(s, k) }}
    />
  );
}

/** Samostatné okno nápovědy (`?napoveda=<id>&okno`): bez projektu, jen registr pro generované části. */
export function HelpWindow({ page }: { page: string }) {
  const go = (search: string) => window.location.assign(`${window.location.pathname}?${search}`);
  const back = () => window.history.back();
  return (
    <div class="help-window panel">
      <HelpView
        r={createCoreRegistry()}
        page={page.split('#')[0] ?? page}
        anchor={page.split('#')[1] ?? ''}
        canBack={window.history.length > 1}
        onBack={back}
        links={{
          page: (t) => go(`napoveda=${encodeURIComponent(t)}&okno`),
          sample: (k) => go(`ukazka=${k}`),
        }}
      />
    </div>
  );
}
