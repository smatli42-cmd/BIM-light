// Číslo kóty v editoru skříně (DimInput): mezera v tisících, desetiny, Enter beze změny.
import { editorAutoDims, editorDims, userDims, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { byId, El, fire, installDom, must } from '../../testing/tiny-dom.ts';
import { onNumberRefused } from '../kit/typed-number.ts';

installDom();
const { chooseDimMove } = await import('../../ui/cabinet-editor/dim-drive.ts');
const { DimInput } = await import('../../ui/cabinet-editor/DimInput.tsx');

function cab(width: number) {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, width, height: 2000, depth: 600 });
  const id = (r.ok ? r.created[0] : '') as Id;
  return { s, id, c: () => must(s.model.cabinets[id]) };
}
type Cab = ReturnType<typeof cab>;

function enter({ s, id }: Cab, target: object, value: number, text?: string, view = 'front') {
  const root = new El('div');
  const l = { dim: { value, target }, x: 0, y: 0, hw: 10, hh: 10 } as never;
  act(() =>
    render(<DimInput s={s} id={id} view={view as never} l={l} done={() => undefined} />, root as never),
  );
  const f = byId(root, 'cab-dim-input');
  if (text !== undefined) f.value = text;
  act(() => fire(f, 'keydown', { key: 'Enter' }));
}

const depthDim = ({ s, c }: Cab) => must(editorAutoDims(s.model, c(), 'section')[0]);
const deep = (depth: number) => {
  const k = cab(818);
  k.s.run('cabinet.setCorpus', { cabinetId: k.id, depth });
  return k;
};
const depth = (k: Cab) => must(k.c().corpus).depth;

it('STAV-nabytek (revize 2026-12-24): do kóty šířky jde napsat 1 200 s mezerou jako do pole v panelu', () => {
  const k = cab(818);
  enter(k, { kind: 'width' }, 818, '1 200');
  expect(must(k.c().corpus).width).toBe(1200);
});

it('STAV-nabytek (revize 2026-12-24): kóta hloubky v řezu zapíše desetiny, které uživatel napsal', () => {
  const k = deep(600);
  enter(k, { kind: 'auto', key: depthDim(k).key }, 600, '550,5', 'section');
  expect(depth(k)).toBe(550.5);
});

it('STAV-nabytek (revize 2026-12-24): Enter beze změny v kótě hloubky v řezu skříň nezmění', () => {
  const k = deep(600.4);
  expect(depth(k)).toBe(600.4);
  enter(k, { kind: 'auto', key: depthDim(k).key }, 600.4, undefined, 'section');
  expect(depth(k)).toBe(600.4);
});

it('STAV-nabytek (revize 2026-12-24): Enter beze změny ve vlastní kótě dílec neposune', () => {
  const k = cab(818);
  k.s.run('cabinet.addBoard', {
    ...{ cabinetId: k.id, role: 'shelfFixed', orientation: 'flat' },
    ...{ x: 18, y: 20, z: 700.4, length: 782, width: 500 },
  });
  const b = must(k.c().boards.at(-1));
  const r = k.s.run('cabinet.addDim', {
    ...{ cabinetId: k.id, view: 'front', offset: -300, attach: true },
    points: [
      { x: 100, y: 0 },
      { x: 100, y: 700.4 },
    ],
  });
  expect(r.ok).toBe(true);
  const d = must(userDims(k.s.model, k.c(), 'front')[0]);
  const z = () => must(k.c().boards.find((x) => x.id === b.id)).z;
  expect([z(), d.value]).toEqual([700.4, 700]);
  chooseDimMove(b.id);
  enter(k, d.target, d.value);
  expect(k.s.toasts.map((x) => x.text)).toEqual([]);
  expect(z()).toBe(700.4);
});

it('výkres kusu 27. 12. 2026 / 3: přepsaná šířka a výška v čele stolu změní stůl', () => {
  const s = new Session();
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const size = { shape: 'rect', base: 'legs', width: 1400, depth: 800, height: 750 };
  const r = s.run('cabinet.createTable', { storeyId, point: { x: 0, y: 0 }, ...size });
  const id = (r.ok ? r.created[0] : '') as Id;
  const c = () => must(s.model.cabinets[id]);
  const targets = editorDims(s.model, c()).map((d) => [d.target.kind, d.value]);
  expect(targets).toEqual([
    ['width', 1400],
    ['height', 750],
  ]);
  enter({ s, id, c }, { kind: 'width' }, 1400, '1600');
  enter({ s, id, c }, { kind: 'height' }, 750, '740');
  expect(c().table).toMatchObject({ width: 1600, depth: 800, height: 740 });
});

it('koncepce-rozhrani D / kontrola editorů: nesmysl v kótě skříně se nezapíše a pole řekne proč', () => {
  const said: string[] = [];
  onNumberRefused((t) => said.push(t));
  for (const [bad, why] of [
    ['abc', 'není číslo'],
    ['0', 'větší než 0'],
    ['-5', 'větší než 0'],
    ['', 'prázdné'],
  ] as const) {
    const k = cab(818);
    enter(k, { kind: 'width' }, 818, bad);
    expect(must(k.c().corpus).width, `„${bad}“`).toBe(818);
    expect(said.pop() ?? '', `„${bad}“`).toContain(why);
  }
});
