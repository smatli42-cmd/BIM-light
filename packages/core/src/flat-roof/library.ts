// Vzory skladeb ploché střechy (plocha-strecha P4, vymyšlená orientační data, ne výrobce). Vrstvy odspodu,
// materiály klíčem knihovny materiálů. Do nového projektu se nekopírují (Rozhodl Code P4 3): načte je
// příkaz `slabType.load` jako kopii s odkazem na původ (základ 21).
import type { LibrarySlabType } from '../slab/library.ts';
import type { LibraryLayer } from '../wall-type/library.ts';
import type { LayerVariable } from '../wall-type/types.ts';

export const FLAT_ROOF_LIBRARY_ID = 'bim-light-flat-roofs';

/** Vrstva vzoru; `variable` = spádová / vyrovnávací vrstva. */
export type FlatRoofLayer = LibraryLayer & { readonly variable?: LayerVariable };

export type FlatRoofTemplate = Omit<LibrarySlabType, 'layers'> & {
  readonly layers: readonly FlatRoofLayer[];
};

const L = (material: string, thickness: number, fn: LibraryLayer['function'], variable?: LayerVariable) => ({
  material,
  thickness,
  function: fn,
  ...(variable ? { variable } : {}),
});

const RC = L('reinforced-concrete', 200, 'core');
const VAPOUR = L('bitumen-membrane', 4, 'finish');
const MEMBRANE = L('bitumen-membrane', 8, 'finish');

const roof = (
  key: string,
  name: string,
  mark: string,
  layers: readonly FlatRoofLayer[],
): FlatRoofTemplate => ({
  key,
  name,
  mark,
  slabFunction: 'roof',
  loadBearing: true,
  layers,
});

export const FLAT_ROOF_LIBRARY: readonly FlatRoofTemplate[] = [
  roof('flat-warm-tapered', 'Plochá střecha jednoplášťová – spádové klíny', 'S1', [
    RC,
    VAPOUR,
    L('insulation-eps', 160, 'insulation'),
    L('insulation-eps', 20, 'insulation', 'slope'),
    L('pvc-membrane', 2, 'finish'),
  ]),
  roof('flat-ventilated', 'Plochá střecha dvouplášťová', 'S2', [
    RC,
    VAPOUR,
    L('mineral-wool', 200, 'insulation'),
    L('wood', 60, 'core', 'slope'),
    L('osb', 22, 'core'),
    MEMBRANE,
  ]),
  roof('flat-inverted', 'Plochá střecha obrácená', 'S3', [
    RC,
    L('concrete', 30, 'core', 'slope'),
    MEMBRANE,
    L('insulation-xps', 160, 'insulation'),
    L('pebble', 50, 'finish'),
  ]),
  roof('flat-green-extensive', 'Zelená střecha extenzivní', 'S4', [
    RC,
    VAPOUR,
    L('insulation-eps', 160, 'insulation'),
    L('insulation-eps', 20, 'insulation', 'slope'),
    L('pvc-membrane', 2, 'finish'),
    L('drainage-board', 20, 'finish'),
    L('substrate', 80, 'finish'),
  ]),
  roof('flat-green-intensive', 'Zelená střecha intenzivní', 'S5', [
    RC,
    L('concrete', 30, 'core', 'slope'),
    MEMBRANE,
    L('insulation-xps', 160, 'insulation'),
    L('drainage-board', 40, 'finish'),
    L('substrate', 300, 'finish'),
  ]),
  roof('flat-terrace-pedestals', 'Terasa na terčích', 'S6', [
    RC,
    L('concrete', 30, 'core', 'slope'),
    MEMBRANE,
    L('insulation-xps', 160, 'insulation'),
    L('pedestals', 150, 'finish', 'level'),
    L('paving-concrete', 40, 'finish'),
  ]),
];

export const flatRoofTemplate = (key: string): FlatRoofTemplate | undefined =>
  FLAT_ROOF_LIBRARY.find((t) => t.key === key);
