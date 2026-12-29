// Kontrola panelu 2026-12-29: jedna obecná zkouška všech polí info boxu nad prvky ukázek. Nesmysl se nezapíše a pole
// řekne proč, opuštění nedotčeného pole model nemění a každá změna je jeden krok Zpět.
import { buildSample, SAMPLES, sequentialIds, type Model } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import type { PickKey } from '../../session/selection.ts';
import { Session } from '../../session/session.ts';
import { installPanelDom } from '../../testing/panel.tsx';
import { El, fire } from '../../testing/tiny-dom.ts';
import { onNumberRefused } from '../kit/typed-number.ts';

installPanelDom();
const { InfoContent } = await import('./InfoContent.tsx');

/** Druh výběru a kde v modelu jsou jeho prvky. */
const POOLS: readonly (readonly [PickKey, keyof Model])[] = [
  ['wallIds', 'elements'],
  ['slabIds', 'elements'],
  ['openingIds', 'openings'],
  ['roomIds', 'rooms'],
  ['stairIds', 'stairs'],
  ['railingIds', 'railings'],
  ['cabinetIds', 'cabinets'],
  ['itemIds', 'items'],
  ['footingIds', 'footings'],
  ['electroIds', 'electroElements'],
  ['drainIds', 'drains'],
  ['dimensionIds', 'dimensions'],
  ['planLevelDimIds', 'planLevelDims'],
];

interface Field {
  readonly el: El;
  readonly id: string;
}

const attr = (el: El, name: string) => el.getAttribute(name);

/** Textová a číselná pole panelu, každé pod svým data-testid. */
function fieldsOf(n: El): Field[] {
  const id = n.localName === 'input' ? attr(n, 'data-testid') : null;
  const type = attr(n, 'type') ?? 'text';
  const own = id && /^(text|number)$/.test(type) ? [{ el: n, id }] : [];
  return [...own, ...n.childNodes.flatMap(fieldsOf)];
}

const isNumber = (text: string) => /^[-−]?[\d\s]+(,\d+)?$/.test(text);

/** Panel jednoho vybraného prvku a hlášky, které při zápisu ukázal. */
function open(model: Model, key: PickKey, id: string) {
  const s = new Session(model);
  const said: string[] = [];
  const toast = s.toast.bind(s);
  s.toast = (text, kind, action) => (said.push(text), toast(text, kind, action));
  onNumberRefused((text) => s.toast(text, 'bad'));
  const root = new El('div');
  s.selection.only(key, [id]);
  const show = () => act(() => render(<InfoContent s={s} />, root as never));
  show();
  const write = (field: string, text: string | null) => {
    const el = fieldsOf(root).find((f) => f.id === field)?.el;
    if (!el) return;
    if (text !== null) {
      const bad = attr(el, 'type') === 'number' && !Number.isFinite(Number(text));
      el.badInput = bad;
      el.value = bad ? '' : text;
      for (const e of ['input', 'change']) act(() => fire(el, e));
    }
    act(() => fire(el, 'blur'));
  };
  return { s, said, root, write, close: () => act(() => render(null, root as never)) };
}

/** Co je na poli špatně (prázdné = v pořádku). */
function problems(model: Model, key: PickKey, id: string, field: string): string[] {
  const p = open(model, key, id);
  const at = `${key} ${field}`;
  const out: string[] = [];
  p.write(field, null);
  if (p.s.model !== model) out.push(`${at}: opuštění nedotčeného pole změnilo model`);
  p.write(field, 'abc');
  if (p.s.model !== model) out.push(`${at}: „abc“ se zapsalo`);
  if (!p.said.length) out.push(`${at}: „abc“ zmizelo bez vysvětlení`);
  p.write(field, '777');
  if (p.s.model !== model && (p.s.undo(), p.s.model !== model)) out.push(`${at}: změna není jeden krok Zpět`);
  p.close();
  return out;
}

describe('pravidla-interakce / kontrola panelu: číselná pole info boxu', () => {
  const keys = [
    'dum',
    'zaklady-zkosene',
    'schodiste-ocelove',
    'plocha-strecha-p4',
    'odvodneni',
    'koupelna-osa',
  ];
  it.each(keys)(
    'ukázka %s: nesmysl se vysvětlí, nic se nezmění samo, změna = jeden krok Zpět',
    (name) => {
      const sample = SAMPLES.find((x) => x.key === name);
      if (!sample) throw new Error(`Ukázka ${name} chybí`);
      const model = buildSample(sample, sequentialIds());
      const seen = new Set<string>();
      const bad: string[] = [];
      for (const [key, pool] of POOLS)
        for (const id of Object.keys(model[pool] ?? {}).slice(0, 15)) {
          const p = open(model, key, id);
          const numbers = fieldsOf(p.root).filter((f) => isNumber(f.el.value) && f.id !== 'room-number');
          p.close();
          for (const f of numbers) {
            if (seen.has(key + f.id)) continue;
            seen.add(key + f.id);
            bad.push(...problems(model, key, id, f.id));
          }
        }
      expect(bad).toEqual([]);
      expect(seen.size).toBeGreaterThan(3);
    },
    60_000,
  );
});
