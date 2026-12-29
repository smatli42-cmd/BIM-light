// Pole Editoru typů při psaní (kontrola editorů 2026-12-29): nesmysl se nezapíše a řekne proč, platná hodnota
// změní jen svůj typ a jedno Zpět ji vrátí.
import { buildSample, findSample, sequentialIds, type Model } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom } from '../../testing/panel.tsx';
import { El, fire, must } from '../../testing/tiny-dom.ts';
import { onNumberRefused } from '../kit/typed-number.ts';

const T = 'koncepce-rozhrani D / kontrola editorů';

installPanelDom();
class Nothing {
  observe() {}
  disconnect() {}
}
const style = {
  getPropertyValue: () => '',
  font: '12px Arial',
  fontSize: '12px',
  width: '600px',
  height: '400px',
};
const pads = { paddingLeft: '0', paddingTop: '0', paddingRight: '0', paddingBottom: '0' };
Object.assign(globalThis, {
  ...{ MutationObserver: Nothing, Element: El, HTMLElement: El, HTMLInputElement: El },
  getComputedStyle: () => ({ ...style, ...pads }),
});
Object.assign(El.prototype, {
  ...{ closest: () => null, querySelectorAll: () => [], scrollIntoView: () => {} },
  ...{ toggleAttribute: () => {}, blur: () => {} },
});

const { TypeEditorDialog } = await import('./TypeEditorDialog.tsx');
type Kind = import('./type-kinds.ts').Kind;
const { firstOf, KINDS } = await import('./type-kinds.ts');

const all = (n: El, ok: (e: El) => boolean): El[] => [
  ...(ok(n) ? [n] : []),
  ...n.childNodes.flatMap((c) => all(c, ok)),
];
const id = (e: El) => e.getAttribute('data-testid') ?? '';
const heads = (root: El) => all(root, (e) => /^fp-sec-.*-head$/.test(id(e)));

/** Okno Editoru typů na jednom typu s otevřenou sekcí. */
function editor(model: Model, typeId: string, section: number) {
  const s = new Session(model);
  const said: string[] = [];
  onNumberRefused((t) => said.push(t));
  const toast = s.toast.bind(s);
  s.toast = (...a) => (said.push(String(a[0])), toast(...a));
  s.typeEditor = typeId;
  const root = new El('div');
  const show = () => act(() => render(<TypeEditorDialog s={s} />, root as never));
  show();
  const head = heads(root)[section];
  if (head && head.getAttribute('aria-expanded') !== 'true') act(() => fire(head, 'click'));
  show();
  const fields = () =>
    all(root, (e) => (e as unknown as { localName: string }).localName === 'input' && /^\d/.test(e.value));
  const type = (testid: string, text: string) => {
    const f = must(all(root, (e) => id(e) === testid)[0]);
    f.value = text;
    for (const ev of ['input', 'change', 'blur']) act(() => fire(f, ev));
    show();
  };
  return {
    s,
    said,
    fields,
    type,
    sections: heads(root).length,
    close: () => act(() => render(null, root as never)),
  };
}

/** Tabulky modelu, ve kterých se něco změnilo, a kolik v nich položek. */
function changed(a: Model, b: Model): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, now] of Object.entries(b)) {
    const was = (a as unknown as Record<string, unknown>)[k];
    if (now === was || typeof now !== 'object' || !k.endsWith('Types')) continue;
    const [x, y] = [was as Record<string, unknown>, now as Record<string, unknown>];
    out[k] = Object.keys({ ...x, ...y }).filter((i) => JSON.stringify(x[i]) !== JSON.stringify(y[i])).length;
  }
  return out;
}

const model = buildSample(must(findSample('dum')), sequentialIds());
const footings = buildSample(must(findSample('zaklady-typy')), sequentialIds());

describe(`${T}: číselná pole Editoru typů`, () => {
  for (const [kind, name] of KINDS) {
    const m = kind === 'footings' ? footings : model;
    const typeId = firstOf(new Session(m), kind as Kind);
    if (!typeId || kind === 'appearances' || kind === 'materials') continue;
    it(`${T}: ${name} – nesmysl odmítne s důvodem, platné číslo změní jeden typ a jedno Zpět ho vrátí`, () => {
      const n = editor(m, typeId, 0);
      const sections = n.sections;
      n.close();
      for (let i = 0; i < Math.max(1, sections); i++) {
        const names = editor(m, typeId, i);
        const list = names.fields().map((f) => [id(f), f.value] as const);
        names.close();
        for (const [field, value] of list.filter(([f]) => f && !/name|description|concrete/.test(f))) {
          const e = editor(m, typeId, i);
          for (const bad of ['abc', '12x']) {
            e.said.length = 0;
            e.type(field, bad);
            expect(e.s.model, `${field}: „${bad}“`).toBe(m);
            expect(e.said.join(), `${field}: „${bad}“ řekne proč`).not.toBe('');
          }
          const now = Number(value.replace(/\s/g, '').replace(',', '.'));
          e.type(field, String(now < 10 ? now + 1 : now + 10));
          if (e.s.model === m) expect(e.said.join(), `${field}: odmítnutí řekne proč`).not.toBe('');
          else {
            for (const [table, count] of Object.entries(changed(m, e.s.model)))
              expect(count, `${field}: změněných typů v ${table}`).toBeLessThanOrEqual(1);
            expect(e.s.undo(), `${field}: Zpět`).toBeTruthy();
            expect(e.s.model, `${field}: jedno Zpět stačí`).toBe(m);
          }
          e.close();
        }
      }
    }, 60_000);
  }

  it(`${T}: velikost popisky mimo meze se neořízne potichu a prázdné pole není nejmenší velikost`, () => {
    const typeId = must(firstOf(new Session(model), 'labels'));
    for (const bad of ['', '-5', '99']) {
      const e = editor(model, typeId, 1);
      e.type('label-size', bad);
      expect(e.s.model, `„${bad}“`).toBe(model);
      expect(e.said.join(), `„${bad}“`).not.toBe('');
      e.close();
    }
  });
});
