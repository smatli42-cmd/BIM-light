import { describe, expect, it } from 'vitest';
import { beamDescription, beamIfc, beamTypeMass, strengthChoices } from '../../beam/type-data.ts';
import { DEFAULT_BEAM_TYPE } from '../../beam/library.ts';
import { defaultBeamType } from '../../beam/type-defaults.ts';
import { beamProject } from '../../testing/beam-fixture.ts';
import type { BeamType } from '../../beam/types.ts';

const M = 'maketa-editor-typu-ostatni / 2.4';
const A = { x: 0, y: 0, z: 2600 };
const B = { x: 4000, y: 0, z: 2600 };
const start = () => {
  const f = beamProject();
  const typeId = DEFAULT_BEAM_TYPE.rafter;
  const type = (id = typeId) => f.ed.model.beamTypes[id] as BeamType;
  const refuse = (name: string, p: object) => {
    const r = f.ed.execute(name, p);
    return r.ok ? null : r.error.message;
  };
  return { ...f, typeId, type, refuse };
};

describe('výchozí hodnoty typu trámu', () => {
  it(`${M}: zakončení a prvek krovu platí jen pro nově kreslené trámy, nakreslený se nezmění`, () => {
    const f = start();
    const old = f.beam({ typeId: f.typeId, start: A, end: B });
    const before = f.get(old);
    f.run('beamType.update', {
      typeId: f.typeId,
      startCut: { kind: 'vertical' },
      endCut: { kind: 'angle', angle: 20 },
      role: 'purlin',
    });
    expect(f.get(old)).toBe(before);
    const next = f.get(f.beam({ typeId: f.typeId, start: A, end: B }));
    expect(next).toMatchObject({
      role: 'purlin',
      startCut: { kind: 'vertical' },
      endCut: { kind: 'angle', angle: 20 },
    });
    // Zadané má přednost před typem.
    const own = f.get(
      f.beam({ typeId: f.typeId, role: 'rafter', start: A, end: B, startCut: { kind: 'horizontal' } }),
    );
    expect([own.role, own.startCut?.kind, own.endCut?.kind]).toEqual(['rafter', 'horizontal', 'angle']);
    f.run('beamType.update', { typeId: f.typeId, startCut: null, endCut: null, role: null });
    expect(f.type()).not.toHaveProperty('startCut');
    expect(f.get(f.beam({ typeId: f.typeId, start: A, end: B }))).toMatchObject({ role: 'beam' });
  });

  it(`${M}: „oříznout k prvku“ najde nejbližší trám u konce, jinak zůstane konec kolmý`, () => {
    const f = start();
    f.run('beamType.update', {
      typeId: f.typeId,
      startCut: { kind: 'element' },
      endCut: { kind: 'element' },
    });
    const post = f.beam({
      typeId: 'beam-type-140x140',
      start: { x: 4200, y: 0, z: 0 },
      end: { x: 4200, y: 0, z: 4000 },
    });
    const b = f.get(f.beam({ typeId: f.typeId, start: A, end: B }));
    expect(b.endCut).toEqual({ kind: 'element', elementId: post });
    expect(b.startCut).toBeUndefined();
  });

  it(`${M}: pokos najde trám, který u konce začíná; střecha bez střechy = kolmo`, () => {
    const f = start();
    const other = f.beam({ start: B, end: { x: 4000, y: 3000, z: 2600 } });
    f.run('beamType.update', { typeId: f.typeId, startCut: { kind: 'roof' }, endCut: { kind: 'miter' } });
    const b = f.get(f.beam({ typeId: f.typeId, start: A, end: B }));
    expect([b.startCut, b.endCut]).toEqual([undefined, { kind: 'miter', elementId: other }]);
  });

  it(`${M}: konec na jiném trámu se připojí k němu i při zakončení z typu; sloupek bere zakončení taky`, () => {
    const f = start();
    f.run('beamType.update', {
      typeId: f.typeId,
      startCut: { kind: 'vertical' },
      endCut: { kind: 'vertical' },
    });
    const other = f.beam({ start: { x: 4000, y: -500, z: 2600 }, end: { x: 4000, y: 500, z: 2600 } });
    const b = f.get(f.beam({ typeId: f.typeId, start: A, end: B, autoJoin: true }));
    expect([b.startCut?.kind, b.endCut]).toEqual(['vertical', { kind: 'element', elementId: other }]);
    const [post = ''] = f.run('beam.post', {
      storeyId: f.storeyId,
      point: { x: 9000, y: 0 },
      typeId: f.typeId,
    });
    expect(f.get(post).endCut).toEqual({ kind: 'vertical' });
  });
});

describe('údaje typu trámu', () => {
  it(`${M}: hmotnost jen z objemové hmotnosti materiálu, bez ní se nepočítá`, () => {
    const f = start();
    expect(beamTypeMass(f.ed.model, f.type())).toBeCloseTo(0.08 * 0.16 * 420, 6);
    f.run('material.update', { materialId: f.type().materialId, density: null });
    expect(beamTypeMass(f.ed.model, f.type())).toBeNull();
  });

  it(`${M}: třída je z názvu materiálu; volba třídy je volba materiálu stejné kategorie`, () => {
    const f = start();
    const id = f.type().materialId;
    expect(strengthChoices(f.ed.model, id).map((x) => x.strength)).toEqual(['C24']);
    const { name: _n, ...own } = { name: '', category: 'Dřevo', color: '#aa8855', hatchId: 'hatch.drevo' };
    f.run('material.create', { name: 'Lepené dřevo GL28h', ...own });
    expect(strengthChoices(f.ed.model, id).map((x) => x.strength)).toEqual(['C24', 'GL28h']);
  });

  it(`${M}: třída IFC typu přepíše třídu podle prvku, popis bez zadání je název a průřez`, () => {
    const f = start();
    expect(beamIfc('rafter', f.type()).ifcClass).toBe('IfcMember');
    f.run('beamType.update', { typeId: f.typeId, ifcClass: 'IfcBeam', name: 'Krokev' });
    expect(beamIfc('rafter', f.type())).toEqual({ ifcClass: 'IfcBeam', predefined: 'BEAM' });
    expect(beamDescription(f.type())).toBe('Krokev 80/160');
    f.run('beamType.update', { typeId: f.typeId, description: ' Krokev hoblovaná ' });
    expect(beamDescription(f.type())).toBe('Krokev hoblovaná');
    f.run('beamType.update', { typeId: f.typeId, description: '' });
    expect(f.type()).not.toHaveProperty('description');
  });
});

describe('kopie, náhrada a úklid typů trámů', () => {
  const R = 'maketa-editor-typu-ostatni / 1';
  it(`${R}: kopie jen pro vybrané trámy, cizí trám příkaz odmítne`, () => {
    const f = start();
    const [a, b] = [f.beam({ typeId: f.typeId, start: A, end: B }), f.beam({ start: A, end: B })];
    const [copy = ''] = f.run('beamType.duplicate', { typeId: f.typeId, mark: 'T99', beamIds: [a] });
    expect([f.get(a).typeId, f.type(copy).mark]).toEqual([copy, 'T99']);
    expect(f.refuse('beamType.duplicate', { typeId: f.typeId, beamIds: [b] })).toContain('není typu');
  });

  it(`${R}: použitý typ jde smazat jen s náhradou, vyčištění nechá používané a nové trámy mají typ`, () => {
    const f = start();
    const a = f.beam({ typeId: f.typeId, start: A, end: B });
    expect(f.refuse('beamType.delete', { typeId: f.typeId })).toContain('zvol náhradu');
    expect(f.refuse('beamType.delete', { typeId: f.typeId, replacementId: f.typeId })).toContain('jiný typ');
    f.run('beamType.delete', { typeId: f.typeId, replacementId: 'beam-type-100x200' });
    expect(f.get(a).typeId).toBe('beam-type-100x200');
    f.run('beamType.purgeUnused', {});
    expect(Object.keys(f.ed.model.beamTypes)).toEqual(['beam-type-100x200']);
    expect(f.refuse('beamType.purgeUnused', {})).toContain('Žádný nepoužitý');
    expect(defaultBeamType(f.ed.model, 'post')?.id).toBe('beam-type-100x200');
    expect(f.get(f.beam({ role: 'post', start: A, end: B })).typeId).toBe('beam-type-100x200');
  });

  it(`${R}: nový typ ze vzoru knihovny má jeho průřez, materiál a volnou značku`, () => {
    const f = start();
    const [ipe = ''] = f.run('beamType.create', { template: 'ipe-200' });
    expect(f.type(ipe)).toMatchObject({
      name: 'IPE 200 (2)',
      mark: 'O7',
      width: 100,
      height: 200,
      profile: { kind: 'ipe', tw: 5.6, tf: 8.5 },
      materialId: 'mat-steel-s235',
    });
    expect(f.refuse('beamType.create', { width: 100 })).toContain('výšku');
  });
});
