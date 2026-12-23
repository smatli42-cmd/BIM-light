import {
  allAppearances,
  buildSample,
  findSample,
  sequentialIds,
  type Model,
  type Sample,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { tokens } from '../shell/keys.ts';
import type { TypeView } from '../shell/types.ts';
// Napřed záložky okna: moduly okna se importují do kruhu a odtud se načtou ve správném pořadí.
import '../type-kinds.ts';
import { isGridLook } from '../../surface-picture/look.ts';
import { dimFieldOf } from '../shell/kind.ts';
import { coveringGroups, coveringViews } from './covering-list.ts';
import { LOOK_HELP } from './look-help.ts';
import { firstLook, lookDefs, lookGroups, lookViews } from './look-list.ts';
import { NEW_LOOKS } from './new-look.ts';
import { firstMaterial, materialGroups, materialViews, usesSum } from './material-list.ts';

const M = 'maketa-editor-typu-ostatni';
const m = buildSample(findSample('editor-typu-povrchy') as Sample, sequentialIds());
const looks = allAppearances(m.display);
const look = (name: string) => looks.find((a) => a.name === name)!;
const brick = look('Cihla lícová červená').id;
const pictures = (views: readonly TypeView[]) =>
  views.map((v) => ({ id: v.id, svg: v.draw({ w: 620, h: 480 }, false) }));
const keysOf = (svg: string | undefined) =>
  new Set([...(svg ?? '').matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? '')));
const BAD = /NaN|undefined|Infinity/;

describe(`${M}: povrchy, úpravy a materiály`, () => {
  it(`${M} 2.8: skupiny podle místa, řádek s druhem a spárou, pohledy Plocha, Řez, Pohled, 3D`, () => {
    const rows = coveringGroups(m).map((g) => [g.title, ...g.rows.map((r) => `${r.name}: ${r.size}`)]);
    expect(rows).toEqual([
      [
        'Stěny',
        'Obklad 300 × 600 bílý: obklad · spára 2',
        'Malba béžová: malba',
        'Malba bílá: malba',
        'Omítka štuková: omítka',
      ],
      [
        'Podlahy',
        'Dlažba 600 × 600 šedá: dlažba · spára 3',
        'Vinyl dub: podlahovina',
        'Sokl z dlažby: sokl · výška 80',
      ],
      ['Stropy', 'Kazety 600 × 600: podhled · profil 24', 'Podhled hladký: podhled'],
    ]);
    for (const { id, name } of Object.values(m.coveringTypes)) {
      const drawn = pictures(coveringViews(m, id));
      expect(drawn.map((p) => p.id)).toEqual(['pl', 're', 'po', 'd3']);
      for (const p of drawn) expect(p.svg, `${name} ${p.id}`).not.toMatch(BAD);
    }
  });

  it(`${M} 2.8: v řezu je úprava jen čára na líci, zarovnání má svou osu v pohledu`, () => {
    const id = 'cov-tiling-300x600';
    const by = (model: Model) =>
      Object.fromEntries(pictures(coveringViews(model, id)).map((p) => [p.id, p.svg]));
    expect(by(m)['re']).toContain('úprava je čára na líci stěny');
    expect(keysOf(by(m)['re'])).toContain('face');
    expect(keysOf(by(m)['po'])).toContain('al');
    const t = m.coveringTypes[id]!;
    const axis = { ...m, coveringTypes: { ...m.coveringTypes, [id]: { ...t, align: 'axis' as const } } };
    expect(by(axis)['po']).not.toBe(by(m)['po']);
  });

  it(`${M} 2.9: všechny povrchy knihovny se nakreslí; skutečná barva dílců i spár`, () => {
    const bad = looks.flatMap((a) =>
      pictures(lookViews(m, a.id))
        .filter((p) => !p.svg || BAD.test(p.svg))
        .map((p) => `${a.name} ${p.id}`),
    );
    expect(bad).toEqual([]);
    const [area] = pictures(lookViews(m, brick));
    expect(area?.svg).toContain('#cfc8bd');
    expect(lookViews(m, brick).map((v) => v.label)).toEqual(['Plocha', 'Pohled', '3D']);
  });

  it(`${M} 1: každé číslo povrchu má větu pod náhled a kóta patří svému poli`, () => {
    const lost = looks.flatMap((a) => {
      const keys = keysOf(pictures(lookViews(m, a.id))[0]?.svg);
      return lookDefs(m, a.id)
        .filter((d) => d.k !== 'rot')
        .filter((d) => !(d.k in LOOK_HELP) || !keys.has(d.k))
        .map((d) => `${a.name} ${d.id}`);
    });
    expect(lost).toEqual([]);
    const defs = lookDefs(m, brick);
    expect(['tw', 'th', 'gap'].map((d) => dimFieldOf(null as never, defs, d)?.id)).toEqual([
      'look-width',
      'look-height',
      'look-joint',
    ]);
  });

  it(`${M} 2.9: pole podle druhu šrafy – dílec, kazety s rastrem a profilem, rozteč čar, bez šrafy nic`, () => {
    const labels = (id: string) => lookDefs(m, id).map((d) => `${d.label} ${d.value}`);
    expect(labels(brick)).toEqual(['Šířka dílce 250', 'Výška dílce 65', 'Spára 10', 'Natočení 0']);
    expect(labels('povrch.kazety-600x1200').slice(0, 3).join()).toMatch(/Rastr – šířka.*Šířka profilu 24/);
    expect(labels('povrch.omitka-bila')).toEqual([]);
    const lines = looks.filter((a) => lookDefs(m, a.id)[0]?.id === 'look-pitch');
    expect(lines.length).toBeGreaterThan(0);
    // Rozteč se zapisuje jako měřítko šrafy: stejná hodnota měřítko nemění.
    for (const a of lines) {
      const d = lookDefs(m, a.id)[0]!;
      expect((d.params(d.value) as { scale: number }).scale, a.name).toBeCloseTo(a.scale ?? 1, 1);
    }
  });

  it(`${M} 2.9: kategorie se rozbalují na místě s počtem; bez výběru se otevře první použitý povrch`, () => {
    const groups = lookGroups(m);
    expect(groups.every((g) => g.folds && g.sum === String(g.rows.length))).toBe(true);
    const masonry = groups.find((g) => g.title === 'Zdivo a obklady z cihel');
    expect(masonry?.rows.find((r) => r.id === brick)).toMatchObject({
      count: 3,
      size: '250 × 65 · půl vazby',
    });
    const first = groups.flatMap((g) => g.rows).find((r) => r.count);
    expect(firstLook(m)).toBe(first?.id);
  });

  it(`${M} 2.10: materiály po kategoriích s λ a hustotou, v řezu i ve skladbě`, () => {
    const rows = materialGroups(m).flatMap((g) => g.rows);
    expect(rows).toHaveLength(Object.keys(m.materials).length);
    const brickwork = rows.find((r) => r.name === 'Zdivo keramické')!;
    expect(brickwork.size?.replace(/\s/g, ' ')).toBe('λ 0,45 · 1 400 kg/m³');
    expect(brickwork.count).toBeGreaterThan(0);
    expect(usesSum(m, brickwork.id)).toMatch(/^\d+ sklad\S+ · 0 dílů$/);
    expect(rows.find((r) => r.id === firstMaterial(m))?.count).toBeGreaterThan(0);
    for (const r of rows)
      for (const p of pictures(materialViews(m, r.id))) expect(p.svg, `${r.name} ${p.id}`).not.toMatch(BAD);
    expect(keysOf(pictures(materialViews(m, brickwork.id))[0]?.svg)).toContain('hat');
  });

  it(`${M} 2.9: nový povrch kazety má rastr a profil, kovové kazety na fasádě šířku dílce a spáru`, () => {
    const grid = NEW_LOOKS.find((x) => x.id === 'grid')!;
    const a = { id: 'nove', name: grid.name, category: 'vlastni' as const, angle: 0, version: 1 };
    const own = { nove: { ...a, ...grid.params } };
    const mine = { ...m, display: { ...m.display, appearances: { ...m.display.appearances, ...own } } };
    expect(isGridLook(mine, own.nove)).toBe(true);
    const metal = look('Hliníkové kazety 1000 × 500 stříbrné');
    expect(isGridLook(m, metal)).toBe(false);
    // Kopie kovových kazet u materiálu zůstane obkladem.
    const mat = Object.values(m.materials)[0]!;
    const held = { ...mine, materials: { ...m.materials, [mat.id]: { ...mat, appearanceId: 'nove' } } };
    expect(isGridLook(held, own.nove)).toBe(false);
  });
});
