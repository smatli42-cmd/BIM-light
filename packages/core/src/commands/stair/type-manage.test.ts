// Typy schodišť v Editoru typů: kopie pro vybrané, náhrada, úklid, nosná konstrukce, rozklad na díly, pořadí a kopie
// dílu (docs/maketa-editor-typu-ostatni.md, část 1 a 2.6).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { stairGeometry } from '../../stair/geometry.ts';
import { stairSolids, type StairSolid } from '../../stair/solids.ts';
import { typeParts } from '../../stair/parts/from-type.ts';
import type { StairType } from '../../stair/types.ts';
import { fixture } from '../../testing/fixture.ts';

const P = 'maketa-editor-typu-ostatni';

function project() {
  const f = fixture();
  const stair = (typeId?: string, x = 0) =>
    f.run('stair.create', {
      storeyId: f.storeyId,
      points: [vec(x, 0), vec(x + 5000, 0)],
      width: 1000,
      height: 2720,
      ...(typeId && { typeId }),
    })[0] as string;
  const type = (id: string) => f.model.stairTypes[id] as StairType;
  const byKey = (key: string) => Object.values(f.model.stairTypes).find((t) => t.source?.itemId === key)!.id;
  const kinds = (id: string) => typeParts(type(id)).map((p) => p.kind);
  return { ...f, f, stair, type, byKey, kinds };
}

/** Obálka těles ramene po druzích dílů: [nejníž, nejvýš, šířka]. */
function extents(solids: readonly StairSolid[]) {
  const out: Record<string, number[]> = {};
  for (const s of solids.filter((x) => !/riser/.test(x.key))) {
    const kind = /stringer/.test(s.key) ? 'stringer' : 'step';
    const e = (out[kind] ??= [1e9, -1e9, 1e9, -1e9]);
    for (const p of s.faces.flat()) {
      e[0] = Math.min(e[0]!, Math.round(p.z));
      e[1] = Math.max(e[1]!, Math.round(p.z));
      e[2] = Math.min(e[2]!, Math.round(p.y));
      e[3] = Math.max(e[3]!, Math.round(p.y));
    }
  }
  return out;
}

describe('typy schodišť', () => {
  it(`${P} / 1: kopie pro vybrané, náhrada při mazání a vyčištění nepoužitých`, () => {
    const { f, stair, run } = project();
    const [a, b] = [stair(), stair(undefined, 8000)];
    const from = f.model.stairs[a]!.typeId;
    const [copy = ''] = run('stairType.duplicate', { typeId: from, mark: 'S9', stairIds: [a] });
    expect([f.model.stairs[a]!.typeId, f.model.stairs[b]!.typeId]).toEqual([copy, from]);
    expect(f.model.stairTypes[copy]!.mark).toBe('S9');
    expect(f.editor.execute('stairType.delete', { typeId: copy }).ok).toBe(false);
    run('stairType.delete', { typeId: copy, replacementId: from });
    expect(f.model.stairs[a]!.typeId).toBe(from);
    run('stairType.purgeUnused', {});
    expect(Object.keys(f.model.stairTypes)).toEqual([from]);
  });

  it(`${P} / 1: nový typ ze vzoru i ze skladby funguje po vyčištění a přidá jen jeden typ`, () => {
    const { f, stair, run, type } = project();
    stair();
    run('stairType.purgeUnused', {});
    const [own = ''] = run('stairType.create', { from: 'konzolove' });
    expect(Object.keys(f.model.stairTypes)).toHaveLength(2);
    expect(type(own)).toMatchObject({ structure: 'cantilever', name: 'Konzolové 170/290' });
    const [asm = ''] = run('stairType.create', { assembly: 'vretenove' });
    expect(type(asm).assembly?.parts.map((p) => p.kind)).toEqual(['member', 'tread']);
    expect(type(asm).name).toBe('Vřetenové 170/290');
  });

  it(`${P} / 2.6: popis do výpisu, prázdný popis pole zruší`, () => {
    const { stair, run, byKey, type } = project();
    stair();
    const typeId = byKey('zb-170-290');
    run('stairType.update', { typeId, description: ' Hlavní schodiště ' });
    expect(type(typeId).description).toBe('Hlavní schodiště');
    run('stairType.update', { typeId, riserMax: 175 });
    expect(type(typeId).description).toBe('Hlavní schodiště');
    run('stairType.update', { typeId, description: '' });
    expect(type(typeId)).not.toHaveProperty('description');
  });
});

describe('díly typu schodiště', () => {
  it(`${P} / 2.6: typ bez skladby se ukáže jako jeden díl Těleso, schodnicový jako schodnice a stupnice`, () => {
    const { stair, byKey, kinds, type } = project();
    stair();
    expect(typeParts(type(byKey('zb-170-290'))).map((p) => p.name)).toEqual(['Těleso']);
    expect(kinds(byKey('schodnicove'))).toEqual(['stringer', 'tread']);
    expect(kinds(byKey('konzolove'))).toEqual(['tread']);
  });

  it.each(['zb-170-290', 'schodnicove', 'konzolove', 'bocni-schodnice'])(
    `${P} / 2.6: rozložení typu %s na díly nezmění rozměry schodiště`,
    (key) => {
      const { f, stair, run, byKey, type } = project();
      stair();
      const typeId = byKey(key);
      const id = stair(typeId, 8000);
      const shape = () => {
        const g = stairGeometry(f.model, f.model.stairs[id]!);
        if (typeof g === 'string') throw new Error(g);
        return extents(stairSolids(g));
      };
      const before = shape();
      run('stairType.splitParts', { typeId });
      expect(type(typeId).assembly?.parts.every((p) => p.materialId)).toBe(true);
      expect(shape()).toEqual(before);
      expect(f.editor.execute('stairType.splitParts', { typeId }).ok).toBe(false);
    },
  );

  it.each(['zb-170-290', 'schodnicove', 'konzolove', 'bocni-schodnice'])(
    `${P} / 2.6: rozložení typu %s s deskou podesty nezmění podesty schodiště do U`,
    (key) => {
      const { f, stair, run, byKey, type } = project();
      stair();
      const typeId = byKey(key);
      for (const landing of ['slab', 'frame'] as const) {
        const [own = ''] = run('stairType.duplicate', { typeId });
        run('stairType.update', { typeId: own, landing });
        const at = { shape: 'U-landing', origin: { x: 20000, y: 0 }, width: 1000 };
        const [id = ''] = run('stair.createPreset', { storeyId: f.storeyId, typeId: own, ...at });
        const plates = () => {
          const g = stairGeometry(f.model, f.model.stairs[id]!);
          if (typeof g === 'string') throw new Error(g);
          const list = stairSolids(g).filter((x) => /^landing:\d+(:tread)?(:\d+)?$/.test(x.key));
          return [list.length > 0, extents(list)];
        };
        const before = plates();
        const structure = type(own).structure;
        run('stairType.splitParts', { typeId: own });
        expect(plates(), landing).toEqual(before);
        expect(before[0]).toBe(true);
        if (key !== 'zb-170-290') expect(type(own)).toMatchObject({ structure, landing });
      }
    },
  );

  it(`${P} / 1: Nový ze skladby vychází z čisté knihovny, ne z upraveného typu projektu`, () => {
    const { stair, run, type } = project();
    stair();
    const [mine = ''] = run('stairType.create', { assembly: 'zb-deska-obklad', riserMax: 150 });
    run('stairType.update', { typeId: mine, description: 'Moje', plan: { cutLine: 'none', cutAbove: 900 } });
    const [typeId = ''] = run('stairType.create', { assembly: 'bocnice' });
    expect(type(typeId)).toMatchObject({ riserMax: 170, plan: { cutLine: 'default', cutAbove: null } });
    expect(type(typeId).description).toBeUndefined();
  });

  it(`${P} / 2.6: nosná konstrukce vymění jen nosné díly, obklad zůstane`, () => {
    const { run, kinds, type } = project();
    const [typeId = ''] = run('stairType.create', { assembly: 'zb-deska-obklad' });
    const tread = typeParts(type(typeId))[1];
    run('stairType.setStructure', { typeId, structure: 'stringers' });
    expect(kinds(typeId)).toEqual(['stringer', 'tread', 'riser']);
    expect(typeParts(type(typeId))[1]).toEqual(tread);
    run('stairType.setPart', { typeId, part: 'stringer', width: 45 });
    run('stairType.setStructure', { typeId, structure: 'carriage' });
    expect(typeParts(type(typeId))[0]).toMatchObject({ position: 'under', width: 45 });
    run('stairType.setStructure', { typeId, structure: 'cantilever' });
    expect([kinds(typeId), type(typeId).structure]).toEqual([['tread', 'riser'], 'cantilever']);
    run('stairType.setStructure', { typeId, structure: 'slab' });
    expect([kinds(typeId), type(typeId).name]).toEqual([['body', 'tread', 'riser'], 'Monolitické 170/290']);
  });

  it(`${P} / 2.6: u typu bez skladby nosná konstrukce změní jen pole typu`, () => {
    const { stair, run, byKey, type } = project();
    stair();
    const typeId = byKey('zb-170-290');
    run('stairType.setStructure', { typeId, structure: 'cantilever' });
    expect(type(typeId)).toMatchObject({ structure: 'cantilever', name: 'Konzolové 170/290' });
    expect(type(typeId).assembly ?? null).toBeNull();
  });

  it(`${P} / 2.6: pořadí dílů, kopie schodnice rozdělí strany, těleso kopírovat nejde`, () => {
    const { f, run, kinds, type } = project();
    const [typeId = ''] = run('stairType.create', { assembly: 'bocnice' });
    run('stairType.movePart', { typeId, part: 'tread', index: 0 });
    expect(kinds(typeId)).toEqual(['tread', 'stringer']);
    run('stairType.copyPart', { typeId, part: 'stringer' });
    expect(typeParts(type(typeId)).map((p) => (p.kind === 'stringer' ? p.sides : p.id))).toEqual([
      'tread',
      'left',
      'right',
    ]);
    expect(f.editor.execute('stairType.copyPart', { typeId, part: 'tread' }).ok).toBe(false);
    expect(f.editor.execute('stairType.movePart', { typeId, part: 'tread', index: 9 }).ok).toBe(false);
  });

  it(`${P} / 2.6: přidání dílu k typu bez skladby ho rozloží na díly v jednom kroku Zpět`, () => {
    const { f, stair, run, byKey, kinds, type } = project();
    stair();
    const typeId = byKey('zb-170-290');
    run('stairType.splitParts', { typeId, add: 'tread' });
    expect(kinds(typeId)).toEqual(['body', 'tread']);
    f.editor.undo();
    expect(type(typeId).assembly ?? null).toBeNull();
  });
});
