// Obsah nápovědy (návrh nápovědy, etapa N1): hledání, Zpět, Rozcestník, Otevřít v okně a stránka.
// Stejná komponenta je v panelu vpravo (HelpPanel) i v samostatném okně prohlížeče (HelpWindow).
import type { CommandRegistry } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { findPage, HOME_PAGE, searchPages } from '../../help/pages.ts';
import { IconButton } from '../icons/Icon.tsx';
import { CommandsList, ContentsList, KeysList, QueriesList } from './Generated.tsx';
import { BlockView, type HelpLinks } from './Markdown.tsx';

export interface HelpViewProps {
  r: CommandRegistry;
  page: string;
  anchor: string;
  links: HelpLinks;
  canBack: boolean;
  onBack: () => void;
  /** Otevřít stránku v samostatném okně (v samostatném okně chybí). */
  onWindow?: (() => void) | undefined;
  /** Seznamy nad textem úvodní stránky; nahradí v ní generovaný obsah. */
  home?: ((links: HelpLinks) => ComponentChildren) | undefined;
}

function Results({ q, links }: { q: string; links: HelpLinks }) {
  const found = searchPages(q);
  if (!found.length) return <p class="muted">Nic nenalezeno. Zkus jiné slovo, příkazy najde Ctrl+K.</p>;
  return (
    <ul class="help-results" data-testid="help-results">
      {found.map((p) => (
        <li key={p.id}>
          <a
            href={`?napoveda=${p.id}`}
            onClick={(e) => {
              e.preventDefault();
              links.page(p.id);
            }}
          >
            {p.title}
          </a>{' '}
          <span class="muted">{p.section}</span>
        </li>
      ))}
    </ul>
  );
}

function Page(props: HelpViewProps) {
  const page = findPage(props.page);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = props.anchor ? body.current?.querySelector(`#help-${props.anchor}`) : null;
    if (el) el.scrollIntoView({ block: 'start' });
    else body.current?.scrollTo?.(0, 0);
  }, [props.page, props.anchor]);
  if (!page) return <p class="muted">Stránka „{props.page}“ v nápovědě není.</p>;
  const gen = (what: string, args: readonly string[]) => {
    if (what === 'prikazy') return <CommandsList r={props.r} groups={args} />;
    if (what === 'dotazy') return <QueriesList r={props.r} />;
    if (what === 'klavesy') return <KeysList contexts={args} />;
    if (what === 'obsah' && props.home) return null;
    if (what === 'obsah') return <ContentsList links={props.links} />;
    return <p class="muted">Neznámá generovaná část „{what}“.</p>;
  };
  return (
    <div class="help-page" ref={body} data-testid={`help-page-body-${page.id}`}>
      {page.id === HOME_PAGE && props.home?.(props.links)}
      {!(page.id === HOME_PAGE && props.home) && <h2 class="help-title">{page.title}</h2>}
      {page.blocks.map((b, i) => (
        <BlockView key={i} b={b} links={props.links} renderGen={gen} />
      ))}
    </div>
  );
}

export function HelpView(props: HelpViewProps) {
  const [q, setQ] = useState('');
  const links: HelpLinks = {
    ...props.links,
    page: (t) => {
      setQ('');
      props.links.page(t);
    },
  };
  // Úvodní stránka pravého panelu R6 má místo tlačítek široké hledání; Zpět zůstane, když je kam.
  const atHome = !!props.home && props.page === HOME_PAGE;
  return (
    <div class="help" data-testid="help">
      <div class="help-bar">
        {(!atHome || props.canBack) && (
          <IconButton icon="undo" label="Zpět" disabled={!props.canBack} onClick={props.onBack} />
        )}
        {!atHome && (
          <IconButton
            icon="contents"
            label="Rozcestník"
            testid="help-home"
            onClick={() => links.page(HOME_PAGE)}
          />
        )}
        <input
          type="search"
          class="help-search"
          placeholder={props.home ? 'Hledat v nápovědě…' : 'Hledat v nápovědě'}
          aria-label="Hledat v nápovědě"
          data-testid="help-search"
          value={q}
          onInput={(e) => setQ(e.currentTarget.value)}
          onKeyDown={(e) => e.stopPropagation()}
        />
        {props.onWindow && (
          <IconButton
            icon="fullscreen"
            label="Otevřít v okně"
            testid="help-window"
            onClick={props.onWindow}
          />
        )}
      </div>
      {q.trim() ? <Results q={q} links={links} /> : <Page {...props} links={links} />}
    </div>
  );
}
