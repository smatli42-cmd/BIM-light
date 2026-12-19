import { describe, expect, it } from 'vitest';
import { cleanSheet } from './clean.ts';
import { sheetLayout } from './regions.ts';
import { composeAccents, fixAccents } from './text-accents.ts';
import type { RawPath, RawSheet, RawText } from './types.ts';

const txt = (str: string, x: number, y: number, width = str.length * 2.5): RawText => ({
  layer: 'L',
  color: '#000000',
  str,
  at: { x, y },
  angle: 0,
  height: 3.5,
  width,
});

describe('fronta-nalezu-2 PK-12: diakritika v textech z PDF', () => {
  it('PK-12: oddělený akcent v řetězci se složí s písmenem (PU˚DORYS → PŮDORYS)', () => {
    expect(composeAccents('PU˚DORYS')).toBe('PŮDORYS');
    expect(composeAccents('R\u02C7EZ A-A')).toBe('ŘEZ A-A');
    expect(composeAccents('ˇREZ')).toBe('ŘEZ');
    expect(composeAccents('POHLED Z CˇELA')).toBe('POHLED Z ČELA');
    expect(composeAccents('ZA´KLADNI´')).toBe('ZÁKLADNÍ');
    expect(composeAccents('U\u030AHEL')).toBe('ŮHEL');
    expect(composeAccents('úhel 45°')).toBe('úhel 45°');
  });

  it('PK-12: samostatný text s akcentem nad písmenem jiného textu se k němu připojí', () => {
    const out = fixAccents([txt('PUDORYS', 10, 10, 7 * 2.5), txt('˚', 10 + 2.5, 10.4, 1)]);
    expect(out.texts.map((t) => t.str)).toEqual(['PŮDORYS']);
    expect(out.fixed).toBe(1);
  });

  it('PK-12: název oblasti s rozpadlou diakritikou dá druh pohledu (půdorys)', () => {
    const box = (x: number, y: number): RawPath => ({
      layer: 'L',
      color: '#000000',
      width: 0.25,
      dash: null,
      paint: 'stroke',
      subpaths: [
        [
          { a: { x, y }, b: { x: x + 60, y } },
          { a: { x: x + 60, y }, b: { x: x + 60, y: y + 40 } },
          { a: { x: x + 60, y: y + 40 }, b: { x, y: y + 40 } },
          { a: { x, y: y + 40 }, b: { x, y } },
        ],
      ],
    });
    const raw = {
      size: { w: 420, h: 297 },
      layers: [],
      paths: [box(50, 100)],
      texts: [txt('PU', 50, 92, 5), txt('˚', 52.5, 92, 0.8), txt('DORYS', 55, 92)],
      images: 0,
    } satisfies RawSheet;
    const sheet = cleanSheet(raw);
    const r = sheetLayout(sheet).regions.find((x) => x.members.length > 1);
    expect(r?.title).toBe('PŮDORYS');
    expect(r?.kind).toBe('plan');
  });
});
