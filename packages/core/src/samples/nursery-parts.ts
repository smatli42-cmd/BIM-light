// Dva díly „od AI“ do scény čalouněného panelu (docs/maketa-menu-nabytku.md 5): řezaná rozeta na plochu a soustružená
// noha. Ukazují knihovnu dílů a ruční umístění; tvary vymyšlené.
import type { CustomTemplateDef, Formula } from '../item-template/custom-types.ts';

const PETALS = 8;
const n = (v: number) => Math.round(v * 1e4) / 1e4;

/** Obrys květu: body v sedlech mezi lístky, lístek = oblouk ven. */
const petals = Array.from({ length: PETALS }, (_, i): readonly [Formula, Formula] => {
  const a = (i / PETALS) * 2 * Math.PI;
  return [`${n(0.5 + 0.36 * Math.cos(a))}*d`, `${n(0.5 + 0.36 * Math.sin(a))}*d`];
});

export const ROSETTE: CustomTemplateDef = {
  name: 'Rozeta',
  markPrefix: 'OZ',
  function: 'accessory',
  params: [
    { key: 'd', label: 'Průměr', default: 160, min: 40, max: 600, unit: 'mm' },
    { key: 'tl', label: 'Tloušťka', default: 12, min: 4, max: 40, unit: 'mm' },
  ],
  roles: [{ key: 'wood', label: 'Dřevo' }],
  parts: [
    {
      ...{ id: 'kvet', name: 'Lístky', role: 'wood', x: '0', y: '0', z: '0', dy: '0.6*tl' },
      shape: {
        kind: 'extrusion',
        axis: 'y',
        fit: 'exact',
        contour: { points: petals, bulges: petals.map(() => 0.9) },
      },
    },
    {
      ...{ id: 'stred', name: 'Střed', role: 'wood', x: '0.35*d', y: '0', z: '0.35*d' },
      ...{ dx: '0.3*d', dy: 'tl', dz: '0.3*d' },
      shape: { kind: 'cylinder', axis: 'y' },
    },
  ],
};

export const TURNED_LEG: CustomTemplateDef = {
  name: 'Soustružená noha',
  markPrefix: 'NO',
  function: 'accessory',
  params: [
    { key: 'v', label: 'Výška', default: 160, min: 60, max: 800, unit: 'mm' },
    { key: 'd', label: 'Průměr', default: 60, min: 20, max: 160, unit: 'mm' },
  ],
  roles: [{ key: 'wood', label: 'Dřevo' }],
  parts: [
    {
      ...{ id: 'noha', name: 'Noha', role: 'wood', x: '0.5*d', y: '0.5*d', z: '0' },
      shape: {
        kind: 'revolve',
        axis: 'z',
        profile: {
          points: [
            [0, 0],
            ['0.25*d', 0],
            ['0.32*d', '0.55*v'],
            ['0.5*d', '0.7*v'],
            ['0.32*d', '0.85*v'],
            ['0.5*d', '0.9*v'],
            ['0.5*d', 'v'],
            [0, 'v'],
          ],
        },
      },
    },
  ],
};
