// Vzory na společném sedáku a opěráku sestavy (docs/STAV-calouneni.md 8): hladká pěna zůstává výchozí, vzor ji
// nahradí v každé řadě, drží pěnu dílu a přežije přepočet.
import { describe, expect, it } from 'vitest';
import { cabinetCustomParts } from '../cabinet/custom-parts.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture } from '../testing/fixture.ts';
import { sharedLabel } from './shared-schedule.ts';

const P = 'STAV-calouneni 8';

function bench(kind = 'seat') {
  const f = fixture();
  const ids = [0, 600, 1200].map(
    (x) =>
      f.run('cabinet.create', {
        ...{ storeyId: f.storeyId, point: { x, y: 20000 }, width: 600, height: 380, depth: 450 },
      })[0]!,
  );
  const [assemblyId] = f.run('assembly.create', { memberIds: ids });
  const [id] = f.run('assembly.addSharedPart', { assemblyId, kind });
  const c = () => f.model.cabinets[id!] as Cabinet;
  const set = (p: object) => f.run('assembly.updateSharedPart', { id, ...p });
  const parts = () => cabinetCustomParts(f.model, c());
  const foam = () => c().boards.filter((b) => b.gen?.includes('-foam'));
  return { f, ids, id: id!, c, set, parts, foam };
}

describe(`${P}: společné čalounění se vzorem`, () => {
  it.each(['seat', 'backrest'])(`${P}: %s – vzor nahradí hladkou pěnu a Zpět ji vrátí`, (kind) => {
    const s = bench(kind);
    expect([s.foam().length, s.parts().length]).toEqual([1, 0]);
    s.set({ upholstery: { template: 'upholstery-channels-v' } });
    expect([s.foam().length, s.parts().length]).toEqual([0, 1]);
    const { shape, box } = s.parts()[0]!;
    expect(shape.depth).toBeCloseTo(kind === 'seat' ? 60 : 40, 3);
    expect(box.dx).toBeCloseTo(1800, 3);
    expect(cabinetClashes(s.f.model)).toEqual([]);
    expect(checkIntegrity(s.f.model)).toEqual([]);
    expect(sharedLabel(s.c(), s.f.model)).toMatch(/podklad 1800 × \d+ × 18, Čalounění Svislé kanály.*potah/);
    s.f.editor.undo();
    expect([s.foam().length, s.parts().length]).toEqual([1, 0]);
  });

  it(`${P}: vzor, který se na sedák nevejde, příkaz odmítne a hladká pěna zůstane`, () => {
    const s = bench();
    const err = (p: object) => {
      const r = s.f.editor.execute('assembly.updateSharedPart', { id: s.id, ...p });
      return r.ok ? '' : r.error.message;
    };
    const plain = { template: 'upholstery-plain' };
    expect(err({ upholstery: { ...plain, cols: 5, gap: 500 } })).toMatch(/nezbylo místo/);
    expect(err({ foam: 8, upholstery: plain })).toMatch(/pěnou 8 mm/);
    expect([s.foam().length, s.parts().length]).toEqual([1, 0]);
    s.set({ upholstery: plain });
    expect(err({ foam: 200 })).toMatch(/pěnou 200 mm/);
    expect(err({ upholstery: { cols: 20, gap: 100 } })).toMatch(/nezbylo místo/);
    expect(err({ name: 'Sedák u okna' })).toBe('');
    expect(s.parts()).toHaveLength(1);
  });

  it(`${P}: širší kus sedák prodlouží, pěna dílu a tloušťka čalounění jsou jedno číslo`, () => {
    const s = bench();
    s.set({ upholstery: { template: 'upholstery-squares', cols: 3 } });
    s.f.run('cabinet.setCorpus', { cabinetId: s.ids[2], width: 900 });
    const width = () => s.parts().reduce((n, p) => n + p.box.dx, 0);
    expect(s.parts()).toHaveLength(3);
    expect(width()).toBeCloseTo(2100 - 10, 3);
    s.set({ foam: 80 });
    expect(s.parts()[0]!.box.dz).toBeCloseTo(80, 3);
    const fittingId = s.c().fittings![0]!.id;
    s.f.run('cabinet.updateFitting', { cabinetId: s.id, fittingId, thickness: 50 });
    expect([s.c().shared!.params.foam, s.parts()[0]!.box.dz]).toEqual([50, expect.closeTo(50, 3)]);
  });

  it(`${P}: jiný vzor si nechá potah i pole, změna potahu nechá vzor`, () => {
    const s = bench();
    s.set({ upholstery: { template: 'upholstery-squares', cols: 3 } });
    const [leather] = s.f.run('material.create', {
      ...{ name: 'Kůže hnědá', category: 'Ostatní', color: '#6b4a32', hatchId: 'hatch.bez-srafy' },
    });
    s.set({ upholstery: { materials: { fabric: leather } } });
    s.set({ upholstery: { template: 'upholstery-channels-v' } });
    const type = s.parts()[0]!.type;
    expect([type.name, type.materials.fabric, s.parts().length]).toEqual(['Svislé kanály', leather, 3]);
    s.set({ upholstery: { cols: null } });
    expect(s.parts()).toHaveLength(1);
  });

  it(`${P}: null vrátí hladkou pěnu s materiálem; odebrání čalounění v editoru také`, () => {
    const s = bench();
    const material = s.foam()[0]!.materialId;
    s.set({ upholstery: { template: 'upholstery-plain' } });
    s.set({ upholstery: null });
    expect([s.foam()[0]?.materialId, s.parts().length]).toEqual([material, 0]);
    s.set({ upholstery: { template: 'upholstery-plain' } });
    s.f.run('cabinet.removeFitting', { cabinetId: s.id, fittingIds: [s.c().fittings![0]!.id] });
    expect([s.foam()[0]?.materialId, s.parts().length]).toEqual([material, 0]);
  });

  it(`${P}: jiný společný díl vzor nemá`, () => {
    const s = bench('topCover');
    const r = s.f.editor.execute('assembly.updateSharedPart', {
      ...{ id: s.id, upholstery: { template: 'upholstery-plain' } },
    });
    expect(r.ok ? '' : r.error.message).toMatch(/jen sedák \(seat\) a opěrák \(backrest\)/);
  });
});
