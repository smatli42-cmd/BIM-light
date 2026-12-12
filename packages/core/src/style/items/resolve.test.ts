// Návrh nastavení zobrazení (2026-12-08) část 2.3: hodnoty položky se hledají v šesti patrech, začíná se
// u významu čáry, vyšší patro vyhrává a ke každé vlastnosti je „proč“. Položka se zkouší na vymyšleném
// záznamu katalogu (i s volbami – ty v NZ1 žádná skutečná položka nemá).
import { describe, expect, it } from 'vitest';
import { BASE_GRAPHICS } from '../presets/defaults.ts';
import type { Reason } from '../reason.ts';
import type { ResolvedEffect } from '../types.ts';
import { lineMeaningDef } from './meanings.ts';
import { itemLine, itemSpec, itemState, type ItemLayer } from './resolve.ts';
import { ALWAYS, FROM, type DrawItem, type LineMeaningKey } from './types.ts';

const K = 'návrh nastavení zobrazení 2.3';

const SWING: DrawItem = {
  key: 'door.swing',
  kind: 'opening',
  group: 'Dveře',
  label: 'Oblouk otvírání',
  description: 'Půdorys: dráha otvíravého křídla.',
  views: ['plan'],
  line: 'projection',
  defaults: {
    coarse: { visible: true, options: { shape: 'line' } },
    medium: { visible: true, options: { shape: 'arc' } },
    fine: { visible: true, options: { shape: 'arc' } },
  },
  options: { shape: { label: 'Tvar', description: 'čtvrtkruh / úsečka', enum: ['arc', 'line'] } },
};
const ABOVE: DrawItem = { ...SWING, key: 'x.above', label: 'Nad řezem', line: 'above', defaults: ALWAYS };

const WHY: Reason = { level: 1, levelName: 'x', source: 'tovární' };
const factory = (key: LineMeaningKey) => {
  const f = lineMeaningDef(key).factory;
  return { pen: { value: f.pen, why: WHY }, lineType: { value: f.lineType, why: WHY } };
};
const layer = (level: ItemLayer['level'], source: string, items: ItemLayer['items']): ItemLayer => ({
  level,
  levelName: `patro ${level}`,
  source,
  items,
});
const EFFECT: ResolvedEffect = { ...BASE_GRAPHICS, projectionPen: 3, lineColor: '#112233' };
const whyOf = (e: ResolvedEffect) =>
  Object.fromEntries(
    Object.keys(e).map((k) => [k, { level: 3, levelName: 'pravidla', source: 'Elektro' }]),
  ) as Readonly<Record<keyof ResolvedEffect, Reason>>;

describe('návrh nastavení zobrazení 2.3: výpočet hodnot položky kresby', () => {
  it(`${K}: bez úprav platí tovární hodnota katalogu pro podrobnost a význam čáry`, () => {
    const spec = itemSpec(SWING, 'coarse', [], factory);
    expect(spec.visible.value).toBe(true);
    expect(spec.line.value).toBe('projection');
    expect(spec.pen.value).toBe('projection');
    expect(spec.lineType.value).toBe('element');
    expect(spec.options['shape']?.value).toBe('line');
    expect(itemSpec(SWING, 'medium', [], factory).options['shape']?.value).toBe('arc');
    expect(spec.visible.why.source).toMatch(/podrobnost hrubá/);
  });

  it(`${K}: podrobnost je jen předloha – FROM.fine je vidět až při jemné`, () => {
    const axis: DrawItem = { ...ABOVE, defaults: FROM.fine };
    expect(itemSpec(axis, 'medium', [], factory).visible.value).toBe(false);
    expect(itemSpec(axis, 'fine', [], factory).visible.value).toBe(true);
  });

  it(`${K}: vyšší patro vyhrává po vlastnostech a „proč“ říká patro, zdroj a položku`, () => {
    const layers = [
      layer(2, 'styl Studie', { 'door.swing': { pen: 1, lineType: 'dashed' } }),
      layer(3, 'Bourané bez oblouku', { 'door.swing': { visible: false } }),
      layer(4, 'pohled 1.NP', { 'door.swing': { pen: 2, options: { shape: 'line' } } }),
    ];
    const spec = itemSpec(SWING, 'medium', layers, factory);
    expect(spec.pen).toEqual({
      value: 2,
      why: { level: 4, levelName: 'patro 4', source: 'pohled 1.NP · položka Oblouk otvírání' },
    });
    expect(spec.lineType.value).toBe('dashed');
    expect(spec.lineType.why.level).toBe(2);
    expect(spec.visible.value).toBe(false);
    expect(spec.visible.why.source).toBe('Bourané bez oblouku · položka Oblouk otvírání');
    expect(spec.options['shape']).toMatchObject({ value: 'line', why: { level: 4 } });
  });

  it(`${K}: význam „podle prvku“ bere pero, typ čáry a barvu z grafiky prvku i s jejím důvodem`, () => {
    const s = itemState(itemSpec(SWING, 'medium', [], factory), EFFECT, whyOf(EFFECT));
    expect(itemLine(s)?.stroke).toEqual({ pen: 3, color: '#112233', lineType: 'solid' });
    expect(s.why.pen).toMatchObject({ level: 3, source: 'Elektro · pero pohledu prvku' });
    expect(s.why.color.source).toBe('Elektro · barva čáry prvku');
  });

  it(`${K}: význam s vlastním perem a typem (nad řezem) je na grafice prvku nezávislý, barva z prvku`, () => {
    const s = itemState(itemSpec(ABOVE, 'medium', [], factory), EFFECT, whyOf(EFFECT));
    expect(itemLine(s)?.stroke).toEqual({ pen: 5, color: '#112233', lineType: 'dash-double-dot-fine' });
  });

  it(`${K}: položka s vlastním perem má přednost před grafikou celého prvku (rozhodl Code 4)`, () => {
    const spec = itemSpec(SWING, 'medium', [layer(2, 'styl Studie', { 'door.swing': { pen: 1 } })], factory);
    const thick = { ...EFFECT, projectionPen: 7 };
    expect(itemState(spec, thick, whyOf(thick)).pen).toBe(1);
  });

  it(`${K}: skrytý prvek skryje i položku a důvod je u prvku; skrytá položka = žádná čára`, () => {
    const spec = itemSpec(SWING, 'medium', [], factory);
    const gone = { ...EFFECT, visible: false };
    const s = itemState(spec, gone, whyOf(gone));
    expect(itemLine(s)).toBeNull();
    expect(s.why.visible.source).toBe('Elektro · prvek je skrytý');
    const off = itemSpec(SWING, 'medium', [layer(2, 'styl', { 'door.swing': { visible: false } })], factory);
    expect(itemLine(itemState(off, EFFECT, whyOf(EFFECT)))).toBeNull();
  });

  it(`${K}: jiný význam čáry u položky (line) změní pero a typ podle tabulky významů`, () => {
    const spec = itemSpec(SWING, 'medium', [layer(2, 'styl', { 'door.swing': { line: 'hidden' } })], factory);
    expect(spec.lineType.value).toBe('dashed');
    expect(spec.pen.value).toBe('projection');
  });

  it(`${K}: volba, kterou položka nevyhlásila, se nepoužije`, () => {
    const spec = itemSpec(
      SWING,
      'medium',
      [layer(2, 'styl', { 'door.swing': { options: { x: 1 } } })],
      factory,
    );
    expect(Object.keys(spec.options)).toEqual(['shape']);
  });
});
