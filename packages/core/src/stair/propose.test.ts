// Návrh tvaru schodiště z prostoru (navrh-schodiste-ai-2 část 2.3 varianta A, tabulka etap K3 `stair.propose`):
// 3–5 variant, které se vejdou do prostoru, s n × h × b, nálezy a hotovým voláním; dotaz nic nezapisuje.
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-ai-2 K3 stair.propose';

interface Variant {
  shape: string;
  label: string;
  ok: boolean;
  size: { length: number; width: number };
  start: { x: number; y: number };
  end: { x: number; y: number };
  findings: { key: string; text: string }[];
  create: { command: string; args: Record<string, unknown> };
}

const rect = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Hala mezi líci zdiva (jako ukázka schodiste-ai-hala), strop nad, dveře v dolní stěně. */
function hall(length = 2600, width = 5200) {
  const ai = testEditor();
  const typeOf = (name: string, list: Record<string, { id: string; name: string }>) =>
    must(Object.values(list).find((t) => t.name === name)).id;
  ai.call('wall.rectangle', {
    storeyId: ai.storeyId,
    typeId: typeOf('Zdivo 300', ai.model().wallTypes),
    a: { x: 0, y: 0 },
    b: { x: length, y: width },
  });
  const [upper = ''] = ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  ai.call('slab.create', {
    storeyId: upper,
    typeId: typeOf('ŽB strop 250', ai.model().slabTypes),
    rect: { a: { x: -300, y: -300 }, b: { x: length + 300, y: width + 300 } },
    topOffset: 0,
  });
  const propose = (args: object) =>
    ai.call<{ variants: Variant[]; hint?: string }>('stair.propose', {
      storeyId: ai.storeyId,
      space: rect(0, 0, length, width),
      ...args,
    });
  return { ai, propose };
}

describe(`${N}`, () => {
  it(`${N}: v hale 4 000 × 6 000 navrhne 3–5 tvarů uvnitř prostoru; nic nezapíše`, () => {
    const h = hall(4000, 6000);
    const before = h.ai.model();
    const r = h.propose({});
    expect(h.ai.model()).toBe(before);
    expect(r.variants.length).toBeGreaterThanOrEqual(3);
    expect(r.variants.length).toBeLessThanOrEqual(5);
    expect(new Set(r.variants.map((v) => v.shape)).size).toBe(r.variants.length);
    for (const v of r.variants) {
      expect(v.label).toMatch(/^\d+ × [\d,]+\/\d+$/);
      expect(v.create.command).toBe('stair.create');
      expect(v.findings.some((f) => f.key === 'clash')).toBe(false);
    }
    // Bez nálezů dřív.
    const oks = r.variants.map((v) => v.ok);
    expect(oks).toEqual([...oks].sort((a, b) => Number(b) - Number(a)));
  });

  it(`${N}: úzká hala 2 600 × 5 200 – rovné (5 454) se nevejde, U ano`, () => {
    const shapes = hall()
      .propose({})
      .variants.map((v) => v.shape);
    expect(shapes).toContain('U-landing');
    expect(shapes).not.toContain('straight');
  });

  it(`${N}: volání create založí přesně navrženou variantu (nástup, výstup, n × h/b)`, () => {
    const h = hall(4000, 6000);
    const v = must(h.propose({}).variants[0]);
    const [id = ''] = h.ai.call<string[]>(v.create.command, v.create.args);
    const s = must(h.ai.call<{ label: string }[]>('stair.list', { stairId: id })[0]);
    expect(s.label).toBe(v.label);
    expect(v.create.args['railings']).toBe('left');
    const findings = must(
      h.ai.call<{ findings: { text: string }[] }[]>('stair.check', { stairId: id })[0],
    ).findings;
    expect(findings.map((f) => f.text)).toEqual(v.findings.map((f) => f.text));
  });

  it(`${N}: end = výstup co nejblíž; start = nástup v zadaném bodě; malý prostor = žádná varianta s radou`, () => {
    const h = hall(4000, 6000);
    const end = { x: 3700, y: 5700 };
    const first = must(h.propose({ end, shapes: ['straight'] }).variants[0]);
    expect(Math.hypot(first.end.x - end.x, first.end.y - end.y)).toBeLessThan(1500);
    const start = { x: 500, y: 0 };
    const fromStart = must(h.propose({ start, shapes: ['straight'] }).variants[0]);
    expect(fromStart.start).toEqual(start);
    const tiny = h.propose({ space: rect(0, 0, 1200, 1500) });
    expect(tiny.variants).toEqual([]);
    expect(tiny.hint).toMatch(/nevešel/);
  });
});
