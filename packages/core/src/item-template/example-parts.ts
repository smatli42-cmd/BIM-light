// Vzorové díly nábytku (STAV-tvary-3d D 9): podnože stolu a podpěra police, které nabízejí panely i bez vlastní
// šablony. Výběr vzoru ho přidá do projektu (jako profil z knihovny) a dál se upravuje jako každá vlastní
// šablona. Osy: x po šířce, y od zad dopředu, z nahoru; horní líc výšky dosedne pod desku nebo polici.
import { UPHOLSTERY_LIBRARY } from './example-upholstery.ts';
import type { PartMount } from './furniture-part.ts';
import type { CustomTemplateDef } from './custom-types.ts';

const ROLES = [{ key: 'metal', label: 'Kov' }];
const mm = (key: string, label: string, value: number, min: number, max: number) =>
  ({ key, label, unit: 'mm', default: value, min, max }) as const;
/** Vyboulení čtvrtkruhu (tan 22,5°). */
const QUARTER = Math.SQRT2 - 1;

/** Rám X: dva zkřížené jekly na plech pod deskou; pod stůl patří dva. */
export const X_FRAME: CustomTemplateDef = {
  name: 'Rám X',
  markPrefix: 'PD',
  function: 'hardware',
  mounts: ['tableBase'],
  takes: { depth: 'hloubka', height: 'výška', count: 2 },
  params: [
    mm('hloubka', 'Hloubka', 700, 300, 1500),
    mm('výška', 'Výška', 725, 250, 1200),
    mm('jekl_š', 'Šířka jeklu', 80, 20, 150),
    mm('jekl_t', 'Tloušťka jeklu', 40, 20, 100),
  ],
  derived: [
    { key: 'plech', formula: '6' },
    { key: 'h', formula: 'výška - plech' },
    // Vodorovný řez šikmého jeklu a jeho posun na 1 mm výšky.
    { key: 'pata', formula: 'jekl_t * sqrt(1 + (hloubka/h)^2)' },
    { key: 'sklon', formula: '(hloubka - pata) / h' },
  ],
  checks: [{ formula: 'hloubka > 3*pata', message: 'Rám X je na tak tlustý jekl moc úzký.' }],
  roles: ROLES,
  parts: [
    {
      id: 'x',
      name: 'Kříž',
      role: 'metal',
      shape: {
        kind: 'extrusion',
        axis: 'x',
        fit: 'exact',
        contour: {
          points: [
            [0, 0],
            ['pata', 0],
            ['hloubka/2', '(hloubka - 2*pata) / (2*sklon)'],
            ['hloubka - pata', 0],
            ['hloubka', 0],
            ['(hloubka + pata)/2', 'h/2'],
            ['hloubka', 'h'],
            ['hloubka - pata', 'h'],
            ['hloubka/2', 'hloubka / (2*sklon)'],
            ['pata', 'h'],
            [0, 'h'],
            ['(hloubka - pata)/2', 'h/2'],
          ],
        },
      },
      ...{ x: '0', y: '0', z: '0', dx: 'jekl_š' },
    },
    {
      id: 'p',
      name: 'Plech pod desku',
      role: 'metal',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: 'h', dx: 'jekl_š', dy: 'hloubka', dz: 'plech' },
    },
  ],
};

/** Rám lichoběžník: dva lichoběžníky z jeklu na koncích spojené podélníkem; jeden na celý stůl. */
export const TRAPEZOID_FRAME: CustomTemplateDef = {
  name: 'Rám lichoběžník',
  markPrefix: 'PD',
  function: 'hardware',
  mounts: ['tableBase'],
  takes: { width: 'šířka', depth: 'hloubka', height: 'výška' },
  params: [
    mm('šířka', 'Šířka', 1500, 400, 3500),
    mm('hloubka', 'Hloubka', 700, 300, 1500),
    mm('výška', 'Výška', 725, 250, 1200),
    mm('zúžení', 'Zúžení dole', 100, 0, 300),
    mm('jekl_š', 'Šířka jeklu', 60, 20, 150),
    mm('jekl_t', 'Tloušťka jeklu', 30, 20, 100),
  ],
  derived: [
    { key: 'h', formula: 'výška - jekl_t' },
    { key: 'sklon', formula: 'zúžení / h' },
    { key: 'pata', formula: 'jekl_t * sqrt(1 + sklon^2)' },
    { key: 'uvnitř', formula: 'zúžení + pata - sklon*jekl_t' },
  ],
  checks: [
    { formula: 'hloubka > 2*uvnitř + 50', message: 'Zúžení je na tuto hloubku stolu moc velké.' },
    { formula: 'šířka > 3*jekl_š', message: 'Rám je na tak široký jekl moc krátký.' },
  ],
  roles: ROLES,
  parts: [
    {
      id: 'n',
      name: 'Nohy s patou',
      role: 'metal',
      shape: {
        kind: 'extrusion',
        axis: 'x',
        fit: 'exact',
        contour: {
          points: [
            ['zúžení', 0],
            ['hloubka - zúžení', 0],
            ['hloubka', 'h'],
            ['hloubka - pata', 'h'],
            ['hloubka - uvnitř', 'jekl_t'],
            ['uvnitř', 'jekl_t'],
            ['pata', 'h'],
            [0, 'h'],
          ],
        },
      },
      ...{ x: '0', y: '0', z: '0', dx: 'jekl_š' },
      repeat: { count: '2', dx: 'šířka - jekl_š' },
    },
    {
      id: 'h',
      name: 'Příčník pod deskou',
      role: 'metal',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: 'h', dx: 'jekl_š', dy: 'hloubka', dz: 'jekl_t' },
      repeat: { count: '2', dx: 'šířka - jekl_š' },
    },
    {
      id: 'l',
      name: 'Podélník',
      role: 'metal',
      shape: { kind: 'box' },
      ...{ x: 'jekl_š', y: '(hloubka - jekl_š)/2', z: 'h' },
      ...{ dx: 'šířka - 2*jekl_š', dy: 'jekl_š', dz: 'jekl_t' },
    },
  ],
};

/** Ohýbaná konzole: pásovina ohnutá do L s obloukovou vzpěrou. */
export const BENT_BRACKET: CustomTemplateDef = {
  name: 'Ohýbaná konzole',
  markPrefix: 'KZ',
  function: 'hardware',
  mounts: ['shelfSupport'],
  takes: { depth: 'hloubka' },
  params: [
    mm('hloubka', 'Vyložení', 230, 80, 600),
    mm('výška', 'Výška', 180, 60, 400),
    mm('pás', 'Šířka pásoviny', 40, 15, 80),
    mm('tl', 'Tloušťka pásoviny', 5, 3, 10),
  ],
  derived: [
    { key: 'ohyb', formula: '3*tl' },
    { key: 'r', formula: '0.75 * min(hloubka, výška)' },
    { key: 'pod', formula: 'výška - tl' },
  ],
  checks: [{ formula: 'r > ohyb + 2*tl', message: 'Konzole je na tak silnou pásovinu moc malá.' }],
  roles: ROLES,
  parts: [
    {
      id: 'l',
      name: 'Ohnuté L',
      role: 'metal',
      shape: {
        kind: 'extrusion',
        axis: 'x',
        fit: 'exact',
        contour: {
          points: [
            [0, 0],
            ['tl', 0],
            ['tl', 'výška - ohyb'],
            ['ohyb', 'pod'],
            ['hloubka', 'pod'],
            ['hloubka', 'výška'],
            ['ohyb', 'výška'],
            [0, 'výška - ohyb'],
          ],
          bulges: [0, 0, -QUARTER, 0, 0, 0, QUARTER, 0],
        },
      },
      ...{ x: '0', y: '0', z: '0', dx: 'pás' },
    },
    {
      id: 'v',
      name: 'Oblouková vzpěra',
      role: 'metal',
      shape: {
        kind: 'extrusion',
        axis: 'x',
        fit: 'exact',
        contour: {
          points: [
            ['tl', 'pod - r'],
            ['tl + r', 'pod'],
            ['r', 'pod'],
            ['tl', 'pod - r + tl'],
          ],
          bulges: [QUARTER, 0, -QUARTER, 0],
        },
      },
      ...{ x: '0', y: '0', z: '0', dx: 'pás' },
    },
  ],
};

/** Ližiny: dva obdélníkové rámy z jeklu na koncích spojené podélníky; pod stůl, skříň i lavici. */
export const SLED_BASE: CustomTemplateDef = {
  name: 'Ližiny',
  markPrefix: 'PD',
  function: 'hardware',
  mounts: ['tableBase'],
  takes: { width: 'šířka', depth: 'hloubka', height: 'výška' },
  params: [
    mm('šířka', 'Šířka', 1200, 200, 3500),
    mm('hloubka', 'Hloubka', 400, 150, 1500),
    mm('výška', 'Výška', 150, 60, 1200),
    mm('jekl', 'Strana jeklu', 20, 10, 80),
  ],
  checks: [{ formula: 'min(výška, hloubka) > 2.5*jekl', message: 'Ližiny jsou na tak silný jekl moc malé.' }],
  roles: ROLES,
  parts: [
    ...(['0', 'výška - jekl'] as const).map((z, i) => ({
      ...{
        id: `p${i}`,
        name: i ? 'Příčník pod dnem' : 'Ližina',
        role: 'metal',
        shape: { kind: 'box' as const },
      },
      ...{ x: '0', y: '0', z, dx: 'jekl', dy: 'hloubka', dz: 'jekl' },
      repeat: { count: '2', dx: 'šířka - jekl' },
    })),
    ...(['0', 'hloubka - jekl'] as const).flatMap((y, i) => [
      {
        ...{ id: `s${i}`, name: 'Stojka', role: 'metal', shape: { kind: 'box' as const } },
        ...{ x: '0', y, z: 'jekl', dx: 'jekl', dy: 'jekl', dz: 'výška - 2*jekl' },
        repeat: { count: '2', dx: 'šířka - jekl' },
      },
      {
        ...{ id: `l${i}`, name: 'Podélník', role: 'metal', shape: { kind: 'box' as const } },
        ...{ x: 'jekl', y, z: 'výška - jekl', dx: 'šířka - 2*jekl', dy: 'jekl', dz: 'jekl' },
      },
    ]),
  ],
};

/** Soustružená kuželová noha. */
export const TURNED_LEG: CustomTemplateDef = {
  name: 'Kuželová noha',
  markPrefix: 'NO',
  function: 'hardware',
  mounts: ['leg'],
  takes: { height: 'výška' },
  params: [
    mm('výška', 'Výška', 150, 40, 1100),
    mm('horní', 'Průměr nahoře', 50, 20, 150),
    mm('dolní', 'Průměr dole', 28, 10, 150),
  ],
  checks: [{ formula: 'horní >= dolní', message: 'Kuželová noha se zužuje dolů – dolní průměr zmenši.' }],
  roles: [{ key: 'metal', label: 'Noha' }],
  parts: [
    {
      id: 'n',
      name: 'Noha',
      role: 'metal',
      shape: {
        kind: 'revolve',
        axis: 'z',
        profile: { points: [[0, 0], ['dolní/2', 0], ['horní/2', 'výška'], [0, 'výška']] }, // prettier-ignore
      },
      ...{ x: 'horní/2', y: 'horní/2', z: '0' },
    },
  ],
};

/** Vlásenková noha: ohnutý prut s plechem pod desku, špička ve vnějším předním rohu. */
export const HAIRPIN_LEG: CustomTemplateDef = {
  name: 'Vlásenková noha',
  markPrefix: 'NO',
  function: 'hardware',
  mounts: ['leg'],
  takes: { height: 'výška' },
  params: [
    mm('výška', 'Výška', 400, 120, 1100),
    mm('plech', 'Strana plechu', 110, 70, 200),
    mm('prut', 'Průměr prutu', 12, 6, 20),
  ],
  derived: [
    { key: 'h', formula: 'výška - 5' },
    { key: 'r', formula: 'prut/2' },
  ],
  roles: ROLES,
  parts: [
    {
      id: 'p',
      name: 'Prut',
      role: 'metal',
      shape: {
        kind: 'tube',
        d: 'prut',
        path: [
          { x: 'plech - prut', y: 'plech - prut', z: 'h' },
          { x: 'r + 2*prut', y: 'plech - prut', z: 'r' },
          { x: 'prut', y: 'plech - r - 2*prut', z: 'r' },
          { x: 'prut', y: 'prut', z: 'h' },
        ],
      },
      ...{ x: '0', y: '0', z: '0' },
    },
    {
      id: 'd',
      name: 'Plech pod desku',
      role: 'metal',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: 'h', dx: 'plech', dy: 'plech', dz: '5' },
    },
  ],
};

/** Vzorové díly knihovny podle klíče (parametr `template` příkazů nábytku). */
export const PART_LIBRARY: Readonly<Record<string, { mount: PartMount; def: CustomTemplateDef }>> = {
  'x-frame': { mount: 'tableBase', def: X_FRAME },
  'trapezoid-frame': { mount: 'tableBase', def: TRAPEZOID_FRAME },
  'sled-base': { mount: 'tableBase', def: SLED_BASE },
  'turned-leg': { mount: 'leg', def: TURNED_LEG },
  'hairpin-leg': { mount: 'leg', def: HAIRPIN_LEG },
  'bent-bracket': { mount: 'shelfSupport', def: BENT_BRACKET },
  ...Object.fromEntries(
    Object.entries(UPHOLSTERY_LIBRARY).map(([key, def]) => [key, { mount: 'upholstery' as const, def }]),
  ),
};
