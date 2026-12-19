// Testovací scéna Moje atypy A5b (STAV-nabytek-atyp.md, Rozhodl Code A5b): vymyšlená kuchyň – linka K01 ze tří
// spodních skříněk se soklem a samostatná šatní skříň Š01. Obojí jde uložit do Moje atypy a vložit vedle
// (nebo v jiném projektu). Knihovna je mimo projekt, scéna ji neplní. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const LOW = { height: 820, depth: 560, plinth: 100, shelves: 1 };

function piece(c: SampleContext, x: number, y: number, p: Record<string, unknown>, name: string): Id {
  const id = c.run('cabinet.create', { storeyId: c.storeyId, point: vec(x, y), ...p })[0] as Id;
  c.run('cabinet.update', { cabinetId: id, name });
  return id;
}

function kitchen(c: SampleContext) {
  const low = [
    piece(c, 0, 2140, { ...LOW, width: 600, doors: 2 }, 'Skříňka pod dřez'),
    piece(c, 600, 2140, { ...LOW, width: 800, doors: 0, shelves: 3 }, 'Zásuvková skříňka'),
    piece(c, 1400, 2140, { ...LOW, width: 600, doors: 2 }, 'Skříňka s dvířky'),
  ];
  const [aid] = c.run('assembly.create', { memberIds: low, name: 'Kuchyňská linka' });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  const w = piece(
    c,
    3000,
    2100,
    { width: 1000, height: 2200, depth: 600, doors: 2, shelves: 4 },
    'Šatní skříň',
  );
  c.run('cabinet.update', { cabinetId: w, mark: 'Š01' });
}

export const MOJE_ATYPY_SCENE: Sample = {
  key: 'moje-atypy',
  title: 'Atyp A5b – Moje atypy: uložit atyp a sestavu, vložit, aktualizovat',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Kuchyň (vymyšlené rozměry): linka ze tří skříněk se soklem a šatní skříň. Zkus: vyber šatní skříň → ' +
    '„Uložit atyp…“, vyber linku → „Uložit sestavu…“. V nabídce Nábytek dole Moje atypy (záložky Skříně / ' +
    'Stoly / Sestavy): klik na položku, obrys visí pod kurzorem, mezerník otočí o 90°, klik vloží vcelku ' +
    '(skříň u zdi zády ke stěně). Změň původní linku, ulož ji pod stejným názvem (verze 2) a u vložené kopie ' +
    'v info boxu „Aktualizovat z knihovny“. Spravovat… = přejmenovat, smazat, uložit do souboru a nahrát.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-1200, -600), vec(4600, -600), vec(4600, 3000), vec(-1200, 3000)],
      closed: true,
    });
    kitchen(c);
  },
};
