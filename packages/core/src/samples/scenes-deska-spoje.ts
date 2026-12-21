// Testovací scéna E4f (docs/STAV-nabytek-e4f.md): kuchyň do L se spojem desky v rohu na pokos, poloostrov do T
// (na tupo) v sestavě s Volnou deskou a skříňka s výřezy v horní desce (otvor a zářez u hrany v půdorysu).
// Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { worktopJunctionEnds } from '../worktop/geometry.ts';
import { kitchenL } from './scenes-kuchyn.ts';
import type { Sample, SampleContext } from './types.ts';

const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

/** Konec řady se skříňkou `cabinetId`, který jde spojit (scéna bere stejnou nabídku jako info box). */
function junctionAt(c: SampleContext, worktopId: Id, cabinetIds: readonly Id[]) {
  const w = c.model.worktops[worktopId];
  const e = w && worktopJunctionEnds(c.model, w).find((x) => cabinetIds.includes(x.cabinetId as Id));
  if (!e) throw new Error('Scéna deska-spoje: chybí konec řady pro spoj');
  return { worktopId, cabinetId: e.cabinetId, end: e.end };
}

/** Poloostrov do T: řada 4 skříněk a od jejího čela uprostřed řada 2 skříněk; sestava s Volnou deskou. */
function peninsula(c: SampleContext) {
  const at = (x: number, y: number, angle = 0) =>
    c.run('cabinet.create', { storeyId: c.storeyId, point: vec(x, y), angle, ...BASE })[0] as Id;
  const row = [0, 600, 1200, 1800].map((x) => at(5000 + x, 2300));
  const arm = [0, -600].map((y) => at(5900, 2300 + y, -90));
  const [wt] = c.run('worktop.create', { cabinetIds: [...row, ...arm], mark: 'PD2', name: 'Poloostrov' });
  c.run('worktop.setJunction', { ...junctionAt(c, wt as Id, arm), kind: 'butt' });
  const [top] = c.run('cabinet.createTop', {
    storeyId: c.storeyId,
    point: vec(5000, 200),
    width: 1200,
    depth: 600,
    elevation: 900,
    mark: 'VD1',
  });
  // Seskupit nad samým nábytkem dělá sestavu (navrh-skupina-sestava 3.1).
  c.run('assembly.create', { memberIds: [...row, ...arm, top], name: 'Poloostrov s odkládací deskou' });
}

/** Skříňka s výřezem uprostřed horní desky a zářezem u zadní hrany. */
function cutCabinet(c: SampleContext) {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(8500, 2300),
    ...{ width: 1000, height: 800, depth: 600 },
    mark: 'K9',
  });
  const top = c.model.cabinets[id as string]?.boards.find((b) => b.gen === 'top');
  if (!top) throw new Error('Scéna deska-spoje: skříň bez horní desky');
  c.run('cutout.add', { cabinetId: id, boardId: top.id, x: 400, y: 250, width: 150, depth: 90, radius: 10 });
  c.run('cutout.add', { cabinetId: id, boardId: top.id, x: 750, y: 560, width: 200, depth: 80, radius: 0 });
}

export const WORKTOP_JUNCTIONS_SCENE: Sample = {
  key: 'deska-spoje',
  title: 'Pracovní deska E4f – roh na pokos, poloostrov do T, deska v sestavě, výřez dílce v půdorysu',
  kind: 'scena',
  date: '2026-12-20',
  description:
    'Kuchyň do L (PD1) má roh spojený na pokos: šikmá spára od vnitřního rohu k vnějšímu, deska jsou dva ' +
    'kusy. Zkus: klikni na hranu desky – v info boxu u „Roh – … konec řady“ přepni na tupo nebo bez spoje. ' +
    'Vpravo poloostrov PD2 do T: kratší řada končí na hraně dlouhé (pokos v T nejde). Poloostrov je sestava ' +
    's Volnou deskou VD1 – desky jdou s ní. Skříňka K9 má v horní desce výřez ' +
    'a zářez u hrany – v půdorysu jsou otvor v dílci, ne pomocná čára (i v editoru skříně).',
  build(c) {
    const { cabinets, worktop } = kitchenL(c);
    c.run('worktop.update', { worktopId: worktop, joints: [] });
    c.run('worktop.setJunction', { ...junctionAt(c, worktop, cabinets.slice(4)), kind: 'miter' });
    peninsula(c);
    cutCabinet(c);
  },
};
