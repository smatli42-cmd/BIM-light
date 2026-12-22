// Výběr typu popisky s obrázkem: tlačítko jako pole a nabídka typů druhu (informační panel, smazání typu).
import type { LabelType } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../session/session.ts';
import { Chevron } from '../kit/Chevron.tsx';
import { MenuHead, MenuItem } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import { LabelThumb } from './LabelThumb.tsx';
import { listedTypes } from './texts.ts';

export function TypePick(p: {
  s: Session;
  value: LabelType;
  title?: string;
  sub: string;
  /** Typ, který v nabídce není (mazaný). */
  without?: string;
  /** Poznámka vpravo v řádku nabídky. */
  note?: (t: LabelType) => string;
  head?: string;
  testid: string;
  on: (t: LabelType) => void;
  /** Další položky pod typy. */
  children?: (close: () => void) => ComponentChildren;
}) {
  const types = listedTypes(p.s.model.display, p.value.target).filter((t) => t.id !== p.without);
  return (
    <Popover
      class="le-pick"
      panelClass="le-pick-menu"
      testid={p.testid}
      button={
        <>
          <LabelThumb s={p.s} type={p.value} />
          <span class="le-pick-text">
            <b>{p.title ?? p.value.name}</b>
            <small>{p.sub}</small>
          </span>
          <Chevron />
        </>
      }
    >
      {(close) => (
        <>
          {p.head && <MenuHead>{p.head}</MenuHead>}
          {types.map((t) => (
            <MenuItem
              key={t.id}
              class="le-pick-item"
              dataKey={t.id}
              icon={<LabelThumb s={p.s} type={t} />}
              label={t.name}
              shortcut={p.note?.(t)}
              checked={t.id === p.value.id}
              testid={`${p.testid}-${t.id}`}
              onClick={() => (close(), p.on(t))}
            />
          ))}
          {p.children?.(close)}
        </>
      )}
    </Popover>
  );
}
