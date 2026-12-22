import {
  BEAM_ROLES,
  beamFrame,
  buildSample,
  findSample,
  sequentialIds,
  type Beam,
  type BeamRole,
  type Sample,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { braceView, cutLine, draftBeam, signedSlope, trussView } from './beam-view.ts';
import { roleCounts } from './Header.tsx';
import { axisZones, turner } from './dia-section.ts';
import { memberPicture, memberThumb } from './picture.ts';
import { bracePlaces, collarHeights } from './sections-member.tsx';
import { axisSummary } from './sections-beam.tsx';

const P = 'maketa panelu trámů';
const s = new Session(buildSample(findSample('panel-tramu') as Sample, sequentialIds()));
const beams = Object.values(s.model.elements).filter((e): e is Beam => e.category === 'beam');
const of = (role: BeamRole) => beams.filter((b) => b.role === role);
const first = (role: BeamRole) => of(role)[0] as Beam;

describe(`${P}: obrázky z rozměrů vybraného trámu`, () => {
  it(`${P} / část 3: každý z 12 prvků má vlastní velký i malý obrázek, barvy jen z motivu`, () => {
    const big = BEAM_ROLES.map((r) => memberPicture(r, 249, 150));
    expect(new Set(big).size).toBe(12);
    expect(new Set(BEAM_ROLES.map((r) => memberThumb(r, 76, 46))).size).toBe(12);
    for (const svg of big) expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });

  it(`${P} / zadání: mezipaměť podle prvku, průřezu a sklonu; jiný průřez = jiný obrázek`, () => {
    const at = (sec: [number, number], slope: number) => memberPicture('rafter', 249, 150, { sec, slope });
    expect(at([100, 200], 40)).toBe(at([100, 200], 40));
    expect(at([100, 200], 40)).not.toBe(at([160, 200], 40));
    expect(at([100, 200], 40)).not.toBe(at([100, 200], 25));
  });

  it(`${P} / pravidlo 2: rozepsaná výška konce mění sklon obrázku, ne model`, () => {
    const b = { ...first('beam'), start: { x: 0, y: 0, z: 0 }, end: { x: 3000, y: 0, z: 0 } };
    expect(signedSlope(b)).toBe(0);
    expect(signedSlope(draftBeam(b, { 'beam-end-z': 3000 }))).toBeCloseTo(45);
    expect(signedSlope(draftBeam(b, { 'beam-end-z': -3000 }))).toBeCloseTo(-45);
    expect(b.end.z).toBe(0);
  });

  it(`${P} / část 3: řez konce krokve je svislý jako v modelu, kolmý řez se nekreslí`, () => {
    const b = { ...first('rafter'), endCut: { kind: 'vertical' as const } };
    const line = cutLine(s.model, b, 'end') as [number, number];
    expect(Math.abs(line[0])).toBeCloseTo(0);
    expect(Math.abs(line[1])).toBeCloseTo(1);
    expect(cutLine(s.model, { ...b, endCut: { kind: 'square' } }, 'end')).toBeNull();
    const level = cutLine(s.model, { ...b, endCut: { kind: 'horizontal' } }, 'end') as [number, number];
    expect(Math.abs(level[1])).toBeCloseTo(0);
  });

  it(`${P} / část 3: průřez je pohled od začátku ke konci – kladné natočení po směru hodin jako v jádru`, () => {
    // Trám ve směru +x, pohled od začátku: vlevo je +y, nahoře +z.
    const f = beamFrame({ x: 0, y: 0, z: 0 }, { x: 1000, y: 0, z: 0 }, 30);
    expect(f.left.z).toBeGreaterThan(0);
    // Levý bok jde nahoru i na obrázku (osa y obrazovky dolů).
    expect(turner([0, 0], 30)([-10, 0])[1]).toBeCloseTo(-5);
  });

  it(`${P} / pravidlo 5: klikací třetiny průřezu vyplní celou plochu i u úzkého trámu`, () => {
    for (const size of [8, 30, 70]) {
      const z = axisZones(84, size);
      expect(z.reduce((a, b) => a + b, 0)).toBeCloseTo(84);
      expect(Math.min(...z)).toBeGreaterThan(5);
    }
  });
});

describe(`${P}: co panel ukáže`, () => {
  it(`${P} / A3: pásek – výška, úhel a spoj ze skutečného trámu; rozepsaný úhel mění spoj`, () => {
    const locked = beams.find((b) => b.generator?.locked) as Beam;
    const v = braceView(s.model, locked, {});
    expect(v).toMatchObject({ angle: 50, foot: 1500 });
    const other = braceView(s.model, locked, { 'brace-angle': 60 });
    expect(other?.angle).toBe(60);
    expect(other?.arm).toBeLessThan(v?.arm ?? 0);
  });

  it(`${P} / A8: plná vazba – pořadí na hřebeni a počet trámů`, () => {
    const t = trussView(s.model, first('post'));
    expect(t?.count).toBeGreaterThan(1);
    expect(t?.beams).toBeGreaterThan(5);
    expect(trussView(s.model, first('beam'))).toBeNull();
  });

  it(`${P} / část 1: sekce Pásek a Kleštiny i pro víc prvků najednou, u smíšeného výběru ne`, () => {
    expect(bracePlaces(s, of('brace').slice(0, 3))).toHaveLength(3);
    expect(bracePlaces(s, [first('brace'), first('post')])).toBeNull();
    const pair = of('collar').filter((b) => b.place?.kind === 'collar');
    expect(collarHeights(pair)).toEqual([2900, 2900]);
    expect(collarHeights(of('collar'))).toBeNull();
  });

  it(`${P} / A6: víc trámů – počty podle prvku a různé hodnoty v souhrnu`, () => {
    const some = [...of('rafter').slice(0, 5), ...of('purlin').slice(0, 2)];
    expect([...roleCounts(some)]).toEqual([
      ['rafter', 5],
      ['purlin', 2],
    ]);
    expect(
      axisSummary([
        { ...first('rafter'), vAlign: 'top' },
        { ...first('rafter'), vAlign: 'bottom' },
      ]),
    ).toBe('různé');
  });
});
