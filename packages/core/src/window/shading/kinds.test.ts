// Roleta a screen, meze výroby a do čeho kastlík naráží (docs/navrh-venkovni-zaluzie.md, dávka 4 a Na co program upozorní).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { openingWarnings } from '../../opening/warnings.ts';
import { drawSection } from '../../section/draw.ts';
import { shadingSetup, WALLS } from '../../testing/shading-fixture.ts';
import { blindParts } from './parts.ts';
import { shadingFaces } from './elevation.ts';
import { shadingSolids } from './solids.ts';

const T = 'návrh venkovních žaluzií';
type Setup = ReturnType<typeof shadingSetup>;
const warned = (s: Setup) => openingWarnings(s.f.model, s.op());

describe(`${T}: roleta a screen`, () => {
  it(`${T} / roleta: čtvercová schránka podle výšky – okno 1 500 má 150, portál 2 400 má 165`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'roller' });
    expect(s.box()).toMatchObject({ stack: 150, height: 170, rear: 50, problems: [] });
    expect(s.box().depth).toEqual([20, 170]);
    const door = shadingSetup({ height: 2400 });
    door.shade({ kind: 'roller' });
    expect(door.box()).toMatchObject({ stack: 165, height: 180 });
  });

  it(`${T} / screen: box 110 bez ohledu na výšku okna`, () => {
    for (const height of [1500, 2400]) {
      const s = shadingSetup({ height });
      s.shade({ kind: 'screen' });
      expect(s.box()).toMatchObject({ stack: 110, height: 130, rear: 90 });
    }
  });

  it(`${T} / příklad 7: roleta stažená z 50 % zakryje horních 735; roleta má spáry, látka jen lištu`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'roller', drawn: 50 });
    expect(blindParts(s.box()).bottom).toBe(735);
    const lines = () => shadingFaces(s.box()).find((x) => x.role === 'blind')?.lines.length ?? 0;
    expect(lines()).toBeGreaterThan(10);
    s.shade({ kind: 'screen' });
    expect(lines()).toBe(1);
    s.shade({ drawn: 0 });
    expect(shadingFaces(s.box()).map((x) => x.role)).toEqual(['rail', 'rail']);
  });

  it(`${T} / roleta v řezu: schránka s návinem, stažená má plochu pod kastlíkem; ve 3D také`, () => {
    const s = shadingSetup();
    const x = s.op().offset + 750;
    const drawn = () => {
      const [id] = s.f.run('section.create', {
        start: vec(x, -2000),
        end: vec(x, 2000),
        styleId: s.f.style('Projekt'),
      });
      const all = drawSection(s.f.model, id as string).primitives;
      return all.filter((p) => p.source.role === 'žaluzie v řezu');
    };
    s.shade({ kind: 'roller' });
    expect(drawn()).toHaveLength(2);
    const parts = shadingSolids(s.f.model, s.op()).filter((p) => p.role === 'blind').length;
    s.shade({ drawn: 60 });
    expect(drawn()).toHaveLength(4);
    expect(shadingSolids(s.f.model, s.op()).filter((p) => p.role === 'blind')).toHaveLength(parts + 2);
  });

  it(`${T} / přiznaná roleta: krycí kastlík je sám schránkou, nekreslí se dvakrát`, () => {
    const s = shadingSetup({ layers: WALLS.bare, frame: 200 });
    s.shade({ kind: 'roller' });
    const { head } = blindParts(s.box());
    expect(s.box()).toMatchObject({ mount: 'exposed', height: 140, stack: 138 });
    expect(head.z1 - head.z0).toBe(0);
  });
});

describe(`${T}: Na co program upozorní`, () => {
  it(`${T} / rozměr mimo výrobu: šířka pod 600, klika nad 8 m², Z-70 nad 18 m²`, () => {
    const at = (width: number, height: number, shading: object) => {
      const s = shadingSetup({ width, height, offset: 3500 });
      s.shade({ kind: 'Z-90', ...shading });
      return s.box().problems.map((p) => p.kind);
    };
    expect(at(690, 1500, {})).toEqual(['width']);
    expect(at(4800, 2000, {})).toEqual([]);
    expect(at(4800, 2000, { control: 'crank' })).toEqual(['crank']);
    expect(at(7000, 2400, { kind: 'Z-70' })).toEqual(['width', 'area']);
    expect(at(7000, 2400, {})).toEqual(['width']);
  });

  it(`${T} / kastlík naráží na okno nad sebou; po odebrání stínění upozornění zmizí`, () => {
    const s = shadingSetup({ height: 1000 });
    const [, t] = s.f.run('window.place', { wallId: s.w, template: 'okno-2k', offset: 5500, sill: 100 });
    s.f.run('windowType.update', { typeId: t, height: 600 });
    s.f.run('window.place', { wallId: s.w, typeId: t, offset: s.op().offset, sill: 1200 });
    s.shade({ kind: 'Z-90' });
    expect(warned(s).join()).toMatch(/naráží na jiný otvor/);
    // Okno v jiné variantě s hlavním modelem nestojí zároveň.
    const m = s.f.model;
    const inVariant = Object.values(m.openings).map((o) =>
      o.id === s.id || o.hostId !== s.w || o.offset > 5000
        ? o
        : { ...o, variant: { kind: 'variant' as const, setId: 'x', variantId: 'B' } },
    );
    const other = { ...m, openings: Object.fromEntries(inVariant.map((o) => [o.id, o])) };
    expect(openingWarnings(other, s.op())).toEqual([]);
    s.shade(null);
    expect(warned(s)).toEqual([]);
  });

  it(`${T} / kastlík naráží na balkonovou desku, strop k nosné stěně nevadí`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    const [a, b] = [s.reveal().place, s.box()];
    const out = (v: number) => a.vExt + a.inward * v;
    const slab = (from: number, to: number) => {
      const ys = [out(from), out(to)].map((v) => Math.round(v));
      const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
      s.f.run('slab.create', {
        ...{ storeyId: s.f.storeyId, typeId: Object.keys(s.f.model.slabTypes)[0] },
        outline: [vec(2000, y0), vec(6000, y0), vec(6000, y1), vec(2000, y1)],
        topOffset: a.bottom + b.top,
      });
    };
    slab(b.core, b.core + 300);
    expect(warned(s)).toEqual([]);
    slab(-1000, b.core);
    expect(warned(s).join()).toMatch(/naráží na desku/);
  });

  it(`${T} / kastlík výš než stěna: řekne o kolik`, () => {
    const s = shadingSetup({ height: 2750 });
    s.shade({ kind: 'Z-90' });
    expect(warned(s).join()).toMatch(/přesahuje horní hranu stěny o \d+ mm/);
  });
});
