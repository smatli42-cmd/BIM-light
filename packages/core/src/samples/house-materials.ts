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

/**
 * Povrchové šrafy (navrh-povrchove-srafy, P2): obvodové stěny 2.NP mají vnější vrstvu z dřevěného fasádního
 * obkladu (prkna 140 svisle v pohledech); krytina střechy má tašky z knihovny.
 */
export function houseCladding(c: SampleContext) {
  const upper = Object.values(c.model.storeys).find((st) => st.name === '2.NP');
  const outer = c.type('Obvodová zateplená 465');
  const [materialId] = c.run('material.load', { keys: ['cladding-wood'] });
  const [typeId] = c.run('wallType.duplicate', { typeId: outer, name: 'Obvodová s dřevěným obkladem' });
  if (!upper || !materialId || !typeId) return;
  c.run('wallType.setLayerMaterial', { typeId, layerIndex: 2, materialId });
  const wallIds = Object.values(c.model.elements)
    .filter((e) => e.category === 'wall' && e.storeyId === upper.id && e.typeId === outer)
    .map((e) => e.id);
  if (wallIds.length) c.run('wall.setType', { wallIds, typeId });
}
