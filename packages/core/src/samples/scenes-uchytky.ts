// Testovací scéna J5 – úchytky z modelu (docs/navrh-jednotny-predmet.md, akceptační list docs/STAV-predmet.md):
// úchytka čela je typ předmětu (madlo, knoflík, úchytková lišta). Čtyři skříňky vedle sebe: stejné madlo
// = jeden typ U1, delší madlo = U2, kopie typu „Madlo nerez“, knoflíky na zásuvkách, lišta, tlačný otvírač.
// Jen příkazy z registru, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const BOX = { width: 800, height: 870, depth: 560, plinth: 100 };

/** Skříňka o dvou přihrádkách vedle sebe (vlevo dvířka, vpravo zásuvky nebo dvířka). */
function pair(c: SampleContext, x: number, right: 'door' | 'drawers'): Id {
  const p = vec(x, 2800);
  const wall = wallNear(c.model, c.storeyId, p, 1000);
  if (!wall) throw new Error('Scéna úchytky: chybí stěna u skříňky');
  const [id] = c.run('cabinet.create', { wallId: wall.id, point: p, ...BOX });
  const cabinetId = id as Id;
  c.run('cabinet.splitSpace', { cabinetId, path: [], dir: 'cols' });
  c.run('cabinet.setSpace', { cabinetId, path: [0], front: 'door', hinge: 'left' });
  c.run('cabinet.setSpace', {
    cabinetId,
    path: [1],
    front: right,
    ...(right === 'drawers' && { drawers: 3 }),
  });
  return cabinetId;
}

/** Skříňky s úchytkami různých typů; vrací id skříněk a typ „Madlo nerez“. */
export function handleCabinets(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
    closed: true,
  });
  const bar = (length: number) => ({ template: 'handleBar', params: { length } });
  const a = pair(c, 600, 'drawers');
  c.run('cabinet.setSpace', { cabinetId: a, path: [0], handle: bar(160) });
  c.run('cabinet.setSpace', { cabinetId: a, path: [1], handle: { template: 'handleKnob' } });
  const b = pair(c, 1500, 'door');
  c.run('cabinet.setSpace', { cabinetId: b, path: [0], handle: bar(160) });
  c.run('cabinet.setSpace', { cabinetId: b, path: [1], handle: bar(320) });
  const d = pair(c, 2400, 'door');
  for (const path of [[0], [1]]) {
    c.run('cabinet.setSpace', { cabinetId: d, path, handle: { template: 'handleEdge' } });
  }
  const e = pair(c, 3300, 'drawers');
  for (const path of [[0], [1]])
    c.run('cabinet.setSpace', { cabinetId: e, path, handle: { template: 'push' } });
  const u1 = c.model.cabinets[a]?.spaces;
  const typeId =
    u1?.kind === 'split' && u1.children[0]?.kind === 'panel' ? u1.children[0].handle?.typeId : null;
  const [steel] = c.run('itemType.duplicate', { typeId, name: 'Madlo nerez' });
  c.run('itemType.update', { typeId: steel, params: { length: 192 } });
  c.run('cabinet.setSpace', { cabinetId: d, path: [0], handle: { typeId: steel } });
  return { cabinets: [a, b, d, e], steel: steel as Id };
}

export const HANDLES_SCENE: Sample = {
  key: 'uchytky',
  title: 'Jednotný předmět J5 – úchytky jako typy předmětů (madlo, knoflík, lišta)',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Úchytka čela je typ předmětu. Madlo 160 na dvou skříňkách je jeden typ U1, madlo 320 typ U2, ' +
    '„Madlo nerez“ (192) je kopie U1; knoflíky na zásuvkách, úchytková lišta na třetí skříňce, tlačný ' +
    'otvírač na čtvrté. Zkus: otevři editor skříně a v kování (Díly) uvidíš řádek za každý typ; v seznamu ' +
    'typů předmětů změň rozteč U1 – změní se madla na obou skříňkách; v editoru dej čelu jiné madlo ' +
    '(Úchytka) – vznikne nebo se použije typ se stejnou roztečí.',
  build(c) {
    handleCabinets(c);
  },
};
