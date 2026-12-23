// Nálezy 11-1, 19-4 (použití typů), 23-2 (hromadná změna není ruční úprava), 23-3 (okno, které se nevejde).
import { describe, expect, it } from 'vitest';
import { roofTypeUsage } from '../roof/queries.ts';
import { fixture } from '../testing/fixture.ts';
import { unusedWallTypes, wallTypeUsage } from '../wall-type/usage.ts';
import { dormerPart } from './generate.ts';
import { DORMER_PARTS } from './types.ts';

function setup(p: Record<string, unknown> = {}) {
  const f = fixture();
  const roofId = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.model.roofTypes)[0]!.id,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  })[0]!;
  const r = f.editor.execute('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600, ...p });
  if (!r.ok) throw new Error(r.error.message);
  const id = r.created[0]!;
  const type = () => f.model.dormerTypes[f.model.dormers[id]!.settings.typeId]!;
  const part = (k: (typeof DORMER_PARTS)[number]) => dormerPart(f.model, f.model.dormers[id]!, k)!;
  const locked = () => DORMER_PARTS.filter((k) => part(k).generator?.locked);
  return { f, id, notes: r.notes ?? [], type, part, locked };
}
const refused = (s: ReturnType<typeof setup>, name: string, p: unknown) => {
  const r = s.f.editor.execute(name, p);
  return r.ok ? '' : r.error.message;
};

describe('fronta 11-1, 19-4 / použití typu zná typy vikýře', () => {
  const P = 'fronta 11-1, 19-4 / použití typu zná typy vikýře';
  it(`${P}: typ stěny jen v typu vikýře není nepoužitý, čištění ho nechá`, () => {
    const s = setup();
    const wallTypeId = s.type().frontWallTypeId;
    s.f.run('dormer.delete', { dormerIds: [s.id] });
    expect(wallTypeUsage(s.f.model, wallTypeId)).toBe(1);
    expect(unusedWallTypes(s.f.model)).not.toContain(wallTypeId);
    s.f.run('wallType.purgeUnused', {});
    expect(s.f.model.wallTypes[wallTypeId]).toBeDefined();
    s.f.run('wallType.duplicate', { typeId: wallTypeId });
    expect(refused(s, 'wallType.delete', { typeId: wallTypeId })).toMatch(/1 typů vikýře; zvol náhradu/);
  });

  it(`${P}: smazání typu stěny s náhradou přepíše i typ vikýře a díly se nezamknou (23-2)`, () => {
    const s = setup();
    const { frontWallTypeId, cheekWallTypeId } = s.type();
    const replacementId = s.f.type('Zdivo 300');
    s.f.run('wallType.delete', { typeId: frontWallTypeId, replacementId });
    expect(s.type().frontWallTypeId).toBe(replacementId);
    expect(s.type().cheekWallTypeId).toBe(
      cheekWallTypeId === frontWallTypeId ? replacementId : cheekWallTypeId,
    );
    expect(s.part('front')).toMatchObject({ typeId: replacementId });
    expect(s.locked()).toEqual([]);
  });

  it(`${P}: typ střechy, na který odkazuje typ vikýře, nejde smazat`, () => {
    const s = setup();
    const [roofTypeId = ''] = s.f.run('roofType.duplicate', {
      typeId: Object.values(s.f.model.roofTypes)[0]!.id,
    });
    s.f.run('dormerType.update', { typeId: s.type().id, roofTypeId });
    s.f.run('dormer.delete', { dormerIds: [s.id] });
    expect(roofTypeUsage(s.f.model, roofTypeId)).toBe(1);
    expect(refused(s, 'roofType.delete', { typeId: roofTypeId })).toMatch(/typů vikýře/);
  });
});

describe('fronta 23-2 / co je ruční úprava dílu vikýře', () => {
  const P = 'fronta 23-2 / co je ruční úprava dílu vikýře';
  it(`${P}: přepis grafiky díl nezamkne a přepočet ho nechá`, () => {
    const s = setup();
    const wall = s.part('front').id;
    s.f.run('element.setGraphicOverride', { elementIds: [wall], effect: { transparency: 40 } });
    expect(s.locked()).toEqual([]);
    s.f.run('dormer.update', { dormerId: s.id, along: 5500 });
    expect(s.part('front').graphicOverride).toEqual({ transparency: 40 });
  });

  it(`${P}: změna skladby typu stěny není ruční úprava`, () => {
    const s = setup();
    const typeId = s.type().frontWallTypeId;
    s.f.run('wallType.removeLayer', { typeId, layerIndex: 0 });
    expect(s.locked()).toEqual([]);
  });

  it(`${P}: posunutá stěna a změněný typ jedné stěny se zamknou jako dřív`, () => {
    const s = setup();
    s.f.run('wall.setType', { wallIds: [s.part('cheekA').id], typeId: s.f.type('Zdivo 300') });
    expect(s.locked()).toEqual(['cheekA']);
  });
});

describe('fronta 23-3 / okno, které se do čela nevejde', () => {
  const P = 'fronta 23-3 / okno, které se do čela nevejde';
  it(`${P}: vikýř vznikne bez okna a příkaz řekne proč`, () => {
    const s = setup({ window: { sill: 2900 } });
    expect(Object.values(s.f.model.openings).filter((o) => o.fill)).toHaveLength(0);
    expect(s.notes.join()).toMatch(/^Okno se do čela vikýře nevložilo: ./);
  });

  it(`${P}: okno, které se vejde, hlášku nemá`, () => {
    expect(setup().notes).toEqual([]);
  });
});

describe('maketa-editor-typu-ostatni 2.7 / typ stěny vikýře jde upravit', () => {
  it('maketa-editor-typu-ostatni 2.7 / výchozí stěna vikýře má uloženou skladbu a změna vrstvy ji změní', () => {
    const s = setup();
    const typeId = s.type().frontWallTypeId;
    const band = () => s.f.model.wallTypes[typeId]!.bands[0]!;
    const layers = () => s.f.model.compositions[band().compositionId ?? '']?.layers;
    expect(layers()).toEqual(band().layers);
    s.f.run('wallType.updateLayer', { typeId, bandIndex: 0, layerIndex: 1, thickness: 80 });
    expect(layers()?.[1]?.thickness).toBe(80);
  });
});
