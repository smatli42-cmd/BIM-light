// AI scénář: materiály (rozhodnutí uživatele 2026-12-08) – AI přečte knihovnu, načte chybějící materiál,
// přidá víc vlastních materiálů jedním příkazem (např. přepsaných ze snímku) a použije je ve skladbě.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface LibRow {
  key: string;
  name: string;
  library: string;
  lambda: number | null;
  inProject: string | null;
}
interface MatRow {
  id: string;
  name: string;
  lambda: number | null;
  density: number | null;
  usage: { types: number };
  source: { libraryId: string; itemId: string } | null;
}
interface TypeRow {
  id: string;
  name: string;
}

describe('AI scénář: materiály – knihovna, hromadné přidání, použití ve skladbě', () => {
  it('načte XPS z knihovny, přidá dvě malby najednou a XPS dá do zateplené stěny', () => {
    const c = start();
    const lib = c.ai.call<LibRow[]>('material.library');
    const xps = must(lib.find((r) => r.name === 'Tepelná izolace XPS'));
    expect(xps.inProject).toBeNull();
    expect(must(lib.find((r) => r.name === 'Beton prostý')).inProject).not.toBeNull();

    const [xpsId] = c.ai.call<string[]>('material.load', { keys: [xps.key] });
    const ids = c.ai.call<string[]>('material.createMany', {
      materials: [
        { name: 'Malba zelená', category: 'Povrchové úpravy', color: '#cfe0b8', hatchId: 'hatch.bez-srafy' },
        {
          name: 'Omítka tepelněizolační',
          category: 'Omítky',
          color: '#e8e0cc',
          hatchId: 'hatch.omitky',
          lambda: 0.09,
          density: 350,
        },
      ],
    });
    expect(ids).toHaveLength(2);

    const types = c.ai.call<TypeRow[]>('wallType.list');
    const typeId = must(types.find((t) => t.name === 'Obvodová zateplená 465')).id;
    c.ai.call('wallType.setLayerMaterial', { typeId, layerIndex: 1, materialId: must(xpsId) });

    const list = c.ai.call<MatRow[]>('material.list');
    const x = must(list.find((m) => m.id === xpsId));
    expect(x).toMatchObject({
      lambda: 0.034,
      source: { libraryId: 'bim-light-basic', itemId: 'insulation-xps' },
    });
    expect(x.usage.types).toBeGreaterThan(0);
    expect(must(list.find((m) => m.name === 'Omítka tepelněizolační'))).toMatchObject({
      lambda: 0.09,
      density: 350,
    });
    expect(c.ai.call<LibRow[]>('material.library').find((r) => r.key === xps.key)?.inProject).toBe(xpsId);
  });
});
