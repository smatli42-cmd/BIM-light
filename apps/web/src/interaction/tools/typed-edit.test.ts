// Napsané číslo v úpravách 2D kresby, v obdélnících a při tažení úchopů (docs/katalog-kresleni-sten-kotovani.md 2.5:
// napsané číslo má vždy přednost; fronta 51-2a). Nečitelné nebo nesmyslné číslo úprava nenahradí mírou podle myši.
import { describe, expect, it } from 'vitest';
import type { Id, Model, Vec2 } from '@bim-light/core';
import { ends, toolBench } from '../../testing/tool-bench.ts';
import type { ToolId } from '../types.ts';

const T = 'katalog-kresleni 2.5 (51-2a)';
type Bench = ReturnType<typeof toolBench>;
const pt = (x: number, y: number): Vec2 => ({ x, y });

const line = ({ s }: Bench, a: Vec2, b: Vec2): Id => {
  const r = s.run('draft.create', { storeyId: s.storeyId, shape: { kind: 'line', a, b } });
  if (!r.ok) throw new Error(r.error.message);
  return r.created[0] as Id;
};

/** Napíše číslo a potvrdí; úprava ho musí odmítnout, nechat rozepsané a nic nezměnit. */
function refused(b: Bench, before: Model, text: string) {
  const had = b.bad().length;
  b.type(text);
  b.key('Enter');
  expect(b.s.model, text).toBe(before);
  expect(b.s.typed.len, text).toBe(text);
  expect(b.bad().slice(had), text).toEqual([expect.stringContaining(`„${text}“`)]);
  for (let i = 0; i < text.length; i++) b.key('Backspace');
}

interface Case {
  readonly tool: ToolId;
  readonly selected?: boolean;
  /** Kroky před napsaným číslem; poslední pohyb myši ukazuje jinou míru, než jaká se píše. */
  readonly clicks: readonly (readonly [number, number])[];
  readonly to: readonly [number, number];
  readonly wrong: readonly string[];
  readonly right: string;
}

const CASES: readonly Case[] = [
  { tool: 'draftOffset', clicks: [[2000, 0]], to: [2000, 700], wrong: ['12,', '0', '-500'], right: '300' },
  {
    tool: 'draftFillet',
    clicks: [
      [2000, 0],
      [0, 2000],
    ],
    to: [700, 700],
    wrong: ['12,', '-500'],
    right: '0',
  },
  {
    tool: 'draftChamfer',
    clicks: [
      [2000, 0],
      [0, 2000],
    ],
    to: [700, 700],
    wrong: ['12,', '-500'],
    right: '300',
  },
  { tool: 'draftRotate', selected: true, clicks: [[0, 0]], to: [700, 700], wrong: ['12,'], right: '-30' },
  {
    tool: 'draftScale',
    selected: true,
    clicks: [
      [0, 0],
      [1000, 0],
    ],
    to: [1700, 0],
    wrong: ['12,', '0', '-2'],
    right: '2',
  },
  { tool: 'draftMove', selected: true, clicks: [[0, 0]], to: [700, 0], wrong: ['12,'], right: '-500' },
  { tool: 'draftCopy', selected: true, clicks: [[0, 0]], to: [700, 0], wrong: ['12,'], right: '-500' },
  { tool: 'draftPolar', selected: true, clicks: [], to: [700, 700], wrong: ['12,', '0', '-3'], right: '4' },
  { tool: 'draftGrid', selected: true, clicks: [[0, 0]], to: [700, 700], wrong: ['12,', '0'], right: '2' },
];

describe(`${T}: úpravy 2D kresby`, () => {
  for (const c of CASES)
    it(`${T}: ${c.tool} – Enter po ${c.wrong.join(' / ')} nic nezmění a řekne proč, ${c.right} platí`, () => {
      const b = toolBench();
      const id = line(b, pt(0, 0), pt(4000, 0));
      line(b, pt(0, 500), pt(0, 4000));
      if (c.selected) b.s.selection.only('draftIds', [id]);
      b.s.setTool(c.tool);
      for (const [x, y] of c.clicks) b.click(x, y);
      b.move(...c.to);
      const before = b.s.model;
      for (const text of c.wrong) refused(b, before, text);
      const had = b.bad().length;
      b.type(c.right);
      b.key('Enter');
      expect(b.bad()).toHaveLength(had);
      expect(b.s.model).not.toBe(before);
    });

  it(`${T}: počet kopií „12,“ klik na střed polárního pole nenahradí posledním počtem`, () => {
    const b = toolBench();
    b.s.selection.only('draftIds', [line(b, pt(1000, 0), pt(4000, 0))]);
    b.s.setTool('draftPolar');
    const before = b.s.model;
    b.type('12,');
    b.click(0, 0);
    expect(b.s.model).toBe(before);
    expect(b.bad()).toEqual([expect.stringContaining('Počet „12,“')]);
  });
});

describe(`${T}: obdélník`, () => {
  for (const tool of ['slab', 'draftRect'] as const)
    it(`${T}: ${tool} – neplatná šířka ani hloubka obdélník podle myši nezaloží`, () => {
      const b = toolBench();
      b.s.slab.method = 'rect';
      b.s.setTool(tool);
      b.click(0, 0);
      b.move(3000, 2000);
      const before = b.s.model;
      for (const text of ['12,', '0', '-500']) refused(b, before, text);
      b.type('1200');
      b.key('Tab');
      b.type('0');
      b.key('Enter');
      expect(b.s.model).toBe(before);
      expect(b.bad().at(-1)).toContain('Hloubka „0“');
      b.key('Backspace');
      b.type('800');
      b.key('Enter');
      expect(b.s.model).not.toBe(before);
    });
});

describe(`${T}: tažení úchopů`, () => {
  const picked = () => {
    const b = toolBench();
    const id = b.wall(pt(0, 0), pt(4000, 0));
    b.s.selection.only('wallIds', [id]);
    b.click(4000, 0);
    b.move(5000, 0);
    return b;
  };

  it(`${T}: konec stěny – Enter po „12,“ a 0 stěnu neprotáhne podle myši, úchop zůstane v ruce`, () => {
    const b = picked();
    const before = b.s.model;
    for (const text of ['12,', '0']) refused(b, before, text);
    b.type('2500');
    b.key('Enter');
    expect(ends(b.walls()[0])).toEqual([0, 0, 2500, 0]);
  });

  it(`${T}: konec stěny – záporná délka platí dál (na druhou stranu od pevného konce)`, () => {
    const b = picked();
    b.type('-500');
    b.key('Enter');
    expect(ends(b.walls()[0])).toEqual([0, 0, -500, 0]);
    expect(b.bad()).toEqual([]);
  });

  it(`${T}: konec stěny – klik s nedopsaným „12,“ taky nic nezmění`, () => {
    const b = picked();
    const before = b.s.model;
    b.type('12,');
    b.click(5000, 0);
    expect(b.s.model).toBe(before);
    expect(b.bad()).toEqual([expect.stringContaining('Délka „12,“')]);
  });
});
