// Příkaz window.setShading a data stínění (docs/navrh-venkovni-zaluzie.md): komu jde dát, co se uloží a co přežije.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../integrity/check.ts';
import { materialHolders } from '../../material/holders.ts';
import { parseProject, serializeProject } from '../../persistence/index.ts';
import { shadingSetup } from '../../testing/shading-fixture.ts';
import { shadingSummary } from '../../window/shading/describe.ts';

const T = 'návrh venkovních žaluzií';

describe(`${T}: příkaz window.setShading`, () => {
  it(`${T} / Rozhodl Code: kulaté a obloukové okno a oblouková stěna stínění nedostanou`, () => {
    for (const shape of [{ kind: 'round' }, { kind: 'arch' }, { kind: 'slope', rise: 300 }]) {
      const s = shadingSetup();
      s.f.run('windowType.update', { typeId: s.t, shape });
      expect(() => s.shade({ kind: 'Z-90' }), shape.kind).toThrow(/není obdélníkové/);
      expect(() => s.f.run('window.setShading', { typeId: s.t, shading: { kind: 'Z-90' } })).toThrow();
    }
  });

  it(`${T} / kus přepíše jen svou hodnotu, ostatní dál jdou z typu; null ji vrátí`, () => {
    const s = shadingSetup();
    s.f.run('window.setShading', { typeId: s.t, shading: { kind: 'Z-90', offset: 10 } });
    s.shade({ kind: 'C-80' });
    expect(s.op().fill?.shading).toEqual({ kind: 'C-80' });
    expect(s.box().depth[0]).toBe(30);
    s.f.run('window.setShading', { typeId: s.t, shading: { offset: 0 } });
    expect(s.box().depth[0]).toBe(20);
    s.f.run('window.setShading', { openingIds: [s.id], shading: { kind: 'Z-70' } });
    expect(shadingSummary(s.f.model, s.op())).toMatchObject({ kind: 'Z-70', own: true });
  });

  it(`${T} / Použít na celý typ: typeId s byType dá nastavení typu a kusy zapomenou své; samotné byType typ nechá`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'C-80', drawn: 40 });
    s.f.run('window.setShading', { typeId: s.t, shading: { kind: 'C-80' }, byType: true });
    expect(s.op().fill && 'shading' in s.op().fill!).toBe(false);
    expect(s.box().values).toMatchObject({ kind: 'C-80', drawn: 0 });
    s.shade({ drawn: 10 });
    s.f.run('window.setShading', { typeId: s.t, byType: true });
    expect(s.box().values).toMatchObject({ kind: 'C-80', drawn: 0 });
  });

  it(`${T} / barva bez kódu odstínu: starý kód neplatí, ani ten z typu`, () => {
    const s = shadingSetup();
    s.f.run('window.setShading', {
      typeId: s.t,
      shading: { kind: 'Z-90', color: '#383e42', colorRef: 'RAL 7016' },
    });
    expect(s.box().values.colorRef).toBe('RAL 7016');
    s.shade({ color: '#112233' });
    expect(s.box().values.colorRef).toBe('#112233');
    s.shade({ colorRef: 'NCS S 7000-N' });
    s.shade({ color: '#223344' });
    expect(s.box().values.colorRef).toBe('#223344');
  });

  it(`${T} / záměna typu okna stínění kusu nesmaže`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    const [other] = s.f.run('windowType.create', { template: 'okno-2k' });
    s.f.run('opening.setFill', { openingIds: [s.id], typeId: other });
    expect(s.op().fill?.shading).toEqual({ kind: 'Z-90' });
  });

  it(`${T} / záměna okna za balkonové dveře a zpět stínění kusu nesmaže, vchodové dveře se nestíní`, () => {
    const s = shadingSetup();
    s.shade({ kind: 'Z-90' });
    s.f.run('opening.update', { openingIds: [s.id], sill: 0 });
    for (const template of ['dvere-balkonove', 'okno-2k']) {
      s.f.run('opening.setFill', { openingIds: [s.id], template });
      expect(s.op().fill?.shading, template).toEqual({ kind: 'Z-90' });
    }
    s.f.run('opening.setFill', { openingIds: [s.id], template: 'dvere-vchodove' });
    expect(s.op().fill?.shading).toBeUndefined();
  });

  it(`${T} / materiál izolace za kastlíkem je hlídaný odkaz: drží materiál a celistvost ho kontroluje`, () => {
    const s = shadingSetup();
    const materialId = Object.values(s.f.model.materials).find((m) => m.category === 'Kov')!.id;
    s.shade({ kind: 'Z-90', materialId });
    expect(materialHolders(s.f.model, materialId)).toContainEqual({ part: 'openings', id: s.id });
    expect(checkIntegrity(s.f.model)).toEqual([]);
    const { [materialId]: _gone, ...materials } = s.f.model.materials;
    expect(checkIntegrity({ ...s.f.model, materials }).map((x) => x.field)).toContain(
      'fill.shading.materialId',
    );
  });

  it(`${T} / formát: stínění typu i kusu přežije uložení a otevření`, () => {
    const s = shadingSetup();
    s.f.run('window.setShading', { typeId: s.t, shading: { kind: 'C-80', drawn: 30 } });
    s.shade({ boxHeight: 300, rails: 'recessed' });
    const read = parseProject(serializeProject(s.f.model));
    if (!read.ok) throw new Error('projekt se neotevřel');
    const back = read.model;
    expect(back.openings[s.id]).toEqual(s.op());
    expect(back.windowTypes[s.t]).toEqual(s.f.model.windowTypes[s.t]);
  });

  it(`${T} / byType u kusů a zároveň nové hodnoty: příkaz odmítne, místo aby hodnoty zahodil`, () => {
    const s = shadingSetup();
    const p = { openingIds: [s.id], byType: true, shading: { kind: 'Z-90' } };
    expect(() => s.f.run('window.setShading', p)).toThrow(/byType/);
  });
});
