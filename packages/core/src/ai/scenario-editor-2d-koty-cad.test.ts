// AI scénář kót 2D po vzoru AutoCAD DIM (standard ručního kreslení 2.20, Rozhodl Code 45, připomínka uživatele
// 2026-12-16): klik na čáru mimo úchyt = čára; dvě rovnoběžné čáry → kolmá vzdálenost, dva body → lineární
// kóta vodorovně / svisle podle polohy (Archicad), šikmá jen jako zarovnaná.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';
import { line as ed5Line, setup as ed5, two } from './scenario-ed5-helpers.ts';

type P = { x: number; y: number };
interface Row {
  id: string;
  shape: { kind: string; dim?: string; a?: P; b?: P };
  value?: number;
}

function setup() {
  const c = start();
  const owner = { storeyId: c.storeyId };
  const line = (a: P, b: P) =>
    must(c.ai.call<string[]>('draft.create', { ...owner, shape: { kind: 'line', a, b } })[0]);
  const dim = (p: Record<string, unknown>) =>
    must(c.ai.call<string[]>('draft.dimension', { ...owner, ...p })[0]);
  const get = (id: string) => must(c.ai.call<Row[]>('draft.list').find((r) => r.id === id));
  return { ...c, line, dim, get };
}

describe('AI scénář: kóty 2D jako AutoCAD DIM (standard 2.20)', () => {
  it('standard-rucni-kresleni 2.20: dvě rovnoběžné čáry → kolmá vzdálenost, ne vzdálenost kliknutých bodů', () => {
    const c = setup();
    const a = c.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const b = c.line({ x: 2000, y: -3000 }, { x: 8000, y: -3000 });
    const at = { x: 4000, y: -1500 };
    const picks = [
      { point: { x: 2000, y: 0 }, id: a },
      { point: { x: 2100, y: -3000 }, id: b },
    ];
    const d = c.dim({ dim: 'linear', picks, at });
    expect(c.get(d)).toMatchObject({ value: 3000, shape: { dim: 'aligned' } });
    // Klik u levého konce dolní čáry (úchyt) = bod + čára → také kolmá vzdálenost.
    const e = c.dim({ dim: 'linear', picks: [picks[0], { point: { x: 2000, y: -3000 }, id: b }], at });
    expect(c.get(e).value).toBe(3000);
    // Kóta je navázaná: posun dolní čáry o 500 dolů změní hodnotu.
    c.ai.call('draft.update', {
      draftIds: [b],
      shape: { kind: 'line', a: { x: 2000, y: -3500 }, b: { x: 8000, y: -3500 } },
    });
    expect(c.get(d).value).toBe(3500);
    // Hodnota kóty (DV) posune druhou čáru kolmo.
    c.ai.call('draft.setDimValue', { id: d, value: 2500 });
    expect(c.get(b).shape.a).toEqual({ x: 2000, y: -2500 });
  });

  it('standard-rucni-kresleni 2.20: dva body → vodorovně nebo svisle podle polohy, šikmo jen zarovnaná', () => {
    const c = setup();
    const points = [
      { x: 0, y: 0 },
      { x: 3000, y: -2000 },
    ];
    expect(c.get(c.dim({ dim: 'linear', points, at: { x: 1500, y: 800 } })).value).toBe(3000);
    expect(c.get(c.dim({ dim: 'linear', points, at: { x: 4000, y: -1000 } })).value).toBe(2000);
    expect(c.get(c.dim({ dim: 'aligned', points, at: { x: 2000, y: 500 } })).value).toBeCloseTo(3605.6, 1);
  });

  it('standard-rucni-kresleni 2.20: jedna čára → délka; různoběžné čáry → úhel', () => {
    const c = setup();
    const a = c.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const b = c.line({ x: 0, y: 0 }, { x: 0, y: 4000 });
    const len = c.dim({
      dim: 'linear',
      picks: [{ point: { x: 1000, y: 0 }, id: a }],
      at: { x: 3000, y: 600 },
    });
    expect(c.get(len).value).toBe(6000);
    c.ai.call('draft.setDimValue', { id: len, value: 5000 });
    expect(c.get(a).shape.b).toEqual({ x: 5000, y: 0 });
    const picks = [
      { point: { x: 1000, y: 0 }, id: a },
      { point: { x: 0, y: 1000 }, id: b },
    ];
    const ang = c.dim({ dim: 'linear', picks, at: { x: 700, y: 700 } });
    expect(c.get(ang)).toMatchObject({ value: 90, shape: { dim: 'angle' } });
  });
});

describe('AI scénář: kóty 2D – kontrola rozdílu (standard 2.20)', () => {
  it('standard-rucni-kresleni 2.20: dvakrát tatáž čára se odmítne (nulová kóta)', () => {
    const c = setup();
    const a = c.line({ x: 0, y: 0 }, { x: 6000, y: 0 });
    const twice = () =>
      c.dim({
        dim: 'linear',
        picks: [
          { point: { x: 1000, y: 0 }, id: a },
          { point: { x: 4000, y: 0 }, id: a },
        ],
        at: { x: 2000, y: 500 },
      });
    expect(twice).toThrow(/stejnou čáru/);
  });

  it('standard-rucni-kresleni 2.20: lineární kóta v profilu protáhne tvar vodorovně, ne po šikmé spojnici', () => {
    const c = ed5();
    const [pid, bid] = two(c.ai.call<string[]>('profile.create', { name: 'Lišta L' }));
    c.create(bid, ed5Line({ x: 0, y: 0 }, { x: 40, y: 0 }));
    c.create(bid, ed5Line({ x: 40, y: 0 }, { x: 40, y: 20 }));
    c.create(bid, ed5Line({ x: 40, y: 20 }, { x: 0, y: 20 }));
    c.create(bid, ed5Line({ x: 0, y: 20 }, { x: 0, y: 0 }));
    const points = [
      { x: 0, y: 0 },
      { x: 40, y: 20 },
    ];
    const [d] = c.ai.call<string[]>('draft.dimension', {
      blockId: bid,
      dim: 'linear',
      points,
      at: { x: 20, y: -10 },
    });
    c.ai.call('draft.setDimValue', { id: must(d), value: 50 });
    c.ai.call('profile.apply', { profileId: pid });
    expect(c.profile(pid)).toMatchObject({ width: 50, height: 20 });
  });
});
