// Krátká a obří napsaná délka stěny (návrhy po kontrolách 30. 12., docs/akceptace-po-kontrolach-2026-12-30.md).
import { describe, expect, it } from 'vitest';
import { openStorey } from '../../session/sets.ts';
import { ends, toolBench } from '../../testing/tool-bench.ts';

const A5 = 'návrhy 12-30 / A5';

/** Rozkreslená stěna z počátku doprava s napsanou délkou. */
function wall(text: string) {
  const b = toolBench();
  b.s.setTool('wall');
  const before = b.s.model;
  b.click(0, 0);
  b.move(3000, 0);
  b.type(text);
  b.key('Enter');
  return { ...b, before, toast: () => b.s.toasts.at(-1) };
}

describe(A5, () => {
  it(`${A5}: 4 a Enter udělá 4 mm, hláška nabídne 4 000 a jeden krok Zpět vrátí stav před stěnou`, () => {
    const { s, walls, toast, before, key, click } = wall('4');
    expect(ends(walls()[0])).toEqual([0, 0, 4, 0]);
    expect(toast()?.text).toBe('Stěna je dlouhá 4 mm. Míry jsou v milimetrech.');
    expect(toast()?.action?.label).toBe('Změnit na 4 000');
    toast()?.action?.run();
    expect(walls().map(ends)).toEqual([[0, 0, 4000, 0]]);
    // Řada pokračuje z nového konce.
    click(4000, 2000);
    expect(walls().map(ends)).toEqual([
      [0, 0, 4000, 0],
      [4000, 0, 4000, 2000],
    ]);
    key('z', { ctrl: true });
    key('Escape');
    s.undo();
    expect(s.model).toBe(before);
  });

  it(`${A5}: změna funguje i po ukončení řady; po dalším úseku je změna délky vlastní krok`, () => {
    const done = wall('4');
    done.key('Escape');
    done.toast()?.action?.run();
    expect(done.walls().map(ends)).toEqual([[0, 0, 4000, 0]]);
    done.s.undo();
    expect(done.s.model).toBe(done.before);

    const more = wall('4');
    const action = more.toast()?.action;
    more.click(4, 3000);
    expect(more.walls()).toHaveLength(2);
    action?.run();
    const long = more
      .walls()
      .map((w) => Math.round(Math.hypot(w.path.end.x - w.path.start.x, w.path.end.y - w.path.start.y)));
    expect(long).toContain(4000);
    // Druhá stěna se posunula s rohem a řada pokračuje od jejího konce.
    more.click(6000, 3000);
    expect(more.walls().map(ends)).toEqual([
      [0, 0, 4000, 0],
      [4000, 0, 4000, 3000],
      [4000, 3000, 6000, 3000],
    ]);
    expect(more.bad()).toEqual([]);
  });

  it(`${A5}: po přepnutí podlaží tlačítko stěnu jen prodlouží, neztratí ji`, () => {
    const b = wall('4');
    const [first] = b.walls();
    b.s.run('storey.duplicate', { storeyId: b.s.storeyId, name: '2.NP' });
    const other = Object.keys(b.s.model.storeys).find((id) => id !== first?.storeyId);
    openStorey(b.s, other as string);
    b.toast()?.action?.run();
    const now = b.s.model.elements[first?.id ?? ''];
    expect(now && ends(now as never)).toEqual([0, 0, 4000, 0]);
  });

  it(`${A5}: 3,5 nabídne 3 500; 49 hlášku dá, 50 ne`, () => {
    expect(wall('3,5').toast()?.action?.label).toBe('Změnit na 3 500');
    expect(wall('49').toast()?.action?.label).toBe('Změnit na 49 000');
    expect(wall('50').toast()).toBeUndefined();
  });

  it(`${A5}: 10000001 se odmítne a rozkreslená řada zůstane`, () => {
    const { s, walls, bad, key, type } = wall('10000001');
    expect(walls()).toHaveLength(0);
    expect(bad()).toEqual([expect.stringContaining('příliš velké číslo')]);
    expect(s.tool.drawing?.()).toBe(true);
    for (let i = 0; i < 8; i++) key('Backspace');
    type('10000000');
    key('Enter');
    expect(walls()).toHaveLength(1);
  });

  it(`${A5}: stěna 40 mm nakreslená klikem hlášku nedostane`, () => {
    const { s, click, walls } = toolBench();
    s.setTool('wall');
    click(0, 0, { alt: true });
    click(40, 0, { alt: true });
    expect(walls()).toHaveLength(1);
    expect(s.toasts).toEqual([]);
  });
});
