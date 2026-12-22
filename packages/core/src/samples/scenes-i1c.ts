// Testovací scéna I1c (docs/STAV-interier.md, I1c): označení, údaje a výpis nábytku. Vymyšlený byt – šatna
// se dvěma skříněmi na míru (A01, A02) a pokoj se stolem, židlemi a postelí (N01…); v půdorysu popisky
// nábytku navázané na kusy, výpis nábytku celý a výpis jen šatny. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { cabinetAt } from './scenes-nabytek.ts';
import type { Sample, SampleContext } from './types.ts';

/** Obvod 7000 × 4000 a příčka v x = 3000: vlevo šatna 104, vpravo pokoj 105. */
function flat(c: SampleContext): { closet?: string; room?: string } {
  const [bottom, , top] = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(7000, 0), vec(7000, 4000), vec(0, 4000)],
    closed: true,
  });
  c.run('wall.create', {
    storeyId: c.storeyId,
    typeId: c.type('Příčka 125'),
    path: { kind: 'line', start: vec(3000, 0), end: vec(3000, 4000) },
    connections: [
      { end: 'start', wallId: bottom, at: 'ATPATH' },
      { end: 'end', wallId: top, at: 'ATPATH' },
    ],
  });
  const [closet] = c.run('room.create', { storeyId: c.storeyId, point: vec(1500, 2000) });
  const [room] = c.run('room.create', { storeyId: c.storeyId, point: vec(5000, 2000) });
  if (closet) c.run('room.update', { roomId: closet, number: '104', name: 'Šatna' });
  if (room) c.run('room.update', { roomId: room, number: '105', name: 'Pokoj' });
  return { ...(closet && { closet }), ...(room && { room }) };
}

const at = (c: SampleContext, x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });

/** Popiska v půdorysu navázaná na kus: hrot do středu kusu, zalomení stranou. */
function label(c: SampleContext, id: string | undefined, tip: [number, number], elbow: [number, number]) {
  if (!id) return;
  c.run('draft.create', {
    storeyId: c.storeyId,
    shape: {
      kind: 'label',
      tip: vec(...tip),
      elbow: vec(...elbow),
      text: '',
      link: { elementId: id },
    },
  });
}

export const I1C_SCENE: Sample = {
  key: 'i1c',
  title: 'Nábytek I1c – označení A01 / N01, výpis nábytku po místnostech, popiska nábytku',
  kind: 'scena',
  date: '2026-12-14',
  description:
    'Byt se šatnou 104 (dvě skříně na míru A01 a A02) a pokojem 105 (stůl, čtyři židle, postel – N01…). ' +
    'V půdorysu popisky navázané na kusy (označení – název). V Projektu › Výkazy „Výpis nábytku“ a „Výpis ' +
    'nábytku – šatna“ (filtr Místnost). Zkus: klikni na skříň – info box ukáže místnost; ' +
    'přepiš označení předmětu v oddílu Kus – popiska i výpis se změní; zkopíruj skříň – kopie má stejné A01, po změně rozměru dostane A03; ' +
    'skříně v šatně popisku nemají – vyber skříň › Přidat popisku, nebo místnost 104 › Popsat nábytek, ' +
    'případně bez výběru Popisy › Popsat všechen nábytek (kus s popiskou další nedostane); ve výkazu ' +
    'změň filtr Podlaží / Místnost.',
  build(c) {
    const { closet } = flat(c);
    const box = { height: 2200, depth: 600, plinth: 80, shelves: 4, doors: 2 };
    cabinetAt(c, vec(700, 3700), { ...box, width: 1100, name: 'Šatní skříň' });
    cabinetAt(c, vec(1850, 3700), { ...box, width: 1000, name: 'Botník', height: 1200 });
    const [table] = c.run('item.place', { template: 'table', ...at(c, 4500, 1200), params: { chairs: 4 } });
    const [bed] = c.run('item.place', { template: 'bed', ...at(c, 6850, 2600), rotation: -90 });
    // Skříně v šatně jsou bez popisky: zkouší se na nich Přidat popisku a Popsat nábytek (2026-12-14).
    label(c, table, [4500, 1600], [3600, 2600]);
    label(c, bed, [6000, 2600], [5300, 3500]);
    c.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    if (closet)
      c.run('schedule.create', {
        source: 'furniture',
        name: 'Výpis nábytku – šatna',
        filter: { roomIds: [closet] },
      });
    // Popisky ukazují vedle kolečka i název: vlastní typ popisky.
    const rows = ['{Označení}', { text: '{Název}', place: 'beside' }];
    const [typeId] = c.run('labelType.create', { name: 'Kolečko a název vedle', rows });
    c.run('label.setType', { elementIds: [table, bed], typeId });
  },
};
