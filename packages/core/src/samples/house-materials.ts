// Materiály ukázkového domu (rozhodnutí uživatele 2026-12-08): z knihovny XPS (sokl, podlaha na terénu)
// a OSB (krov, vikýř), vlastní malba přidaná hromadně jako AI ze snímku jiného programu.
import type { SampleContext } from './types.ts';

export function houseMaterials(c: SampleContext) {
  c.run('material.load', { keys: ['insulation-xps', 'osb'] });
  c.run('material.createMany', {
    materials: [
      {
        name: 'Malba šalvějová',
        category: 'Povrchové úpravy',
        color: '#b8c4a6',
        hatchId: 'hatch.bez-srafy',
        note: 'Ukázka: malba jiné barvy přidaná v Editoru typů › Materiály',
      },
    ],
  });
}
