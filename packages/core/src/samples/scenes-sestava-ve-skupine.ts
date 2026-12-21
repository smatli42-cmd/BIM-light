// Ukázka S2 (navrh-skupina-sestava 3.5, 3.9, kap. 4): sestava jako člen skupiny a sloučení sestav.
// Vlevo skupina „Kuchyňka“ (stěna + sestava s deskou) a její propojená kopie – každá kopie má vlastní
// sestavu. Vpravo dvě samostatné sestavy pod jednou pracovní deskou – deska nabídne sloučení.
// Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const BOX = { width: 600, height: 870, depth: 560, plinth: 100 };

const cabinets = (c: SampleContext, x: number, n: number): Id[] =>
  Array.from(
    { length: n },
    (_, i) => c.run('cabinet.create', { storeyId: c.storeyId, point: vec(x + i * 600, 0), ...BOX })[0] as Id,
  );

/** Stěna, za ní řada skříněk s deskou jako sestava; obojí ve skupině. */
function kitchenette(c: SampleContext): Id {
  const [wall] = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(-300, 710), vec(2100, 710)],
  });
  const row = cabinets(c, 0, 3);
  c.run('worktop.create', { cabinetIds: row, mark: 'PD1', name: 'Linka' });
  const [a] = c.run('assembly.create', { memberIds: row, name: 'Linka' });
  return c.run('group.create', { memberIds: [wall as Id, a as Id], name: 'Kuchyňka' })[0] as Id;
}

/** Dvě sestavy vedle sebe pod jednou deskou (Upravit v editoru nabídne Sloučit sestavy). */
function twoAssemblies(c: SampleContext) {
  const left = cabinets(c, 9000, 2);
  const right = cabinets(c, 10200, 2);
  c.run('assembly.create', { memberIds: left, name: 'Levá' });
  c.run('assembly.create', { memberIds: right, name: 'Pravá' });
  c.run('worktop.create', { cabinetIds: [...left, ...right], mark: 'PD3', name: 'Přes dvě sestavy' });
}

export const ASSEMBLY_IN_GROUP_SCENE: Sample = {
  key: 'sestava-ve-skupine',
  title: 'Sestava ve skupině a sloučení sestav',
  kind: 'scena',
  date: '2026-12-21',
  description:
    'Vlevo skupina Kuchyňka: stěna a sestava (tři skříňky s deskou), vedle její propojená kopie se ' +
    'vlastní sestavou. Klik vybere skupinu, Tab sestavu, další Tab kus; v seznamu Prvky skupiny je sestava jeden ' +
    'řádek (dvojklik otevře editor). Změň skříňku v jedné kuchyňce – změní se i ve druhé. Vpravo dvě sestavy ' +
    'pod deskou PD3: vyber desku › Sloučit sestavy a upravit v editoru, nebo vyber obě sestavy a Ctrl+G.',
  build(c) {
    const g = kitchenette(c);
    c.run('group.copy', { groupId: g, vector: { x: 4000, y: 0 }, linked: true });
    twoAssemblies(c);
  },
};
