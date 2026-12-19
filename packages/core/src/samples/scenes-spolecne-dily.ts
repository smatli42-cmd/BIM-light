// Testovací scéna společných dílů sestavy A5c (STAV-nabytek-atyp.md, Rozhodl Code A5c-1 až A5c-6): vymyšlená
// místnost – kuchyňská linka (4 spodní + 4 horní skříňky) se společným soklem, krycí deskou, krycím bokem
// a lištou pod horními skříňkami; lavice ze tří truhlíků s čalouněným sedákem a opěrákem. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const LOW = { width: 600, height: 870, depth: 560, plinth: 100, doors: 1, shelves: 1 };
const HIGH = { width: 600, height: 700, depth: 350, elevation: 1500, doors: 1, shelves: 1 };
const BOX = { width: 600, height: 400, depth: 450, plinth: 0, doors: 0, shelves: 0 };

function row(c: SampleContext, y: number, p: Record<string, unknown>, name: string, n: number): Id[] {
  return Array.from({ length: n }, (_, i) => {
    const id = c.run('cabinet.create', { storeyId: c.storeyId, point: vec(i * 600, y), ...p })[0] as Id;
    c.run('cabinet.update', { cabinetId: id, name });
    return id;
  });
}

function kitchen(c: SampleContext) {
  const low = row(c, 2290, LOW, 'Spodní skříňka', 4);
  const high = row(c, 2500, HIGH, 'Horní skříňka', 4);
  const [aid] = c.run('assembly.create', { memberIds: [...low, ...high], name: 'Kuchyňská linka' });
  for (const kind of ['plinth', 'topCover', 'sideCover', 'strip'])
    c.run('assembly.addSharedPart', { assemblyId: aid, kind });
}

function bench(c: SampleContext) {
  const boxes = row(c, -300, BOX, 'Truhlík', 3);
  const [aid] = c.run('assembly.create', { memberIds: boxes, name: 'Lavice' });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'seat' });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'backrest' });
}

export const SPOLECNE_DILY_SCENE: Sample = {
  key: 'spolecne-dily',
  title: 'Atyp A5c – společné díly sestavy: sokl, krycí deska, bok, lišta, čalouněná lavice',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Místnost (vymyšlené rozměry): kuchyňská linka A ze čtyř spodních a čtyř horních skříněk se společným ' +
    'soklem (vlastní sokly skříněk zmizí), krycí deskou nad horními, krycím bokem a lištou pod horními; ' +
    'lavice ze tří truhlíků s čalouněným sedákem a opěrákem. Zkus: klik na skříňku vybere sestavu, ' +
    'v info boxu × vyjme kus nebo smaže díl, + Přidat kus a klik na volný truhlík, + Společný díl ▾; ' +
    'vyber díl Tabem a změň Od / Do kusu nebo odsazení; rozšiř skříňku a díl se prodlouží.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-600, -1200), vec(4200, -1200), vec(4200, 3000), vec(-600, 3000)],
      closed: true,
    });
    kitchen(c);
    bench(c);
    // Volný truhlík na zkoušku „+ Přidat kus“.
    const [free] = c.run('cabinet.create', { storeyId: c.storeyId, point: vec(2400, -300), ...BOX });
    c.run('cabinet.update', { cabinetId: free, name: 'Truhlík' });
  },
};
