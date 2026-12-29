// Pračka a sušička volně stojící (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): 600 × 600 × 850, čelo s dvířky
// podle makety. Volba Na sobě postaví na pračku sušičku stejné velikosti. Stojí zády ke stěně jako skříň: měří se od kraje.
import type { ApplianceSpec } from '../../appliance/types.ts';
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { Formula, PartDef } from '../../item-template/custom-types.ts';
import { circle, mmOf, wasteOf, yesNo } from './sanitary-parts.ts';
import { block } from './shower-glass.ts';
import { num, rect, seg, type ItemTemplate } from './spec.ts';

/** Ovládací pás nahoře, jak dvířka vyčnívají z čela, a líc čela v půdorysu od předku (mm). */
const [CONTROL, BULGE] = [120, 20];
/** Ovládací líc: v půdorysu čára tolik od předního okraje. */
export const LAUNDRY_FACE = 60;
/** Kruhová dvířka: vnější a vnitřní poloměr a osa pod vrškem (mm); pračka je široká 600. */
const [DOOR, PORT, AXIS] = [190, 145, 450];

const ROLES = [
  { key: 'casing', label: 'tělo', material: 'sanitary-acrylic' },
  { key: 'front', label: 'dvířka' },
  { key: 'handle', label: 'rám dvířek a ovladače' },
] as const;

const round = (
  id: string,
  name: string,
  role: string,
  z: Formula,
  points: [Formula, Formula][],
): PartDef => ({
  ...{ id, name, role, shape: { kind: 'revolve', axis: 'y', segments: 48, profile: { points } } },
  ...{ x: 'width / 2', y: `depth - ${BULGE}`, z },
});

/** Jeden stroj se spodkem ve výšce `z`; `n` odlišuje díly druhého. */
function machine(n: string, z: Formula, when?: string): PartDef[] {
  const full = { x: 0, y: 0, dx: 'width', dy: `depth - ${BULGE}` };
  const axis = `${z} + height - ${AXIS}`;
  const k = 'min(1, (width - 60) / 540)';
  const parts = [
    block(`telo${n}`, 'Tělo', 'casing', { ...full, z, dz: `height - ${CONTROL}` }),
    block(`pas${n}`, 'Ovládací pás', 'casing', { ...full, z: `${z} + height - ${CONTROL}`, dz: CONTROL }),
    round(`ram${n}`, 'Rám dvířek', 'handle', axis, [
      [`${PORT} * ${k}`, 0],
      [`${DOOR} * ${k}`, 0],
      [`${DOOR} * ${k}`, 12],
      [`${PORT} * ${k}`, BULGE],
    ]),
    round(`dvirka${n}`, 'Dvířka', 'front', axis, [
      [0, 0],
      [`${PORT} * ${k}`, 0],
      [`${PORT} * ${k}`, 8],
      [0, 14],
    ]),
    block(`zasuvka${n}`, 'Zásuvka', 'handle', {
      ...{ x: 30, y: `depth - ${BULGE}`, z: `${z} + height - 95` },
      ...{ dx: 'width * 0.3', dy: 3, dz: 60 },
    }),
  ];
  return parts.map((p) => ({ ...p, ...(when && { when }) }));
}

const spec = (label: string, connections: ApplianceSpec['connections']): ApplianceSpec => ({
  ...{ label, front: 'own', maker: '', code: '', connections },
});

interface Own {
  readonly id: string;
  readonly name: string;
  readonly markPrefix: string;
  readonly ifcPredefined: string;
}

const laundry = (own: Own, stack: boolean, appliance: ApplianceSpec): ItemTemplate => ({
  ...builtinItemTemplate(
    {
      ...{ ...own, function: 'appliance' as const, roles: ROLES },
      params: [
        mmOf('width', 'Šířka', 600, 400, 700),
        mmOf('depth', 'Hloubka', 600, 350, 750),
        mmOf('height', 'Výška', 850, 650, 1000),
        ...(stack ? [{ ...yesNo('stack', 'Na sobě se sušičkou'), default: 0 }] : []),
        ...(stack ? [mmOf('supply', 'Kohout nad podlahou', 500, 200, 1500)] : []),
        wasteOf(550),
      ],
      parts: [...machine('', 0), ...(stack ? machine('2', 'height', 'stack') : [])],
    },
    {
      size: (p) => ({
        ...{ width: num(p, 'width'), depth: num(p, 'depth') },
        height: num(p, 'height') * (num(p, 'stack') ? 2 : 1),
      }),
      plan: (p) => {
        const [w, d] = [num(p, 'width'), num(p, 'depth')];
        const outline = rect(0, 0, w, d, 'outline');
        const front = [outline, seg(0, d - LAUNDRY_FACE, w, d - LAUNDRY_FACE)];
        const drum = {
          ...circle(w / 2, (d - LAUNDRY_FACE) / 2, 0.36 * Math.min(w, d)),
          role: 'hidden' as const,
        };
        return { coarse: front, medium: front, fine: [...front, drum] };
      },
    },
  ),
  appliance,
});

export const WASHER = laundry(
  { id: 'washer', name: 'Pračka', markPrefix: 'PR', ifcPredefined: 'WASHINGMACHINE' },
  true,
  spec('PR', ['230V', 'water', 'drain']),
);
export const DRYER = laundry(
  { id: 'dryer', name: 'Sušička', markPrefix: 'SU', ifcPredefined: 'TUMBLEDRYER' },
  false,
  spec('SU', ['230V', 'drain']),
);
