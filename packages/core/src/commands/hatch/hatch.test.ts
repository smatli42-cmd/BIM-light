import { describe, expect, it } from 'vitest';
import { HATCH_LIBRARY } from '../../hatch/registry.ts';
import { fixture } from '../../testing/fixture.ts';

const matId = (f: ReturnType<typeof fixture>, name: string) =>
  Object.values(f.model.materials).find((m) => m.name === name)?.id as string;

describe('navrh-povrchove-srafy 4.1, 4.2: modelové šrafy a povrchová šrafa materiálu', () => {
  it('knihovna má modelové šrafy (povrchy) s dílcem v mm skutečnosti a je platná', () => {
    const model = HATCH_LIBRARY.filter((h) => h.units === 'model');
    expect(model.map((h) => h.id)).toContain('hatch.prkna-140');
    expect(model.every((h) => h.group === 'povrchy')).toBe(true);
    expect(HATCH_LIBRARY.find((h) => h.id === 'hatch.dlazba-600')?.module).toMatchObject({
      width: 600,
      height: 600,
    });
  });

  it('4.2: materiál dostane výchozí povrch – kopie povrchu a jeho šrafy přibude do projektu, řez zůstane', () => {
    const f = fixture();
    const id = matId(f, 'Dřevo');
    f.run('material.update', { materialId: id, appearanceId: 'povrch.modrin-prkna-svisle' });
    expect(f.model.materials[id]).toMatchObject({
      hatchId: 'hatch.drevo',
      appearanceId: 'povrch.modrin-prkna-svisle',
    });
    expect(f.model.display.appearances?.['povrch.modrin-prkna-svisle']?.hatchId).toBe('hatch.prkna-140');
    expect(f.model.display.hatches['hatch.prkna-140']?.source?.itemId).toBe('hatch.prkna-140');
    f.run('material.update', { materialId: id, appearanceId: null });
    expect(f.model.materials[id]?.appearanceId).toBeNull();
  });

  it('Rozhodl Code 2: šrafa řezu musí být kreslicí – modelovou šrafu jako řez příkaz odmítne', () => {
    const f = fixture();
    const id = matId(f, 'Dřevo');
    expect(() => f.run('material.update', { materialId: id, hatchId: 'hatch.prkna-140' })).toThrow(
      /kreslicí/,
    );
    expect(() => f.run('material.update', { materialId: id, appearanceId: 'povrch.neni' })).toThrow(
      /neexistuje/,
    );
  });

  it('hatch.create: prkna 120 svisle zadaná dílcem jako formát dlaždice; hatch.update změní dílec', () => {
    const f = fixture();
    const [id] = f.run('hatch.create', {
      name: 'Prkna 120 svisle',
      units: 'model',
      module: { width: 120, height: 3000, joint: 0, bond: 'third' },
    });
    expect(id).toBe('hatch.prkna-120-svisle');
    expect(f.model.display.hatches[id as string]).toMatchObject({ units: 'model', group: 'povrchy' });
    f.run('hatch.update', { hatchId: id, module: { width: 100, height: 3000, joint: 0 } });
    expect(f.model.display.hatches[id as string]?.module?.width).toBe(100);
  });

  it('hatch.update: šrafu řezu nejde přepnout na modelovou; neplatný dílec se odmítne', () => {
    const f = fixture();
    expect(() => f.run('hatch.update', { hatchId: 'hatch.kovy', units: 'model' })).toThrow(/řez/);
    expect(() =>
      f.run('hatch.create', { name: 'X', units: 'paper', module: { width: 100, height: 100, joint: 0 } }),
    ).toThrow(/dílec/);
  });
});
