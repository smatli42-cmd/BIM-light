// Testovací scéna editoru sestavy A5d (STAV-nabytek-atyp.md, Rozhodl Code A5d-1 až A5d-5): vymyšlená kuchyň –
// linka A06 ze čtyř spodních (600 / 800 / 600 / 400) a tří horních skříněk se společným soklem, krycí deskou
// nad horními a krycím bokem vpravo, jako v maketě A5d. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const LOW = { height: 820, depth: 560, plinth: 100, shelves: 1 };
const HIGH = { height: 720, depth: 320, elevation: 1500, shelves: 1 };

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
    piece(c, 2000, 2140, { ...LOW, width: 400, doors: 1 }, 'Úzká skříňka'),
  ];
  const high = [
    piece(c, 0, 2380, { ...HIGH, width: 600, doors: 1 }, 'Horní skříňka levá'),
    piece(c, 600, 2380, { ...HIGH, width: 800, doors: 2 }, 'Horní skříňka střední'),
    piece(c, 1400, 2380, { ...HIGH, width: 600, doors: 1 }, 'Horní skříňka pravá'),
  ];
  const [aid] = c.run('assembly.create', { memberIds: [...low, ...high], name: 'Kuchyňská linka' });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'topCover', row: 'upper' });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'sideCover', name: 'Krycí bok vpravo' });
}

export const EDITOR_SESTAVY_SCENE: Sample = {
  key: 'editor-sestavy',
  title: 'Atyp A5d – editor celé sestavy a tah konce společného dílu',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Kuchyň (vymyšlené rozměry): linka A06 ze čtyř spodních a tří horních skříněk se soklem, krycí deskou ' +
    'a krycím bokem. Zkus: vyber linku a dvojklik (nebo „Upravit sestavu“ v info boxu) otevře editor sestavy – ' +
    'čelo celé linky, malé řez / půdorys / 3D. Klik vybere kus nebo díl, dvojklik kus otevře, Esc nebo ' +
    '„← Sestava A06“ vrátí. V půdorysu vyber sokl a táhni úchop konce: přichytí se k hraně kusu, Tab / Enter ' +
    'zadá odsazení číslem, Esc zruší.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-1200, -600), vec(3600, -600), vec(3600, 3000), vec(-1200, 3000)],
      closed: true,
    });
    kitchen(c);
  },
};
