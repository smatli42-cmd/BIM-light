import { buildSample, findSample, sequentialIds, type Model, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { tokens } from '../shell/keys.ts';
// Napřed záložky okna: moduly okna se importují do kruhu a odtud se načtou ve správném pořadí.
import '../type-kinds.ts';
import { beamDefs, beamHelp, beamSums, massText } from './beam-fields.ts';
import * as beams from './beam-views.ts';
import { dimFieldOf } from '../shell/kind.ts';
import { railingDefs, railingHelp, railingSums } from './railing-fields.ts';
import * as railings from './railing-views.ts';

const M = 'maketa-editor-typu-ostatni';
const m = buildSample(findSample('editor-typu-tramy') as Sample, sequentialIds());
const BEAM_KIND = { ...beams, defs: beamDefs, help: beamHelp, types: m.beamTypes };
const RAILING_KIND = { ...railings, defs: railingDefs, help: railingHelp, types: m.railingTypes };
const KINDS = [BEAM_KIND, RAILING_KIND];
const all = KINDS.flatMap((kind) => Object.values(kind.types).map((t) => ({ kind, id: t.id, mark: t.mark })));
const idOf = (mark: string) => all.find((x) => x.mark === mark)!.id;
const beam = (mark: string) => m.beamTypes[idOf(mark)]!;
const railing = (mark: string) => m.railingTypes[idOf(mark)]!;
const pictures = (kind: (typeof KINDS)[number], id: string, model: Model = m) =>
  kind.views(model, id).map((v) => ({ id: v.id, svg: v.draw({ w: 620, h: 480 }, false) }));
const keysOf = (svg: string) =>
  new Set([...svg.matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? '')));

describe(`${M}: trámy a zábradlí`, () => {
  it(`${M} 1: každé číselné pole má větu pod náhled a díl ve svém pohledu`, () => {
    const lost = all.flatMap(({ kind, id, mark }) => {
      const help = kind.help(m, id);
      const seen = new Map(pictures(kind, id).map((p) => [p.id, keysOf(p.svg)]));
      return kind
        .defs(m, id)
        .filter((d) => d.id !== 'railing-type-post')
        .filter((d) => !(d.k in help) || !seen.get(d.v ?? '')?.has(d.k))
        .map((d) => `${mark} ${d.id} (${d.k})`);
    });
    expect(lost).toEqual([]);
  });

  it(`${M} 2.4 a 2.5: pohledy podle druhu; obrázky bez pevných barev a s čísly`, () => {
    const ids = (kind: (typeof KINDS)[number], mark: string) => pictures(kind, idOf(mark)).map((p) => p.id);
    expect(ids(BEAM_KIND, 'T1')).toEqual(['pr', 'zb', 'kr', 'd3']);
    expect(ids(RAILING_KIND, 'Z1')).toEqual(['po', 're', 'sch', 'd3']);
    for (const { kind, id, mark } of all)
      for (const p of pictures(kind, id)) {
        expect(p.svg, `${mark} ${p.id}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(p.svg, `${mark} ${p.id}`).not.toMatch(/(?:fill|stroke)="#|rgb\(/);
      }
  });

  it(`${M} 2.5: krajní typy zábradlí se nakreslí taky (bez sloupků, bez výplně, ohyb madla)`, () => {
    const z = railing('Z1');
    const odd = {
      ...z,
      end: 'down' as const,
      posts: { ...z.posts, width: 0, depth: 0 },
      infill: { ...z.infill, kind: 'none' as const },
    };
    const model = { ...m, railingTypes: { ...m.railingTypes, [z.id]: odd } };
    for (const p of pictures(RAILING_KIND, z.id, model)) expect(p.svg, p.id).not.toMatch(/NaN|undefined/);
    expect(railingSums(model, odd)).toMatchObject({ post: 'bez sloupků', fill: 'bez výplně' });
  });

  it(`${M} 2.5: značky zakončení jsou na obou koncích i při ohybu a přesahu jen na jednom`, () => {
    const z = railing('Z1');
    const marks = (extensionStart: number, extensionEnd: number) => {
      const t = { ...z, end: 'down' as const, extensionStart, extensionEnd };
      const model = { ...m, railingTypes: { ...m.railingTypes, [z.id]: t } };
      const svg = pictures(RAILING_KIND, z.id, model)[0]!.svg;
      return [...svg.matchAll(/class="he" data-d="endk" d="M([\d.]+)/g)].map((x) => Number(x[1]));
    };
    for (const [left = 0, right = 0] of [marks(0, 300), marks(300, 0), marks(0, 0), marks(300, 300)])
      expect(right - left).toBeGreaterThan(200);
  });

  it(`${M} 1: kóta v náhledu patří svému poli; výška zábradlí se jen čte`, () => {
    const field = (kind: (typeof KINDS)[number], mark: string, d: string) =>
      dimFieldOf(null as never, kind.defs(m, idOf(mark)), d)?.id ?? null;
    expect(field(BEAM_KIND, 'T9', 'tf')).toBe('beam-type-profile-tf');
    expect(field(RAILING_KIND, 'Z1', 'gap')).toBe('railing-type-gap');
    expect(field(RAILING_KIND, 'Z1', 'post')).toBe('railing-type-post-d');
    expect(field(RAILING_KIND, 'Z1', 'hgt')).toBeNull();
  });

  it(`${M} 2.4: seznam trámů podle materiálu a souhrny sekcí`, () => {
    expect(BEAM_KIND.groups(m).map((g) => [g.title, g.rows.length])).toEqual([
      ['Dřevěné', 8],
      ['Ocelové', 2],
      ['Ostatní', 0],
    ]);
    expect(beamSums(m, beam('T1'))).toMatchObject({
      section: 'obdélník 80 × 160 · 128 cm²',
      ends: 'začátek svisle · konec svisle',
      role: 'krokev',
    });
    expect(RAILING_KIND.groups(m)[0]?.rows.map((r) => r.size)).toEqual([
      'madlo Ø42 · mezera 80',
      'madlo Ø42 · lanka po 100',
      'sklo 12 · madlo 40 × 40',
    ]);
    expect(railingSums(m, railing('Z1')).post).toMatch(/^jekl 40 × 40 · po 1\s200 · z boku$/);
  });

  it(`${M} 2.4: hmotnost jen z objemové hmotnosti materiálu; když chybí, souhrn to řekne`, () => {
    const t = beam('T1');
    expect(massText(m, t)).toBe('5,4 kg/m');
    const { density: _, ...bare } = m.materials[t.materialId]!;
    const model = { ...m, materials: { ...m.materials, [t.materialId]: bare } } as Model;
    expect(massText(model, t)).toBeNull();
    expect(beamSums(model, t).material).toContain('chybí objemová hmotnost');
  });
});
