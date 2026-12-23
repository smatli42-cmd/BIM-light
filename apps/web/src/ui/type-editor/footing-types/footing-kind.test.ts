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
import { moved, reshaped, restTo, switchedWidth, withCopy, withModule, withNew } from './parts-edit.ts';

const M = 'maketa-zaklady';
const m = buildSample(findSample('zaklady-typy') as Sample, sequentialIds());
const type = (mark: string) => Object.values(m.footingTypes).find((t) => t.mark === mark)!;
const all = Object.values(m.footingTypes);
const svgs = (id: Id) =>
  FOOTING_KIND.views(m, id, null as never).map((v) => ({ id: v.id, svg: v.draw({ w: 620, h: 480 }, false) }));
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
