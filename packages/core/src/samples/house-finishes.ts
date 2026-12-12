// Skladba × úprava povrchu v ukázkovém domě (rozhodnutí uživatele 2026-12-08): podlahy místností mají ve
// skladbě nášlapnou vrstvu ze stejného materiálu jako úprava (dlažba, vinyl) – tloušťku dává skladba, úprava
// jen kladení; malba a obklad mají kód odstínu a výrobek (vymyšlený), vidět ve Výpisu povrchových úprav.
import type { Id } from '../ids/index.ts';
import type { Slab } from '../slab/types.ts';
import type { SampleContext } from './types.ts';

const materialId = (c: SampleContext, name: string) =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id;

/**
 * Kopie podlahy s vlastní skladbou: potěr ztenčený o nášlapnou vrstvu (celková tloušťka 150 zůstane,
 * horní líc nosné desky −150 sedí) a navrch nášlapná vrstva s funkcí povrch.
 */
export function floorWithTop(c: SampleContext, name: string, top: string, thickness: number): Id | undefined {
  const mat = materialId(c, top);
  if (!mat) return undefined;
  const [typeId] = c.run('slabType.duplicate', {
    typeId: c.slabType('Podlaha anhydrit 150'),
    name,
    ownComposition: true,
  });
  c.run('slabType.updateLayer', { typeId, layerIndex: 1, thickness: 50 - thickness });
  c.run('slabType.addLayer', { typeId, layer: { materialId: mat, thickness, function: 'finish' } });
  return typeId;
}

/** Podlahy místností podle úpravy podlahy: dlažba → skladba s dlažbou, vinyl → skladba s vinylem. */
function roomFloors(c: SampleContext) {
  const tiles = floorWithTop(c, 'Podlaha anhydrit s dlažbou 150', 'Dlažba keramická šedá', 10);
  const vinyl = floorWithTop(c, 'Podlaha anhydrit s vinylem 150', 'Vinyl dub', 5);
  const byKind: Record<string, Id | undefined> = { 'floor-tiles': tiles, flooring: vinyl };
  for (const e of Object.values(c.model.elements)) {
    const s = e as Slab;
    if (s.category !== 'slab' || s.link?.kind !== 'room') continue;
    const floor = c.model.rooms[s.link.roomId]?.coverings?.floor;
    const typeId = byKind[c.model.coveringTypes[floor ?? '']?.kind ?? ''];
    if (typeId) c.run('slab.update', { slabIds: [s.id], typeId });
  }
}

export function houseFinishes(c: SampleContext) {
  roomFloors(c);
  c.run('appearance.update', { appearanceId: 'povrch.malba-bila', colorRef: 'NCS S 0502-Y' });
  c.run('coveringType.update', {
    typeId: 'cov-paint-white',
    manufacturer: 'Barvy Vzor',
    product: 'Interiér Plus',
  });
  c.run('appearance.update', { appearanceId: 'povrch.obklad-300x600-bily', colorRef: 'RAL 9016' });
  c.run('coveringType.update', {
    typeId: 'cov-tiling-300x600',
    manufacturer: 'Keramika Vzor',
    product: 'Linea 30×60 lesk',
  });
}
