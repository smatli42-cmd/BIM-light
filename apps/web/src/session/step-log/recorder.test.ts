// Zapisovač kroků (zadání „Přidat záznam“ 2. 1. 2027, docs/STAV-odolnost.md, body 1, 3, 4, 5).
import { LOG_STEPS, type StepLog } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { parseLog, stepText } from './crash.ts';
import { errorEvent } from './errors.ts';
import { StepRecorder } from './recorder.ts';

const P = 'STAV-odolnost / záznam kroků';

function setup(save?: (t: string) => void) {
  let time = 0;
  let text = '';
  const r = new StepRecorder({
    ...{ run: 'b1', build: 'abc1234', now: () => 1_000_000 + time, clock: () => time, memory: () => 90 },
    save: save ?? ((t) => void (text = t)),
  });
  r.open();
  const saved = () => parseLog(text) as StepLog;
  return { r, saved, pass: (ms: number) => void (time += ms) };
}
const user = (name: string) => ({ name, from: 'uživatel' as const, view: 'řez 1:50', items: 12 });

describe(P, () => {
  it(`${P} 1: krok je v úložišti před spuštěním jako „běží“, po konci má délku, po obrazu i kreslení`, () => {
    const { r, saved, pass } = setup();
    const end = r.start(user('wall.move'));
    expect(saved().steps).toEqual([
      {
        name: 'wall.move',
        from: 'uživatel',
        at: 1_000_000,
        state: 'běží',
        mem: 90,
        view: 'řez 1:50',
        items: 12,
      },
    ]);
    pass(120);
    const drawn = end(true, true);
    expect(saved().steps[0]).toMatchObject({ state: 'kreslí', ms: 120 });
    pass(30);
    drawn();
    expect(saved().steps[0]).toMatchObject({ ms: 120, drawMs: 30 });
    expect(saved().steps[0]).not.toHaveProperty('state');
    expect(saved()).toMatchObject({ v: 1, run: 'b1', build: 'abc1234', mem: 90 });
  });

  it(`${P} 1: drží posledních ${LOG_STEPS} kroků a zápis zůstává malý`, () => {
    const { r, saved } = setup();
    for (let i = 0; i < 130; i++) r.start({ ...user(`sectionDim.create${i}`), from: 'AI' })(i % 2 === 0);
    const { steps } = saved();
    expect(steps).toHaveLength(LOG_STEPS);
    expect(steps.at(-1)).toMatchObject({ name: 'sectionDim.create129', failed: true });
    expect(JSON.stringify(saved()).length).toBeLessThan(12_000);
  });

  it(`${P} 1: tažení je jeden krok s počtem náhledů; i další náhled je před výpočtem v úložišti jako „běží“`, () => {
    const { r, saved, pass } = setup();
    for (let i = 0; i < 100; i++) {
      const end = r.preview(user('wall.move'));
      expect(saved().steps.at(-1)).toMatchObject({ state: 'běží', count: i });
      pass(i === 40 ? 15 : 5);
      end();
    }
    r.start(user('wall.move'))(true);
    expect(saved().steps).toHaveLength(2);
    expect(saved().steps[0]).toMatchObject({ preview: true, count: 100, ms: 15 });
    expect(saved().steps[0]).not.toHaveProperty('state');
  });

  it(`${P} 1: pomalý dotaz během kreslení krok nezakončí a zařadí se před něj`, () => {
    const { r, saved, pass } = setup();
    const drawn = r.start(user('wall.move'))(true, true);
    pass(900);
    r.done(user('section.elements'), 900);
    expect(saved().steps.map((s) => [s.name, s.state])).toEqual([
      ['section.elements', undefined],
      ['wall.move', 'kreslí'],
    ]);
    drawn();
    expect(saved().steps.at(-1)).toMatchObject({ name: 'wall.move', drawMs: 900 });
  });

  it(`${P} 1: nedokreslený krok zakončí další krok, pomalý dotaz má svůj začátek`, () => {
    const { r, saved, pass } = setup();
    r.start(user('wall.move'))(true, true);
    r.start(user('wall.move'))(true);
    pass(900);
    r.done(user('section.elements'), 900);
    expect(saved().steps.map((s) => s.state)).toEqual([undefined, undefined, undefined]);
    expect(saved().steps[2]).toMatchObject({ name: 'section.elements', at: 1_000_000, ms: 900 });
  });

  it(`${P} 5: chyba programu se zapíše bez textu zprávy, jen druh a místa v kódu`, () => {
    const e = new TypeError('Místnost „Ložnice Novákovi“ nemá obrys');
    e.stack = `TypeError: ${e.message}\n    at f (https://a.cz/BIM-light/assets/index-abc.js:12:34)\n    at g (https://a.cz/BIM-light/assets/index-abc.js:5:6)`;
    const event = errorEvent(e, 5);
    expect(event).toEqual({
      ...{ kind: 'chyba', at: 5, type: 'TypeError' },
      where: ['index-abc.js:12:34', 'index-abc.js:5:6'],
    });
    expect(JSON.stringify(errorEvent('Kuchyň Novákovi', 5))).not.toContain('Novák');
    expect(errorEvent('ResizeObserver loop limit exceeded', 5)).toBeNull();
    const { r, saved } = setup();
    r.event(event!);
    r.event({ kind: 'zablokování', at: 7, ms: 6200 });
    expect(saved().events).toHaveLength(2);
  });

  it(`${P} 2: krok česky`, () => {
    const at = { at: 0, view: 'řez 1:50' };
    expect(stepText({ ...at, name: 'sectionDim.create', from: 'AI', state: 'běží' }, 'Kóta v řezu')).toBe(
      'AI: Kóta v řezu (sectionDim.create), řez 1:50, nedoběhl',
    );
    expect(stepText({ ...at, name: 'wall.move', from: 'uživatel', ms: 1500, state: 'kreslí' })).toBe(
      'ty: wall.move, řez 1:50, trval 1,5 s, nedokreslil se',
    );
    expect(stepText({ at: 0, name: 'app.start', from: 'uživatel', state: 'běží' })).toBe(
      'ty: Spuštění programu (app.start), nedoběhl',
    );
  });
});
