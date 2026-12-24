// Číslo napsané hned po otevření pole (rozbalená skupina, nová karta) se nesmí přepsat původní hodnotou: efekt po
// prvním vykreslení běží až za chvíli, uživatel i prohlížečový test mezitím píší (revize 2026-12-24 RR-116).
import type { CustomTemplate, Id } from '@bim-light/core';
import { render, type ComponentChild } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
Object.assign(document, { querySelector: () => null });
const { Num } = await import('../cabinet-panel/fields.tsx');
const { NumberInput, TextInput } = await import('../template-editor/inputs.tsx');
const { FormulaField } = await import('../template-editor/FormulaField.tsx');
const { Meters } = await import('../terrain/parts.tsx');

const noop = () => undefined;
const later = () => new Promise((r) => setTimeout(r, 150));

function field(testid: string, view: ComponentChild) {
  const root = new El('div');
  // Bez act(): efekty doběhnou až po vykreslení jako v prohlížeči.
  render(view, root as never);
  const f = byId(root, testid);
  return {
    root,
    type: async (text: string) => {
      f.value = text;
      fire(f, 'input');
      await later();
      return byId(root, testid).value;
    },
  };
}

it('STAV-nabytek (revize 2026-12-24 RR-116): číslo napsané hned po rozbalení skupiny panelu skříně zůstane', async () => {
  const f = field('n', <Num label="Šířka" testid="n" value={800} on={noop} />);
  expect(await f.type('650')).toBe('650');
});

it('STAV-nabytek (revize 2026-12-24 RR-116): změna hodnoty zvenku (Zpět) pole pořád přepíše', () => {
  const root = new El('div');
  const draw = (value: number) =>
    act(() => render(<Num label="Šířka" testid="n" value={value} on={noop} />, root as never));
  draw(800);
  draw(700);
  expect(byId(root, 'n').value).toBe('700');
});

it('STAV-tvary-3d (revize 2026-12-24 RR-116): totéž platí pro pole míry šablony', async () => {
  const f = field('n', <NumberInput label="Největší" testid="n" value={800} on={noop} />);
  expect(await f.type('650')).toBe('650');
});

it('STAV-tvary-3d (revize 2026-12-24 RR-116): totéž platí pro pole se vzorcem', async () => {
  const s = new Session();
  const r = s.run('itemTemplate.new', {});
  const id = (r.ok ? r.created[0] : '') as Id;
  s.run('itemTemplate.addPart', { id, kind: 'box' });
  const t = must(s.model.itemTemplates[id]) as CustomTemplate;
  const part = must(t.parts[0]);
  const path = `parts.${part.id}.x0`;
  const f = field('n', <FormulaField s={s} t={t} path={path as never} testid="n" label="Vlevo" />);
  expect(await f.type('125')).toBe('125');
});

it('navrh-situace (revize 2026-12-24 RR-116): totéž platí pro výšku bodu terénu v metrech', async () => {
  const f = field('n', <Meters label="Výška" testid="n" value={0.5} set={noop} />);
  expect(await f.type('1,250')).toBe('1,250');
});

it('STAV-tvary-3d (revize 2026-12-24 RR-116): po Enteru pole šablony drží nové číslo a odchod z pole nevrátí staré', async () => {
  const root = new El('div');
  const sent: string[] = [];
  let value = '600';
  const draw = () => render(<TextInput label="Výchozí" testid="n" value={value} on={on} />, root as never);
  const on = (v: string) => {
    sent.push(v);
    value = v;
    // Aplikace překreslí v mikroúloze, dřív než se pole vrátí na platnou hodnotu.
    draw();
  };
  draw();
  const f = byId(root, 'n');
  f.value = '1200';
  fire(f, 'keydown', { key: 'Enter' });
  await later();
  expect(f.value).toBe('1200');
  fire(f, 'blur');
  expect(sent).toEqual(['1200']);
});

it('STAV-nabytek (revize 2026-12-24 RR-116): číslo napsané hned po změně hodnoty (jiná přihrádka) zůstane, rozepsané před ní se zapíše', async () => {
  const root = new El('div');
  const sent: number[] = [];
  const draw = (value: number) =>
    render(<Num label="Šířka" testid="n" value={value} on={(v) => sent.push(v)} />, root as never);
  draw(800);
  await later();
  draw(700);
  const f = byId(root, 'n');
  f.value = '650';
  fire(f, 'input');
  await later();
  expect(f.value).toBe('650');
  // Klik v kresbě: nová hodnota přijde dřív než odchod z pole.
  draw(900);
  expect(f.value).toBe('650');
  fire(f, 'blur');
  await later();
  expect([sent, f.value]).toEqual([[650], '900']);
});
