// Testovací scéna atypu A4 (navrh-atyp-nabytek-2 kap. 5 A4, STAV-nabytek-atyp.md A4): vymyšlená kancelář –
// pracovní stůl 1 600 × 800 s rámem z jeklu 40 × 40, průchodkou, výklopným blokem zásuvek a zásuvkou pod
// deskou (předměty na desce stolu, navrh-jednotny-predmet J3), vedle kulatý stůl ø 1 200 s centrální nohou.
// Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { tableTop } from '../cabinet/table.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Sample, SampleContext } from './types.ts';

/** Pracovní stůl s doplňky v bodě `at`; vrátí id stolu. */
export function officeDesk(c: SampleContext, at = vec(400, 400), mark = 'S1'): Id {
  const [id] = c.run('cabinet.createTable', {
    storeyId: c.storeyId,
    point: at,
    ...{ width: 1600, depth: 800, height: 750, base: 'frame', template: 'rhs-40x40' },
    mark,
    name: 'Pracovní stůl',
  });
  const cabinetId = id as Id;
  const top = tableTop(c.model.cabinets[cabinetId] as Cabinet);
  if (!top) return cabinetId;
  // Doplňky = předměty na desce: střed (u, v) v soustavě desky, jako klik do desky v editoru stolu.
  for (const [template, u, v] of [
    ['grommet', 1400, 650],
    ['powerBlock', 800, 650],
    ['deskDrawer', 400, 260],
  ] as const)
    c.run('item.place', { template, mount: { kind: 'face', host: { board: [cabinetId, top.id] }, u, v } });
  return cabinetId;
}

/** Kulatý stůl ø 1 200 s centrální nohou (trubka ø 80, patka z obrysu). */
export function roundTable(c: SampleContext, at = vec(2600, 300), mark = 'S2'): Id {
  const [id] = c.run('cabinet.createTable', {
    storeyId: c.storeyId,
    point: at,
    ...{ shape: 'round', base: 'pedestal', width: 1200, height: 750, template: 'tube-80x3' },
    mark,
    name: 'Kulatý stůl',
  });
  return id as Id;
}

export const ATYP_A4_SCENE: Sample = {
  key: 'atyp-stoly',
  title: 'Atyp A4 – stoly na míru: rám z jeklu, centrální noha, doplňky desky',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Kancelář (vymyšlené rozměry): pracovní stůl S1 1 600 × 800 × 750 s rámem z jeklu 40 × 40, průchodkou ' +
    'ø 60, výklopným blokem zásuvek 3× 230 V + 2× USB a zásuvkou pod deskou 500 × 400; kulatý stůl S2 ø 1 200 ' +
    's centrální nohou z trubky ø 80 a patkou. Zkus: vyber stůl › Upravit v editoru › ' +
    'panel Stůl – změň profil podnože na Jekl 60 × 30, přidej průchodku klikem do desky v půdorysu (průchodka je předmět – jde vybrat a posunout i v půdorysu modelu, výřez jde s ní); táhni ' +
    'hranu desky – podnož jde s ní. Nábytek › Stoly vloží další stůl ze šablony.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-400, -600), vec(4400, -600), vec(4400, 2200), vec(-400, 2200)],
      closed: true,
    });
    officeDesk(c);
    roundTable(c);
  },
};
