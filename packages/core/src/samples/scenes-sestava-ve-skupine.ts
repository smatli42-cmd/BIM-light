// Ukázka S2 (navrh-skupina-sestava 3.1, 3.5, 3.9, kap. 4): nábytková sestava jako člen skupiny.
// Vlevo skupina „Kuchyňka“ (stěna + nábytková sestava s deskou) a její propojená kopie – každá kopie má vlastní
// sestavu. Vpravo dvě samostatné sestavy, každá s vlastní deskou (deska vzniká jen v sestavě, jako v editoru
// nábytku); sloučit je jde v editoru. Dál čtyři volné skříně na případ uživatele. Jen příkazy z registru.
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
  const [a] = c.run('assembly.create', { memberIds: row, name: 'Linka' });
  c.run('worktop.create', { cabinetIds: row, mark: 'PD1', name: 'Linka' });
  return c.run('group.create', { memberIds: [wall as Id, a as Id], name: 'Kuchyňka' })[0] as Id;
}

/** Dvě sestavy vedle sebe, každá s vlastní deskou (sloučit jde v editoru nábytku). */
function twoAssemblies(c: SampleContext) {
  const left = cabinets(c, 9000, 2);
  const right = cabinets(c, 10200, 2);
  c.run('assembly.create', { memberIds: left, name: 'Levá' });
  c.run('worktop.create', { cabinetIds: left, mark: 'PD3', name: 'Levá' });
  c.run('assembly.create', { memberIds: right, name: 'Pravá' });
  c.run('worktop.create', { cabinetIds: right, mark: 'PD4', name: 'Pravá' });
}

export const ASSEMBLY_IN_GROUP_SCENE: Sample = {
  key: 'sestava-ve-skupine',
  title: 'Nábytková sestava ve skupině',
  kind: 'scena',
  date: '2026-12-21',
  description:
    'Vlevo skupina Kuchyňka: stěna a nábytková sestava (tři skříňky s deskou), vedle její propojená kopie se ' +
    'vlastní sestavou. Klik vybere skupinu, Tab sestavu, další Tab kus; v seznamu Prvky skupiny je sestava jeden ' +
    'řádek (dvojklik otevře editor). Změň skříňku v jedné kuchyňce – změní se i ve druhé. Vpravo dvě sestavy ' +
    's vlastními deskami: obě vybrané › Seskupit = skupina; sloučit je jde v editoru nábytku (Sloučit s jinou ' +
    'sestavou). Úplně vpravo čtyři volné skříně: vyber dvě › Seskupit = nábytková sestava; pak sestava a dvě ' +
    'zbylé › Seskupit = skupina.',
  build(c) {
    const g = kitchenette(c);
    c.run('group.copy', { groupId: g, vector: { x: 4000, y: 0 }, linked: true });
    twoAssemblies(c);
    cabinets(c, 13000, 4);
  },
};
