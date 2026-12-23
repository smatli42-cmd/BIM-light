import { buildSample, findSample, sequentialIds, type Id, type Model, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { tokens } from '../shell/keys.ts';
// Napřed záložky okna: moduly okna se importují do kruhu a odtud se načtou ve správném pořadí.
import '../type-kinds.ts';
import { DORMER_KIND } from '../dormer-types/dormer-kind.tsx';
import { dormerSums, ownRoofType, wallPiece } from '../dormer-types/pieces.ts';
import type { MemberEditor } from '../member-types/MemberShell.tsx';
import { dimFieldOf } from '../shell/kind.ts';
import { addPart, partRows, removePart, setField, structureOf } from './part-rows.ts';
import { stairSums } from './stair-fields.ts';
import { STAIR_KIND } from './stair-kind.tsx';

const M = 'maketa-editor-typu-ostatni';
const m = buildSample(findSample('editor-typu-schodiste') as Sample, sequentialIds());
const all = [STAIR_KIND, DORMER_KIND].flatMap((kind) =>
  Object.values(kind.types(m)).map((t) => ({ kind, id: t.id, mark: t.mark })),
);
const idOf = (mark: string): Id => all.find((x) => x.mark === mark)!.id;
const stair = (mark: string) => m.stairTypes[idOf(mark)]!;
const dormer = (mark: string) => m.dormerTypes[idOf(mark)]!;
const pictures = (kind: MemberEditor, id: Id, model: Model = m) =>
  kind.views(model, id, null as never).map((v) => ({ id: v.id, svg: v.draw({ w: 620, h: 480 }, false) }));
const keysOf = (svg: string) =>
  new Set([...svg.matchAll(/data-d="([^"]*)"/g)].flatMap((x) => tokens(x[1] ?? '')));

describe(`${M}: schodiště a vikýře v Editoru typů`, () => {
  it(`${M} 1: každé číselné pole má větu pod náhled a díl ve svém pohledu`, () => {
    const lost = all.flatMap(({ kind, id, mark }) => {
      const help = kind.help(m, id);
      const seen = new Map(pictures(kind, id).map((p) => [p.id, keysOf(p.svg)]));
      return (
        kind
          .defs(m, id)
          // Nulový přesah nemá co kótovat a podesta ve vzorku s jedním ramenem není (řekne to věta pod náhledem).
          .filter((d) => d.value !== 0 && d.k !== 'land')
          .filter((d) => {
            const keys = tokens(d.k);
            const drawn = seen.get(d.v ?? '');
            return !keys.some((k) => k in help) || !keys.some((k) => drawn?.has(k));
          })
          .map((d) => `${mark} ${d.id} (${d.k} v ${d.v})`)
      );
    });
    expect(lost).toEqual([]);
  });

  it(`${M} 2.6 a 2.7: pohledy podle druhu; obrázky bez pevných barev a s čísly`, () => {
    const ids = (kind: MemberEditor, mark: string) => pictures(kind, idOf(mark)).map((p) => p.id);
    expect(ids(STAIR_KIND, 'SCH1')).toEqual(['re', 'st', 'pl', 'd3']);
    expect(ids(DORMER_KIND, 'VK1')).toEqual(['d3', 're', 'po']);
    for (const { kind, id, mark } of all)
      for (const p of pictures(kind, id)) {
        expect(p.svg, `${mark} ${p.id}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(p.svg, `${mark} ${p.id}`).not.toMatch(/(?:fill|stroke)="#|rgb\(/);
      }
  });

  it(`${M} 2.6: typ bez skladby má řádky dílů; úpravy jdou do starých polí, ne do skladby`, () => {
    const t = stair('SCH2');
    expect(t.assembly ?? null).toBeNull();
    const rows = partRows(t);
    expect(rows.map((r) => r.kind)).toContain('stringer');
    expect(rows.at(-1)?.kind).toBe('landing');
    const stringer = rows.find((r) => r.kind === 'stringer')!;
    expect(setField(t, stringer, 'depth', 260)).toEqual([
      'stairType.update',
      { typeId: t.id, stringers: { depth: 260 } },
    ]);
    expect(removePart(t, rows, stringer)).toBeNull();
    expect(addPart(t, 'body', 'x')).toEqual(['stairType.splitParts', { typeId: t.id, add: 'body' }]);
  });

  it(`${M} 2.6: díl skladby se mění sám; poslední díl smazat nejde; vřetenové nemá nosnou dlaždici`, () => {
    const t = stair('SCH1');
    const rows = partRows(t);
    const body = rows.find((r) => r.kind === 'body')!;
    expect(setField(t, body, 'thickness', 180)).toEqual([
      'stairType.setPart',
      { typeId: t.id, part: body.id, thickness: 180 },
    ]);
    expect(removePart(t, rows.slice(0, 1), body)).toBeNull();
    expect([structureOf(t), structureOf(stair('SCH5'))]).toEqual(['slab', '']);
    expect(stairSums(m, t).parts).not.toMatch(/undefined|NaN/);
  });

  it(`${M} 1: kóta v náhledu patří svému poli; rozměry vikýře se jen čtou`, () => {
    const field = (kind: MemberEditor, mark: string, d: string) =>
      dimFieldOf(null as never, kind.defs(m, idOf(mark)), d)?.id ?? null;
    expect(field(STAIR_KIND, 'SCH1', 'nose')).toMatch(/^stair-part-.*-nosing$/);
    expect(field(DORMER_KIND, 'VK1', 'front')).toBeNull();
  });

  it(`${M} 2.7: seznam vikýřů, souhrny a karta typu stěny`, () => {
    const [group] = DORMER_KIND.groups(m);
    expect([group?.title, group?.rows.map((r) => [r.mark, r.count])]).toEqual([
      'Pultové',
      [
        ['VK1', 2],
        ['VK2', 0],
      ],
    ]);
    const t = dormer('VK1');
    const wall = m.wallTypes[t.frontWallTypeId]!;
    expect(dormerSums(m, t).walls).toBe(`čelo ${wall.mark} · bočnice ${wall.mark}`);
    // Poslední vrstva stěny je venku (omítka), první uvnitř (sádrokarton).
    expect(wallPiece(m, wall.id)?.note).toMatch(/^6 vrstev · 258,5 mm · vně omítka$/);
    const outer = Object.values(m.wallTypes).find((w) => w.name === 'Obvodová zateplená 465')!;
    expect(wallPiece(m, outer.id)?.note).toMatch(/ · vně tepelná izolace EPS$/);
    expect(dormerSums(m, { ...t, roofTypeId: null }).roof).toBe('jako hlavní střecha');
    expect(m.roofTypes[ownRoofType(m, { ...t, roofTypeId: null }) ?? '']).toBeDefined();
  });

  it(`${M} 1: vikýř se v modelu vybírá svými stěnami a střechou, ty patří ke kusům typu`, () => {
    const [piece = ''] = DORMER_KIND.pieces(m, idOf('VK1'));
    const ids = DORMER_KIND.elements?.(m, piece) ?? [];
    expect(ids.map((id) => m.elements[id]?.category).sort()).toEqual(['roof', 'wall', 'wall', 'wall']);
  });
});
