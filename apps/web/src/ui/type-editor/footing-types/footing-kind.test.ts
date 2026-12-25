// Karta Základy v Editoru typů (docs/maketa-zaklady.md E1–E3): pole, náhledy a úpravy částí.
import {
  buildSample,
  findSample,
  sequentialIds,
  type FootingType,
  type Id,
  type Sample,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import { tokens } from '../shell/keys.ts';
import '../type-kinds.ts';
import { footingDefs, footingSize, footingSums } from './footing-fields.ts';
import { FOOTING_KIND } from './footing-kind.tsx';
import { padShaped, padSums, withUnder } from './pad-fields.ts';
import {
  moved,
  patched,
  reshaped,
  restTo,
  switchedWidth,
  withCopy,
  withModule,
  withNew,
} from './parts-edit.ts';

const M = 'maketa-zaklady';
const m = buildSample(findSample('zaklady-typy') as Sample, sequentialIds());
const type = (mark: string) => Object.values(m.footingTypes).find((t) => t.mark === mark)!;
const all = Object.values(m.footingTypes);
const pads = buildSample(findSample('zaklady-patky') as Sample, sequentialIds());
const pad = () => Object.values(pads.footingTypes).find((t) => t.shape === 'pad')!;
const svgs = (id: Id, model = m) =>
  FOOTING_KIND.views(model, id, null as never).map((v) => ({
    id: v.id,
    svg: v.draw({ w: 620, h: 480 }, false),
  }));
const heights = (parts: readonly { height: number | 'rest' }[]) => parts.map((p) => p.height);

describe(`${M} E1–E3: karta Základy`, () => {
  it(`${M} E1: seznam a souhrny jako v maketě`, () => {
    expect(all.map((t) => [t.mark, t.name, footingSize(t)])).toEqual([
      ['Z1', 'Pas 600 s bedněním', '600 × 500 + 300'],
      ['Z2', 'Pas 400 bez nadezdívky', '400 × zbytek výšky'],
      ['Z3', 'Pas stupňovitý 800', '800 / 500 + 300'],
    ]);
    expect(footingSums(type('Z1'))).toEqual({
      parts: 'ztracené bednění 300 · pas 600 × 500',
      axis: 'na střed zdiva · přesah konce 150',
      levels: 'pod deskou · modul 250',
      earth: 'není',
      cover: 'není',
      props: 'C16/20 – XC2 · IfcFooting',
    });
  });

  it(`${M}: každé číselné pole má kótu ve svém náhledu a větu pod ním`, () => {
    const lost = all.flatMap((t) => {
      const help = FOOTING_KIND.help(m, t.id);
      const seen = new Map(
        svgs(t.id).map((p) => [
          p.id,
          new Set([...p.svg.matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? ''))),
        ]),
      );
      return footingDefs(m, t.id)
        .filter((d) => d.value !== 0)
        .filter((d) => {
          // Řádek pole zvýrazní celou míru (přesah, šířku), kóta v náhledu má navíc svou stranu.
          const keys = tokens(d.k).map((k) => k.replace(/(?<=\d)(l|r|f|min)$/, ''));
          return !keys.some((k) => k in help) || !keys.some((k) => seen.get(d.v ?? '')?.has(k));
        })
        .map((d) => `${t.mark} ${d.id} (${d.k})`);
    });
    expect(lost).toEqual([]);
  });

  it(`${M}: náhledy Řez, Roh a T, 3D bez pevných barev a chybných čísel`, () => {
    for (const t of all) {
      expect(svgs(t.id).map((p) => p.id)).toEqual(['re', 'pu', 'd3']);
      for (const p of svgs(t.id)) {
        expect(p.svg, `${t.mark} ${p.id}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(p.svg, `${t.mark} ${p.id}`).not.toMatch(/(?:fill|stroke)="#|rgb\(/);
      }
    }
  });
});

describe(`${M} E4: typ patky`, () => {
  it(`${M} E4: skupina Patky, souhrny a počet jako v maketě`, () => {
    const t = pad();
    const [strips, own] = FOOTING_KIND.groups(pads);
    expect(strips?.title).toBe('Pasy');
    expect(own).toMatchObject({ title: 'Patky', rows: [{ mark: 'P1', count: 2, size: 'prostý beton' }] });
    expect(FOOTING_KIND.words?.(pads, t.id).count(2)).toBe('2 patky');
    expect(padSums(t)).toEqual({
      shape: 'obdélník 500 × 500 × 800',
      place: 'na střed',
      under: 'žádné',
      props: 'C16/20 – XC2 · IfcFooting',
    });
    expect(svgs(t.id, pads).map((p) => p.id)).toEqual(['re', 'pu', 'd3']);
    for (const p of svgs(t.id, pads)) expect(p.svg, p.id).not.toMatch(/NaN|undefined|Infinity|url\(#null/);
  });

  it(`${M} E4: řez má sloupek, kotvení, šířku a výšku; pole mění typ příkazem`, () => {
    const t = pad();
    const re = svgs(t.id, pads)[0]?.svg ?? '';
    expect(re).toContain('sloupek – vlastní prvek');
    expect(re).toContain('data-d="anch"');
    expect(re).toMatch(/>500</);
    expect(re).toMatch(/>800</);
    const s = new Session(pads);
    const width = FOOTING_KIND.defs(pads, t.id).find((d) => d.id === 'footing-pad-width')!;
    expect(s.run(width.command, width.params(600))).toMatchObject({ ok: true });
    expect(s.model.footingTypes[t.id]).toMatchObject({
      name: 'Patka 600 × 500',
      parts: [{ width: { fixed: 600 } }],
    });
  });

  it(`${M} E4: stupňovitá patka a podkladní vrstva projdou příkazem a mají kóty v řezu`, () => {
    const t = pad();
    const s = new Session(pads);
    const now = () => s.model.footingTypes[t.id]!;
    expect(s.run('footingType.update', { typeId: t.id, parts: padShaped(t, 'step') })).toMatchObject({
      ok: true,
    });
    expect(now().parts[0]).toMatchObject({ profile: 'step', topWidth: { fixed: 300 } });
    expect(s.run('footingType.update', { typeId: t.id, parts: withUnder(now()) })).toMatchObject({
      ok: true,
    });
    expect(padSums(now()).under).toBe('podkladní vrstva 100');
    const under = FOOTING_KIND.defs(s.model, t.id).find((d) => d.id === 'footing-under-2-over')!;
    expect(under.value).toBe(100);
    expect(s.run(under.command, under.params(50))).toMatchObject({ ok: true });
    expect(now().parts[1]?.width).toEqual({ fixed: 600 });
    expect(svgs(t.id, s.model)[0]?.svg).toContain('data-d="u2"');
  });
});

describe(`${M} E1: úpravy částí`, () => {
  const z1 = type('Z1');
  const run = (t: FootingType, parts: unknown) => {
    const s = new Session(m);
    return s.run('footingType.update', { typeId: t.id, parts });
  };

  it(`${M} E1: přesun, kopie, přidání; výsledek příkaz přijme`, () => {
    expect(heights(moved(z1, 0, 1) ?? [])).toEqual([500, 'rest']);
    expect(moved(z1, 0, -1)).toBeNull();
    expect(heights(withCopy(z1, 0))).toEqual(['rest', 500, 500]);
    expect(withNew(z1, 1).at(-1)).toMatchObject({ name: 'Podkladní vrstva', height: 100 });
    for (const parts of [moved(z1, 0, 1), withCopy(z1, 0), withCopy(z1, 1), withNew(z1, 1)])
      expect(run(z1, parts)).toMatchObject({ ok: true });
  });

  it(`${M} E1: přepnutí šířky a tvaru nechá pas na vzorové stěně stejně široký`, () => {
    const pas = z1.parts[1]!;
    expect(switchedWidth(pas.width, 'fixed')).toEqual({ fixed: 600 });
    expect(switchedWidth({ fixed: 600 }, 'host')).toEqual({ from: 'host', left: 150, right: 150, min: 500 });
    const step = reshaped(pas, 'step');
    expect(run(z1, [z1.parts[0], { ...pas, ...step }])).toMatchObject({ ok: true });
  });

  it(`${M} E3: zbytek výšky převezme jiná část, dosavadní dostane výšku z náhledu; modul 0 = nedělit`, () => {
    const next = restTo(z1, 1);
    expect(heights(next)).toEqual([500, 'rest']);
    expect(next[1]).toMatchObject({ module: 250 });
    expect(heights(restTo(z1, -1))).toEqual([500, 500]);
    expect(withModule(z1, 0, 0)[0]).not.toHaveProperty('module');
    for (const parts of [next, restTo(z1, -1), withModule(z1, 0, 0)])
      expect(run(z1, parts)).toMatchObject({ ok: true });
  });
});

describe('navrh-zaklady Z4: zemnicí pásek a izolace v typu', () => {
  const v = buildSample(findSample('zaklady-vykres') as Sample, sequentialIds());
  const strip = Object.values(v.footingTypes).find((t) => t.earthStrip)!;

  it('maketa-zaklady E1: souhrny, pole a náhled mají pásek i vrstvy izolace se stejným klíčem', () => {
    expect(footingSums(strip)).toMatchObject({ earth: 'FeZn 30 × 4 · krytí 50', cover: '4 + 120 mm' });
    const defs = footingDefs(v, strip.id);
    expect(defs.find((d) => d.id === 'footing-type-earth-cover')?.value).toBe(50);
    const thick = defs.find((d) => d.id === 'footing-cover-2')!;
    expect(thick.params(140)).toMatchObject({ cover: [{ thickness: 4 }, { thickness: 140 }] });
    const svg = svgs(strip.id, v).find((x) => x.id === 're')!.svg;
    for (const k of ['zem', 'iz1', 'iz2']) expect(svg).toContain(`data-d="${k}"`);
  });

  it('maketa-zaklady E1: typ bez pásku a izolace je v náhledu nemá', () => {
    const svg = svgs(type('Z1').id).find((x) => x.id === 're')!.svg;
    expect(svg).not.toContain('data-d="zem"');
    expect(svg).not.toContain('data-d="iz1"');
  });
});

const T = 'navrh-zaklady zkosený tvar';

describe(`${T}: Editor typů`, () => {
  const house = buildSample(findSample('zaklady-zkosene') as Sample, sequentialIds());
  const types = Object.values(house.footingTypes);
  const strip = types.find((t) => t.shape !== 'pad' && t.parts.some((p) => p.profile === 'taper'))!;
  const pad = types.find((t) => t.shape === 'pad')!;
  const set = (s: Session, id: Id, field: string, v: number) => {
    const d = FOOTING_KIND.defs(s.model, id).find((x) => x.id === field)!;
    return s.run(d.command, d.params(v));
  };

  it(`${T}: pas – pole mění šířku dole i nahoře, svislou část a zkosení`, () => {
    const s = new Session(house);
    const part = () => s.model.footingTypes[strip.id]!.parts[1]!;
    expect(footingSize(strip)).toBe('800 / 400 + 300');
    expect(set(s, strip.id, 'footing-part-2-upright', 300)).toMatchObject({ ok: true });
    expect(part()).toMatchObject({ height: 550, taperHeight: 250 });
    expect(set(s, strip.id, 'footing-part-2-taper', 300)).toMatchObject({ ok: true });
    expect(part()).toMatchObject({ height: 600, taperHeight: 300 });
    expect(set(s, strip.id, 'footing-part-2-top-left', 80)).toMatchObject({ ok: true });
    expect(part().topWidth).toMatchObject({ left: 80, right: 50 });
    expect(set(s, strip.id, 'footing-part-2-top-left', 900)).toMatchObject({ ok: false });
  });

  it(`${T}: patka – pole mění rozměr nahoře i výšky, délka nahoře se šířkou nehne`, () => {
    const s = new Session(house);
    const part = () => s.model.footingTypes[pad.id]!.parts[0]!;
    expect(padSums(pad).shape).toBe('zkosená 700 × 700 × 800');
    set(s, pad.id, 'footing-pad-top-length', 400);
    expect(part()).toMatchObject({ topWidth: { fixed: 300 }, topLength: 400 });
    set(s, pad.id, 'footing-pad-upright', 200);
    expect(part()).toMatchObject({ height: 700, taperHeight: 500 });
    set(s, pad.id, 'footing-pad-width', 250);
    expect(part()).toMatchObject({ width: { fixed: 250 }, topWidth: { fixed: 250 } });
  });

  it(`${T}: mezi obdélníkem, stupněm a zkosením se přepíná tam i zpět`, () => {
    const s = new Session(house);
    for (const [from, to] of [
      ['taper', 'step'],
      ['step', 'taper'],
      ['taper', 'rect'],
      ['rect', 'taper'],
    ] as const) {
      const [t, p] = [s.model.footingTypes[strip.id]!, s.model.footingTypes[pad.id]!];
      expect([t.parts[1]!.profile, p.parts[0]!.profile]).toEqual([from, from]);
      const parts = patched(t, 1, reshaped(t.parts[1]!, to));
      expect(s.run('footingType.update', { typeId: t.id, parts })).toMatchObject({ ok: true });
      expect(s.run('footingType.update', { typeId: p.id, parts: padShaped(p, to) })).toMatchObject({
        ok: true,
      });
      const under = withUnder(s.model.footingTypes[pad.id]!);
      expect(new Session(s.model).run('footingType.update', { typeId: p.id, parts: under }).ok).toBe(true);
    }
  });

  it(`${T}: náhledy mají kóty zkosení, hrany boků v půdorysu a klíč každého pole`, () => {
    for (const t of [strip, pad]) {
      const views = svgs(t.id, house);
      for (const v of views) expect(v.svg, v.id).not.toMatch(/NaN|undefined|Infinity/);
      const seen = new Set(
        views.flatMap((v) => [...v.svg.matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? ''))),
      );
      const help = FOOTING_KIND.help(house, t.id);
      const lost = FOOTING_KIND.defs(house, t.id)
        .filter((d) => /upright|taper|top-/.test(d.id))
        .filter((d) => {
          const keys = tokens(d.k).map((k) => k.replace(/(?<=\d)(l|r|f|min)$/, ''));
          return !keys.some((k) => seen.has(k) && k in help);
        })
        .map((d) => d.id);
      expect(lost).toEqual([]);
    }
  });
});
