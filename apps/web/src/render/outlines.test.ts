// Zvýraznění výběru obrysem pro všechny druhy z registru (revize 04-3, kolo 5c): schodiště a zábradlí vybrané
// rámečkem nebo Ctrl+A dřív na plátně nebyly vidět jako vybrané (obrys neměly).
import { allWallGeometry, ELEMENT_KINDS, pickKeyOfKind, rulesFor, type Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { NOT_PICKED } from '../session/selection.ts';
import { Session } from '../session/session.ts';
import { outlined, OUTLINED_KEYS, OUTLINES, outlinesOf } from './outlines.ts';

const pt = (x: number, y: number) => ({ x, y });

function make(s: Session, name: string, params: unknown): Id[] {
  const r = s.run(name, params);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  return r.created as Id[];
}

describe('revize 04-3: zvýraznění výběru obrysem podle registru druhů', () => {
  it('revize 04-3: každý druh, který rozhraní vybírá a není anotace, má obrys', () => {
    for (const kind of ELEMENT_KINDS) {
      const key = pickKeyOfKind(kind);
      if (!key || rulesFor(kind).annotation || NOT_PICKED.includes(key)) continue;
      expect(OUTLINES[kind], kind).toBeTypeOf('function');
      expect(OUTLINED_KEYS, kind).toContain(key);
    }
    // Anotace obrys nemají – zvýrazní se barvou své kresby.
    expect(OUTLINED_KEYS).not.toContain('dimensionIds');
    expect(OUTLINED_KEYS).not.toContain('draftIds');
  });

  it('revize 04-3: schodiště, zábradlí, střecha, deska a stěna ve výběru mají obrys na plátně', () => {
    const s = new Session();
    const storeyId = s.storeyId;
    const path = { kind: 'line', start: pt(0, 0), end: pt(9000, 0) };
    const [wall] = make(s, 'wall.create', { storeyId, typeId: s.wallTypeId, path });
    const [stair, railing] = make(s, 'stair.createPreset', {
      storeyId,
      shape: 'straight',
      origin: pt(1200, 1500),
      width: 1000,
      railings: 'right',
    });
    const rect = { a: pt(10500, 1000), b: pt(13500, 4000) };
    const roofType = Object.values(s.model.roofTypes)[0]?.id;
    const [roof] = make(s, 'roof.create', { storeyId, typeId: roofType, rect, shape: 'gable', slope: 25 });
    const slabType = Object.values(s.model.slabTypes)[0]?.id;
    const [slab] = make(s, 'slab.create', { storeyId, typeId: slabType, rect });
    const [dim] = make(s, 'dimension.create', {
      kind: 'length',
      ref: { wallId: wall, face: 'ref' },
      viewId: s.viewId,
    });
    const ids = { wall, stair, railing, roof, slab } as Record<string, Id>;
    // Výběr rámečkem i Ctrl+A ukládá id po klíčích – stejně jako klik.
    s.selection.setKinds({
      wallIds: [ids['wall']!],
      stairIds: [ids['stair']!],
      railingIds: [ids['railing']!],
      roofIds: [ids['roof']!],
      slabIds: [ids['slab']!],
      dimensionIds: [dim as Id],
    });
    expect(outlined(s.selection).sort()).toEqual(Object.values(ids).sort());
    const walls = allWallGeometry(s.model, s.storeyId, s.view.cutPlane);
    for (const [name, id] of Object.entries(ids)) {
      const loops = outlinesOf(s.model, id, walls, s.view);
      expect(loops.length, name).toBeGreaterThan(0);
      for (const [points] of loops) expect(points.length, name).toBeGreaterThan(1);
    }
    // Schodiště = nášlapy (víc smyček), zábradlí a střecha = otevřené čáry.
    expect(outlinesOf(s.model, ids['stair']!, walls, s.view).length).toBeGreaterThan(5);
    expect(outlinesOf(s.model, ids['railing']!, walls, s.view)[0]?.[1]).toBe(false);
    expect(outlinesOf(s.model, ids['roof']!, walls, s.view)[0]?.[1]).toBe(false);
    expect(outlinesOf(s.model, dim as Id, walls, s.view)).toEqual([]);
    expect(outlinesOf(s.model, 'neexistuje', walls, s.view)).toEqual([]);
  });
});
