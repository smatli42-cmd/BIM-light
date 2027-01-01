// Panel rozhraní v malém DOM (tiny-dom.ts) pro testy ovládání: vykreslit, kliknout, zapsat hodnotu, přečíst text.
import { render, type ComponentChild } from 'preact';
import { act } from 'preact/test-utils';
import type { Id } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { byId, El, fire, ids, installDom } from './tiny-dom.ts';

/** Malý DOM a rozměry okna pro karty, které se umisťují na obrazovku (kit/Popover.tsx). */
export function installPanelDom() {
  installDom();
  const none = () => undefined;
  Object.assign(globalThis, { innerWidth: 1366, innerHeight: 768 });
  const media = { matches: false, addEventListener: none, removeEventListener: none };
  Object.assign(globalThis, { matchMedia: () => media });
  Object.assign(globalThis, {
    window: Object.assign(globalThis, { addEventListener: none, removeEventListener: none }),
  });
  Object.assign(El.prototype, { querySelectorAll: () => [], offsetHeight: 100 });
}

const read = (n: El): string => n.data + n.childNodes.map(read).join('');

export function panel(view: () => ComponentChild) {
  const root = new El('div');
  const show = () => (act(() => render(view(), root as never)), ids(root));
  show();
  const on = (id: string, type: string, extra = {}) => (act(() => fire(byId(root, id), type, extra)), show());
  return {
    root,
    show,
    el: (id: string) => byId(root, id),
    text: (id: string) => read(byId(root, id)),
    all: () => read(root),
    fire: on,
    click: (id: string) => on(id, 'click'),
    /** Výběr nebo pole s událostí change. */
    pick: (id: string, value: string) => ((byId(root, id).value = value), on(id, 'change')),
    /** Číselné pole NumberInput: zapíše opuštění pole. */
    type: (id: string, value: string) => ((byId(root, id).value = value), on(id, 'blur')),
  };
}

/** Příkaz, který v testu musí projít; vrátí první založený prvek. */
export function make(s: Session, name: string, params: unknown): Id {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created[0] as Id;
}
