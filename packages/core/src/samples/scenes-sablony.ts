// Testovací scéna vlastních šablon předmětů PS2 + J6 (docs/navrh-p2b-sablony.md 4.3, docs/navrh-jednotny-predmet.md
// 5.1): šablona konferenčního stolku jako data (dva kusy – s policí a bez) a šablona el. zásuvky s uložením na
// svislý líc, osazená do pravého boku skříňky u stěny, kde vyřízne krabici. Jen příkazy, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec } from '../geometry/index.ts';
import { COFFEE_TABLE, SIDE_SOCKET } from './item-template-defs.ts';
import type { Sample, SampleContext } from './types.ts';

/** Skříňka u horní stěny a v jejím pravém boku zásuvka z vlastní šablony (J6). */
function socketInSide(c: SampleContext) {
  const p = vec(900, 2800);
  const wall = wallNear(c.model, c.storeyId, p, 1000);
  if (!wall) throw new Error('Scéna šablony: chybí stěna u skříňky');
  const box = { width: 600, height: 870, depth: 600, plinth: 100, name: 'Komoda' };
  const [cab] = c.run('cabinet.create', { wallId: wall.id, point: p, ...box });
  const side = c.model.cabinets[String(cab)]?.boards.find((b) => b.gen === 'side-r');
  if (!side) throw new Error('Scéna šablony: chybí pravý bok');
  const [socket] = c.run('itemTemplate.create', { definition: SIDE_SOCKET });
  c.run('item.place', {
    template: socket,
    storeyId: c.storeyId,
    point: p,
    mount: { kind: 'face', side: 'side', host: { board: [cab, side.id] }, u: 300, v: 600 },
  });
}

export const TEMPLATES_SCENE: Sample = {
  key: 'sablony',
  title: 'Vlastní šablona předmětu PS2 + J6 – konferenční stolek jako data, zásuvka do boku skříňky',
  kind: 'scena',
  date: '2026-12-18',
  description:
    'Šablony předmětů zadané daty (míry, vzorce, díly) – tak je zakládá AI přes MCP. Dva konferenční stolky ' +
    'ze šablony „Konferenční stolek s policí“: levý s policí, pravý širší bez police. V pravém boku komody ' +
    'zásuvka z šablony „El. zásuvka do boku skříňky“ – díl s rolí výřez vyřízne krabici do dílce. Zkus: ' +
    'klikni na stolek – info box ukáže míry šablony; změň šířku (nad 2000 hlásí chybu), vypni Polici – ' +
    'police zmizí; ve 3D je zásuvka na boku a v dílci otvor. Nástroj Předmět nabídne šablony „(vlastní)“.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
      closed: true,
    });
    const [table] = c.run('itemTemplate.create', { definition: COFFEE_TABLE });
    c.run('item.place', { template: table, storeyId: c.storeyId, point: vec(1200, 1200) });
    c.run('item.place', {
      template: table,
      storeyId: c.storeyId,
      point: vec(2900, 1200),
      params: { šířka: 1600, police: 0 },
    });
    socketInSide(c);
  },
};
