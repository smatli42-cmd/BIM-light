// Vlastní tvar čalounění (STAV-calouneni 10): opěrák s oblým horním okrajem a bočními křídly – to, co vzory neumí.
// Složený z obyčejných dílů modeláře; vzor pro AI (itemTemplate.language) a pátý kus ukázky.
import type { CustomTemplateDef } from './custom-types.ts';

export const WINGED_BACK: CustomTemplateDef = {
  name: 'Opěrák s křídly',
  markPrefix: 'CA',
  function: 'hardware',
  mounts: ['upholstery'],
  takes: { width: 'šířka', height: 'výška', depth: 'pěna' },
  description: 'Opěrák křesla: oblý horní okraj a dvě křídla dopředu; vyložení křídel je pevné.',
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 700, min: 400, max: 1400 },
    { key: 'výška', label: 'Výška', unit: 'mm', default: 700, min: 300, max: 1400 },
    { key: 'pěna', label: 'Tloušťka pěny', unit: 'mm', default: 80, min: 40, max: 150 },
    { key: 'křídlo', label: 'Vyložení křídel', unit: 'mm', default: 160, min: 60, max: 400 },
  ],
  roles: [{ key: 'soft', label: 'Potah a pěna' }],
  parts: [
    {
      // Oblouk je nad horní hranou desky, aby její rohy nečněly; jeho výška roste se šířkou.
      ...{ id: 'zada', name: 'Záda', role: 'soft' },
      shape: {
        ...{ kind: 'extrusion', axis: 'y', fit: 'exact' },
        contour: {
          points: [
            [0, 0],
            ['šířka', 0],
            ['šířka', 'výška'],
            [0, 'výška'],
          ],
          bulges: [0, 0, 0.35, 0],
        },
      },
      ...{ x: 0, y: 0, z: 0, dy: 'pěna' },
    },
    {
      ...{ id: 'kridlo', name: 'Křídlo', role: 'soft', mirror: 'x' },
      shape: {
        ...{ kind: 'extrusion', axis: 'x', fit: 'exact' },
        contour: {
          points: [
            [0, 0],
            ['křídlo', 0],
            ['křídlo', '0.65 * výška'],
            [0, 'výška'],
          ],
          bulges: [0, 0, 0.2, 0],
        },
      },
      ...{ x: 0, y: 'pěna', z: 0, dx: 'pěna' },
    },
  ],
};
