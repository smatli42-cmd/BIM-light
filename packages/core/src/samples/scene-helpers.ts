// Pomůcky receptů testovacích scén a ukázkového projektu (obdélník stěn, typ podlahy s dlažbou).
import { vec } from '../geometry/index.ts';
import type { SampleContext } from './types.ts';

export const rect = (c: SampleContext, type: string, w: number, h: number, status = 'new') =>
  c.run('wall.rectangle', { storeyId: c.storeyId, typeId: c.type(type), a: vec(0, 0), b: vec(w, h), status });

/**
 * Typ podlahy „Podlaha dlažba 160“ (P3): kopie „Podlaha anhydrit 150“ s vlastní skladbou a keramickou
 * dlažbou 10 mm navrch – stejné kroky jako Duplikovat a „+ vrstva navrch“ v editoru typů. Vrátí id typu.
 */
export function tiledFloor(c: SampleContext): string {
  const [id] = c.run('slabType.duplicate', {
    typeId: c.slabType('Podlaha anhydrit 150'),
    name: 'Podlaha dlažba 160',
    ownComposition: true,
  });
  const layer = { materialId: 'mat-cov-tile-grey', thickness: 10, function: 'finish' };
  c.run('slabType.update', { typeId: id, mark: 'P3' });
  c.run('slabType.addLayer', { typeId: id, layer });
  return id ?? '';
}

interface TileLook {
  readonly name: string;
  readonly color: string;
  /** Formát dlaždice: šířka, výška, spára (mm) a vazba. */
  readonly format: { width: number; height: number; joint: number; bond?: string };
  readonly lineColor: string;
  readonly angle?: number;
}

/**
 * Povrch s formátem dlaždic (Rozhodl Code 24): formát, spára, barva spáry a natočení jsou u povrchu, typ
 * úpravy povrchu na něj odkazuje – stejný postup jako „Nový povrch“ v editoru typů. Vrátí id povrchu.
 */
export function tileLook(c: SampleContext, look: TileLook): string {
  const [id] = c.run('appearance.create', { ...look, hatchId: 'hatch.dlazba-300' });
  return id ?? '';
}
