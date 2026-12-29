// Víc vybraných kusů s různými hodnotami (koncepce rozhraní, část D; kontrola editorů 2026-12-29): obecná zkouška všech
// polí info boxu. Kde se panely jednotlivých kusů liší, společný panel ukáže „různé“ a Enter ani odchod z pole nic
// nezapíšou – dřív ukázal hodnotu prvního kusu a Enter ji zapsal všem.
import { buildSample, SAMPLES, sequentialIds, type Model } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import type { PickKey } from '../../session/selection.ts';
import { Session } from '../../session/session.ts';
import { installPanelDom } from '../../testing/panel.tsx';
import { El, fire } from '../../testing/tiny-dom.ts';
import { MIXED } from '../kit/mixed.tsx';

installPanelDom();
const { InfoContent } = await import('./InfoContent.tsx');

type Items = Readonly<Record<string, object>>;
const ofCategory =
  (category: string) =>
  (m: Model): Items =>
    Object.fromEntries(Object.entries(m.elements).filter(([, e]) => e.category === category));

const POOLS: readonly (readonly [PickKey, (m: Model) => Items])[] = [
  ['wallIds', ofCategory('wall')],
  ['slabIds', ofCategory('slab')],
  ['openingIds', (m) => m.openings],
  ['stairIds', (m) => m.stairs],
  ['railingIds', (m) => m.railings],
  ['footingIds', (m) => m.footings],
  ['draftIds', (m) => m.drafts],
  ['symbolIds', (m) => m.symbols],
  ['beamIds', ofCategory('beam')],
  ['roofIds', ofCategory('roof')],
  ['electroIds', (m) => m.electroElements],
  ['itemIds', (m) => m.items],
];

/** Pole, která ve společném panelu záměrně patří jen prvnímu kusu (panel to říká), nebo různé hodnoty ukázat neumí. */
const FIRST_ONLY =
  /^(stair-(corner|turn|quick-wall|div|step|mark|support|symbol|drawing)|draft-color-own|window-type-select)/;

interface Field {
  readonly el: El;
  readonly value: string;
}

/** Pole a výběry panelu pod svým data-testid; zaškrtávátko „pomlčka“ = různé. */
function fields(n: El, out = new Map<string, Field>()): Map<string, Field> {
  const id = ['input', 'select'].includes(n.localName) ? n.getAttribute('data-testid') : null;
  const tick = n.getAttribute('type') === 'checkbox';
  const mixed = (n as El & { indeterminate?: boolean }).indeterminate;
  if (id) out.set(id, { el: n, value: tick ? (mixed ? MIXED : String(n.checked)) : n.value });
  n.childNodes.forEach((c) => fields(c, out));
  return out;
}

function open(model: Model, key: PickKey, ids: readonly string[]) {
  const s = new Session(model);
  s.selection.only(key, [...ids]);
  const root = new El('div');
  act(() => render(<InfoContent s={s} />, root as never));
  return { s, all: fields(root), close: () => act(() => render(null, root as never)) };
}

function problems(model: Model, key: PickKey, pair: readonly [string, string], seen: Set<string>): string[] {
  const [a, b] = pair.map((id) => {
    const p = open(model, key, [id]);
    p.close();
    return p.all;
  }) as [Map<string, Field>, Map<string, Field>];
  const both = open(model, key, pair);
  const out: string[] = [];
  for (const [id, f] of both.all) {
    const [x, y] = [a.get(id)?.value, b.get(id)?.value];
    if (x === undefined || y === undefined || x === y || FIRST_ONLY.test(id)) continue;
    seen.add(`${key} ${id}`);
    if (f.value !== '' && f.value !== MIXED) out.push(`${key} ${id}: ${x} × ${y} ukáže ${f.value}`);
    act(() => fire(f.el, 'keydown', { key: 'Enter' }));
    act(() => fire(f.el, 'blur'));
    if (both.s.model !== model) out.push(`${key} ${id}: Enter v nedotčeném poli změnil model`);
    if (both.s.model !== model) both.s.undo();
  }
  both.close();
  return out;
}

describe('koncepce-rozhrani D / kontrola editorů: různé hodnoty vybraných kusů', () => {
  const keys = [
    'dum',
    'kresleni-pudorys',
    'zaklady-vykres',
    'zaklady-patky',
    'editor-typu-schodiste',
    'docasne-koty-prvky',
    'znacky',
    'atika',
    'zabradli-upravy',
    'okna-oblouk',
  ];
  it.each(keys)(
    'ukázka %s: pole, ve kterém se kusy liší, ukáže „různé“ a samo nic nezapíše',
    (name) => {
      const sample = SAMPLES.find((x) => x.key === name);
      if (!sample) throw new Error(`Ukázka ${name} chybí`);
      const model = buildSample(sample, sequentialIds());
      const seen = new Set<string>();
      const bad: string[] = [];
      for (const [key, pool] of POOLS) {
        const ids = Object.keys(pool(model)).slice(0, 8);
        ids.slice(1).forEach((id, i) => bad.push(...problems(model, key, [ids[i] as string, id], seen)));
      }
      expect([...new Set(bad)]).toEqual([]);
      expect(seen.size).toBeGreaterThan(0);
    },
    60_000,
  );
});
