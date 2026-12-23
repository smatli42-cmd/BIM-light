// Nabídka Nový ▾ povrchů: holá barva, dílce, cihly, prkna, čárová šrafa a kazety; míry se pak mění v sekci
// Dílec a spára. Parametry příkazu appearance.create.
import { type Appearance, type Model } from '@bim-light/core';
import { appearanceLook, type SurfaceLook } from '../../surface-picture/index.ts';

interface NewLook {
  readonly id: string;
  readonly label: string;
  readonly name: string;
  readonly params: Pick<Appearance, 'color' | 'hatchId'> & Partial<Pick<Appearance, 'lineColor' | 'format'>>;
}

export const NEW_LOOKS: readonly NewLook[] = [
  { id: 'color', label: 'jen barva', name: 'Nový povrch', params: { color: '#c8c8c8', hatchId: null } },
  {
    id: 'tiles',
    label: 'dlaždice',
    name: 'Nový povrch – dlaždice',
    params: { color: '#d9dcdd', hatchId: 'hatch.dlazba-600' },
  },
  {
    id: 'bricks',
    label: 'cihly',
    name: 'Nový povrch – cihly',
    params: { color: '#a8573f', lineColor: '#cfc8bd', hatchId: 'hatch.cihly-250' },
  },
  {
    id: 'boards',
    label: 'prkna',
    name: 'Nový povrch – prkna',
    params: { color: '#c79a62', hatchId: 'hatch.podlahova-prkna-180' },
  },
  {
    id: 'lines',
    label: 'čáry',
    name: 'Nový povrch – čáry',
    params: { color: '#9aa3a8', hatchId: 'hatch.plech-falc-500' },
  },
  {
    id: 'grid',
    label: 'kazety',
    name: 'Nový povrch – kazety',
    params: {
      color: '#efeee8',
      lineColor: '#a8a8a8',
      hatchId: 'hatch.kazety-1000',
      format: { width: 600, height: 600, joint: 24 },
    },
  },
];

export const newLook = (m: Model, t: NewLook): SurfaceLook =>
  appearanceLook(m, { id: '', name: '', category: 'vlastni', angle: 0, version: 1, ...t.params });
