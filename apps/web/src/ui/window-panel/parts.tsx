// Díly info panelu okna: hlava s miniaturou, řádek typu s miniaturou a nabídkou, sekce otevřená vždy jen jedna.
import type { WindowType } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import type { FieldRef } from '../field-picture/parts.tsx';
import { Fold } from '../field-picture/parts.tsx';
import type { PanelStore } from '../field-picture/panel-memory.ts';
import { MenuHead } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import type { IconName } from '../icons/paths.ts';
import { sizeText } from './pieces.ts';
import { thumb } from './views.ts';
import { svgHtml } from '../kit/svg-html.ts';

export const Pic = ({ svg, class: cls }: { svg: string; class: string }) => (
  <span class={cls} dangerouslySetInnerHTML={svgHtml(svg)} />
);

export function Head(p: { type: WindowType | null; title: string; children: ComponentChildren }) {
  return (
    <div class="fp-head">
      <Pic class="fp-head-pic wnp-pic" svg={p.type ? thumb(p.type, 40, 38) : ''} />
      <div>
        <h4 data-testid="infobox-title">{p.title}</h4>
        <small data-testid="infobox-sub">{p.children}</small>
      </div>
    </div>
  );
}

export interface TypeOption {
  /** Hodnota volby: typ projektu `t:id`, šablona `s:klíč`. */
  readonly value: string;
  readonly type: WindowType;
}
export interface TypeOptions {
  readonly head: string;
  readonly items: readonly TypeOption[];
}

const nameOf = (t: WindowType) => (t.mark ? `${t.mark} – ${t.name}` : t.name);

interface TypeFieldProps {
  readonly testid: string;
  readonly note?: string;
  /** Zvolená položka; null = vybrané kusy mají různé typy. */
  readonly value: string | null;
  readonly current: WindowType | null;
  readonly groups: readonly TypeOptions[];
  readonly onPick: (value: string) => void;
}

function TypeMenu(p: TypeFieldProps & { close: () => void }) {
  return (
    <div role="menu">
      {p.groups
        .filter((g) => g.items.length)
        .map((g) => (
          <section key={g.head}>
            <MenuHead>{g.head}</MenuHead>
            {g.items.map(({ value, type }) => (
              <button
                key={value}
                type="button"
                class="menu-item wnp-type-item"
                role="menuitemradio"
                aria-checked={value === p.value}
                data-testid={`${p.testid}-${type.mark || value.slice(2)}`}
                onClick={() => (p.close(), value !== p.value && p.onPick(value))}
              >
                <Pic class="wnp-thumb" svg={thumb(type, 30, 30)} />
                <span>
                  {nameOf(type)}
                  <small>{sizeText(type)}</small>
                </span>
              </button>
            ))}
          </section>
        ))}
    </div>
  );
}

/** Typ s miniaturou; nabídka: typy v projektu a šablony. */
export function TypeField(p: TypeFieldProps) {
  return (
    <div class="fp-stack">
      <span class="wnp-label">Typ{p.note && <small>{p.note}</small>}</span>
      <Popover
        class="fp-pick tall wnp-type"
        card
        beside=".fp-aside"
        panelClass="wnp-types"
        testid={p.testid}
        button={
          <>
            {p.current && <Pic class="wnp-thumb" svg={thumb(p.current, 30, 30)} />}
            <span>{p.current ? nameOf(p.current) : '— různé —'}</span>
          </>
        }
      >
        {(close) => <TypeMenu {...p} close={close} />}
      </Popover>
    </div>
  );
}

/** Skupina dlaždic s popiskem a poznámkou vpravo. */
export function TileRow(p: FieldRef & { label: string; note?: string; children: ComponentChildren }) {
  return (
    <div class="fp-tiles" data-k={p.k} data-v={p.v} role="group" aria-label={p.label}>
      <span class="fp-tiles-label wnp-label">
        {p.label}
        {p.note && <small>{p.note}</small>}
      </span>
      <div class="fp-tiles-grid" style={{ '--cols': 3 }}>
        {p.children}
      </div>
    </div>
  );
}

export interface PanelSection {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  readonly sum: string;
  readonly body: ComponentChildren;
}

/** Sekce panelu; otevřená je vždy nejvýš jedna (maketa: details se společným jménem). */
export function Sections({
  s,
  memory,
  list,
}: {
  s: Session;
  memory: PanelStore;
  list: readonly PanelSection[];
}) {
  const { open } = memory.get();
  const box = useRef<HTMLDivElement>(null);
  const [now] = open;
  // Zavřená sekce nad otevřenou obsah posune: hlava otevřené zůstane vidět.
  useLayoutEffect(() => {
    const head = box.current?.querySelector('[aria-expanded="true"]');
    const view = box.current?.parentElement;
    if (!head || !view) return;
    const over = head.getBoundingClientRect().top - view.getBoundingClientRect().top;
    if (over < 0) view.scrollTop += over;
  }, [now]);
  return (
    <div ref={box}>
      {list.map(({ body, ...x }) => {
        const on = open.includes(x.id);
        return (
          <Fold key={x.id} {...x} open={on} onToggle={() => (memory.only(on ? null : x.id), s.changed())}>
            {body}
          </Fold>
        );
      })}
    </div>
  );
}
