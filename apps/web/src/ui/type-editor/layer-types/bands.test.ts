// Výškové pásy a zakončení vrstev v Editoru typů (docs/editor-typu-skladby.md, scéna steny-pasy).
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { bandKey, wrapTile } from '../../layer-picture/index.ts';
import { tokens } from '../shell/keys.ts';
import { compositionOf, type TypeRef } from './ctx.ts';
import { numDefs } from './fields.ts';
import { helpOf } from './help.ts';
import { bandsSum, endsSum } from './summary.ts';
import { layerPictures } from './views.ts';

const DOC = 'editor-typu-skladby / pásy';
const m = buildSample(findSample('steny-pasy') as Sample, sequentialIds());
const typeOf = (name: string) => Object.values(m.wallTypes).find((t) => t.name === name)!;
const t = typeOf('Obvodová se soklem 300');
const r = (band: number, id = t.id): TypeRef => ({ kind: 'wallType', id, band });
const picture = (x: TypeRef, view: string) =>
  layerPictures(m, x, 'face')
    .find((v) => v.id === view)!
    .draw({ w: 620, h: 480 }, false);
const keys = (svg: string) =>
  new Set([...svg.matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? '')));

describe(`${DOC}: editor typů`, () => {
  it(`${DOC} 1: souhrny sekcí`, () => {
    expect(bandsSum(t)).toBe('2 pásy: sokl 300 · hlavní');
    expect(bandsSum(typeOf('Zdivo 300'))).toBe('jedna skladba po celé výšce');
    expect(endsSum(t)).toBe('u otvorů obě · na konci obě');
    expect(endsSum(typeOf('Zídka – konec žádná'))).toBe('u otvorů obě · na konci žádná');
  });

  it(`${DOC} 1: výška pásu a ustoupení jsou jeden příkaz a mají kótu a větu v náhledu`, () => {
    const defs = numDefs(m, r(0)).filter((d) => d.command === 'wallType.setBand');
    expect(defs.map((d) => [d.id, d.label, d.value])).toEqual([
      ['tl-band-1', 'Výška: sokl', 300],
      ['tl-recess', 'Ustoupení soklu', 20],
    ]);
    expect(defs.map((d) => d.params(5))).toEqual([
      { typeId: t.id, bandIndex: 0, height: 5 },
      { typeId: t.id, bandIndex: 0, recess: 5 },
    ]);
    const seen = keys(picture(r(0), 'vy'));
    const help = helpOf(m, 'wallType', compositionOf(m, r(0))?.layers ?? [], t.id);
    for (const k of [...defs.map((d) => d.k), bandKey(1)]) {
      expect(seen.has(k), k).toBe(true);
      expect(k in help, k).toBe(true);
    }
    expect(numDefs(m, r(0, typeOf('Zdivo 300').id)).some((d) => d.command === 'wallType.setBand')).toBe(
      false,
    );
  });

  it(`${DOC} 1: celá výška ukazuje názvy, výšky, zbytek a zvětšený přechod`, () => {
    for (const band of [0, 1]) {
      const svg = picture(r(band), 'vy');
      for (const s of ['>Sokl<', '>Hlavní<', '>300<', '>zbytek<', '>20<', 'přechod pásů, zvětšeno'])
        expect(svg).toContain(s);
      expect(svg).not.toMatch(/NaN|undefined|Infinity|(?:fill|stroke)="#/);
    }
    expect(picture(r(0, typeOf('Zdivo 300').id), 'vy')).not.toContain('přechod pásů');
  });

  it(`${DOC} 5: zakončení má v půdorysu své hrany a každá dlaždice jinou kresbu`, () => {
    const seen = keys(picture(r(1), 'pl'));
    expect(['wop', 'wopi', 'wend'].filter((k) => !seen.has(k))).toEqual([]);
    const tiles = (['none', 'exterior', 'interior', 'both'] as const).flatMap((k) => [
      wrapTile(k, 'opening'),
      wrapTile(k, 'end'),
    ]);
    expect(new Set(tiles).size).toBe(8);
  });
});
