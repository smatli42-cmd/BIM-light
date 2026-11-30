// Testovací scéna – odkazová čára popisky místnosti (pokyn uživatele 2026-11-30): malé WC a komora, razítka
// vedle domu (čára se zapnula sama posunem razítka mimo obrys), u komory lomená čára se šipkou. Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';
import { rect } from './scene-helpers.ts';

export const ROOM_LEADER_SCENE: Sample = {
  key: 'mistnost-odkaz',
  title: 'Místnosti – popiska vedle malé místnosti s odkazovou čarou (rovnou i lomenou)',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Dům 6 × 4 m, v rohu malé WC a komora. Razítka obou jsou pod domem a vede od nich odkazová čára do ' +
    'místnosti (zapnula se sama posunem razítka mimo obrys): u WC rovná s tečkou, u komory lomená se šipkou. ' +
    'Zkus: 1) Táhni razítko WC – čára jde za ním a míří vždy na střed celého razítka (začíná na jeho okraji); ' +
    'v info boxu přidej do razítka další řádky (Razítko stylu – výška, obvod…), čára se přepočítá. 2) Vyber ' +
    'komoru: úchyty = konec čáry a bod lomu (táhni), kolečko v půlce úseku přidá lom; pravý klik na lom ho ' +
    'odebere, srovnaný lom zmizí sám. Při tažení napiš číslo – posun bodu. 3) Info box místnosti: ' +
    '„Odkazová čára“ zap / vyp, zakončení (tečka, šipka, nic), Konec do bodu místnosti. 4) Panel Vrstvy → ' +
    'Místnosti → Odkaz popisky místnosti hromadně skryje čáry.',
  build(c) {
    const storeyId = c.storeyId;
    rect(c, 'Zdivo 300', 6000, 4000);
    const p100 = { typeId: c.type('Příčka 100') };
    c.line(vec(1300, 0), vec(1300, 1600), p100);
    c.line(vec(0, 1600), vec(2500, 1600), p100);
    c.line(vec(2500, 0), vec(2500, 1600), p100);
    const room = (x: number, y: number, name: string) =>
      c.run('room.create', { storeyId, point: vec(x, y), name })[0] ?? '';
    const wc = room(650, 800, 'WC');
    const store = room(1900, 800, 'Komora');
    room(3500, 2800, 'Pokoj');
    // Razítka pod dům: posun mimo obrys zapne odkazovou čáru (Rozhodl Code).
    c.run('room.update', { roomId: wc, stampAt: vec(-500, -1800) });
    c.run('room.update', { roomId: store, stampAt: vec(4200, -1600) });
    c.run('room.addTagLeaderElbow', { roomId: store, segment: 0, point: vec(1900, -1600) });
    c.run('room.setTagLeader', { roomIds: [store], endMark: 'arrow' });
  },
};
