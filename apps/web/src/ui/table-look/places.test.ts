// Úchopy tabulky v okně Vzhled výkazu (docs/STAV-styly-tabulek.md 4): hrana, část a sloupec pod myší. Vymyšlená data.
import type { SchedulePreview } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { withField } from '../schedule/ScheduleSettings.tsx';
import { dragSize, dragTip, edgeAt, edgePath, partAt, selectedPath } from './places.ts';

const T = 'STAV-styly-tabulek 4';
const view: SchedulePreview = {
  drawing: { scale: 1, primitives: [] },
  box: { x: 0, y: -21, w: 50, h: 28 },
  title: { x: 0, y: 1, w: 50, h: 6 },
  places: {
    columns: [
      { key: 'number', label: 'Číslo', x0: 0, x1: 20 },
      { key: 'area', label: 'Plocha', x0: 20, x1: 50, decimals: 2 },
    ],
    rows: [
      { kind: 'head', top: 0, bottom: -8 },
      { kind: 'group', top: -8, bottom: -14 },
      { kind: 'row', top: -14, bottom: -21 },
    ],
    width: 50,
    height: 21,
  },
};
const at = (x: number, y: number) => ({ x, y, mm: 0.2 });

describe(T, () => {
  it(`${T}: hrana sloupce má přednost před hranou řádku, uvnitř buňky se nechytá nic`, () => {
    expect(edgeAt(view, at(20.5, -8))).toMatchObject({ kind: 'col', key: 'number', size: 20 });
    expect(edgeAt(view, at(50.9, 0.5))).toMatchObject({ kind: 'col', key: 'area', size: 30 });
    expect(edgeAt(view, at(10, -7.5))).toMatchObject({ kind: 'row', key: 'head', size: 8 });
    expect(edgeAt(view, at(10, -20.8))).toMatchObject({ kind: 'row', key: 'row', size: 7 });
    expect(edgeAt(view, at(10, -17))).toBeNull();
    expect(edgeAt(view, at(20, 4))).toBeNull();
  });

  it(`${T}: tah se přichytí na nejdelší slovo, dál jde pustit užší; Alt přichycení vypne`, () => {
    const edge = { kind: 'col', key: 'name', name: 'Název', size: 30, min: 4, max: 200, word: 21.3 } as const;
    const to = (v: number, alt = false) => dragSize(edge, v - edge.size, 0.2, alt);
    expect([to(25.2), to(22.8), to(20), to(19.2), to(1)]).toEqual([25, 21.3, 21.3, 19, 4]);
    expect(to(22.8, true)).toBe(23);
    expect(dragTip(edge, 21.3)).toBe('Sloupec Název: 21,3 mm – podle nejdelšího slova');
    expect(dragTip(edge, 25)).toBe('Sloupec Název: 25,0 mm');
  });

  it(`${T}: hrana pod myší se ukáže přes celou tabulku, u řádků všechny stejného druhu`, () => {
    const t = view.places!;
    expect(edgePath(t, edgeAt(view, { x: 20, y: -10, mm: 0.2 })!)).toBe('M20 0V21');
    expect(edgePath(t, edgeAt(view, { x: 10, y: -8, mm: 0.1 })!)).toBe('M0 8H50');
  });

  it(`${T}: část pod myší – název, záhlaví, skupina, boční sloupec a řádky`, () => {
    const part = (x: number, y: number) => partAt(view, at(x, y))?.part;
    expect([part(5, 4), part(5, -3), part(30, -11), part(5, -18), part(30, -18), part(60, -18)]).toEqual([
      'title',
      'head',
      'group',
      'side',
      'row',
      undefined,
    ]);
    expect(selectedPath(view, 'side')).toBe('M0 14H20V21H0Z');
  });

  it(`${T}: zapnutý sloupec si najde místo a vlastní pořadí ostatních nechá`, () => {
    const order = ['number', 'name', 'area', 'floor'];
    expect(withField(order, ['area', 'number'], 'name')).toEqual(['area', 'number', 'name']);
    expect(withField(order, ['area', 'floor'], 'number')).toEqual(['number', 'area', 'floor']);
  });
});
