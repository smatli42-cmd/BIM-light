// Půdorysná značka schodiště, doplňky etapy K1c (ČSN 01 3420; navrh-schodiste-ai-2-pruzkum „Výstupní čára“
// a „Číslování“): půlkroužek, když se hrana výstupu kryje s nástupní hranou ramene pod ní; čísla stupňů
// průběžně od nejnižšího podlaží přes schodiště nad sebou (volba stylu numbering).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stairGet } from '../queries/stair-skeleton.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';
import { styleOfView } from '../view/effective.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { stairNumberOffset } from './numbering.ts';

const P = 'navrh-schodiste-2 / K1c';

function scene() {
  const m = buildSample(findSample('schodiste-u-znacka')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
  };
  return { ed, run };
}

const storeyView = (m: Model, name: string) => {
  const st = Object.values(m.storeys).find((s) => s.name === name)!;
  return Object.values(m.views).find((v) => v.storeyId === st.id)!;
};
const stairOn = (m: Model, name: string) => allStairs(m).find((s) => m.storeys[s.storeyId]?.name === name)!;
const prims = (m: Model, viewStorey: string, stairStorey = viewStorey) =>
  drawView(m, storeyView(m, viewStorey).id).primitives.filter(
    (p) => p.source.elementId === stairOn(m, stairStorey).id,
  );
const role = (ps: readonly Primitive[], r: string) => ps.filter((p) => p.source.role === r);
const numbers = (ps: readonly Primitive[]) =>
  role(ps, 'číslo stupně').map((p) => (p.kind === 'text' ? p.text : ''));

describe(`${P}: půlkroužek výstupní čáry a průběžné číslování stupňů`, () => {
  it(`${P} ČSN 01 3420 půlkroužek: v podlaží výstupu leží nástup 1. ramene U pod hranou podlahy`, () => {
    const m = scene().ed.model;
    // 1.NP (podlaží nástupu): oba kroužky celé.
    expect(role(prims(m, '1.NP'), 'kroužek výstupní čáry')).toHaveLength(2);
    expect(role(prims(m, '1.NP'), 'půlkroužek výstupní čáry')).toHaveLength(0);
    // 2.NP (dolní schodiště celé, vede do zobrazovaného podlaží): první rameno půlkroužek, druhé celý.
    const ps = prims(m, '2.NP', '1.NP');
    const half = role(ps, 'půlkroužek výstupní čáry');
    expect(half).toHaveLength(1);
    expect(role(ps, 'kroužek výstupní čáry')).toHaveLength(1);
    const g = stairGeometry(m, stairOn(m, '1.NP'));
    if (typeof g === 'string') throw new Error(g);
    const r0 = g.layout.runs[0]!;
    const arc = half[0]?.kind === 'line' ? half[0] : null;
    expect(arc?.closed).toBe(false);
    // Polovina na straně ramene (směr výstupu), průměr leží na hraně podlahy.
    const c = r0.walk[0] as Vec2;
    for (const p of arc?.points ?? []) expect(dot(sub(p, c), r0.dir)).toBeGreaterThan(-1e-6);
  });

  it(`${P} číslování průběžně od nejnižšího podlaží: horní schodiště navazuje, volba „každé od 1“`, () => {
    const { ed, run } = scene();
    const m = ed.model;
    const lower = stairOn(m, '1.NP');
    const upper = stairOn(m, '2.NP');
    const gu = stairGeometry(m, upper);
    const gl = stairGeometry(m, lower);
    if (typeof gu === 'string' || typeof gl === 'string') throw new Error('geometrie');
    expect(stairNumberOffset(m, lower, gl)).toBe(0);
    expect(stairNumberOffset(m, upper, gu)).toBe(18);
    expect(numbers(prims(m, '1.NP'))).toEqual(['1', '8', '10', '17']);
    const own = numbers(prims(m, '2.NP')).map(Number);
    expect(own[0]).toBe(19);
    run('display.setItems', {
      styleId: styleOfView(ed.model.display, storeyView(ed.model, '2.NP')).id,
      items: { 'stair.numbers': { options: { numbering: 'stair' } } },
    });
    expect(numbers(prims(ed.model, '2.NP')).map(Number)).toEqual(own.map((n) => n - 18));
  });

  it(`${P} stair.get: below a firstNumber – AI vidí, na které schodiště horní navazuje`, () => {
    const m = scene().ed.model;
    const get = (id: string) => stairGet.run(m, { stairId: id }) as { below: string; firstNumber: number };
    expect(get(stairOn(m, '2.NP').id)).toMatchObject({ below: stairOn(m, '1.NP').id, firstNumber: 19 });
    expect(get(stairOn(m, '1.NP').id)).toMatchObject({ below: null, firstNumber: 1 });
  });
});

describe(`${P}: ukázka schodiste-pulkrouzek-cisla`, () => {
  it(`${P} ukázka: v 2.NP půlkroužek dolního schodiště, čísla horního od 19`, () => {
    const m = buildSample(findSample('schodiste-pulkrouzek-cisla')!, sequentialIds());
    const [lower, upper] = allStairs(m).sort(
      (a, b) => m.storeys[a.storeyId]!.elevation - m.storeys[b.storeyId]!.elevation,
    );
    const view = storeyView(m, '2.NP');
    const ps = drawView(m, view.id).primitives;
    const of = (id: string | undefined) => ps.filter((p) => p.source.elementId === id);
    expect(role(of(lower?.id), 'půlkroužek výstupní čáry')).toHaveLength(1);
    expect(numbers(of(upper?.id))[0]).toBe('19');
  });
});
