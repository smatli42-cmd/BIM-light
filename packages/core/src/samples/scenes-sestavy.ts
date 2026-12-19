// Testovací scéna sestav nábytku A5a (navrh-atyp-nabytek-2 kap. 5 A5, STAV-nabytek-atyp.md): vymyšlená
// místnost – kuchyňská linka ze čtyř skříněk (dvě spodní s pracovní deskou, dvě horní s horní krycí deskou)
// a pracovní místo (stůl + zásuvkový kontejner pod deskou + dva paravany na desce). Jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { officeDesk } from './scenes-atyp-a4.ts';
import type { Sample, SampleContext } from './types.ts';

const LOW = { width: 600, height: 870, depth: 560, plinth: 100, doors: 1, shelves: 1 };
const HIGH = { width: 600, height: 700, depth: 350, elevation: 1500, doors: 1, shelves: 1 };

const cabinet = (c: SampleContext, at: Vec2, p: Record<string, unknown>): Id =>
  c.run('cabinet.create', { storeyId: c.storeyId, point: at, ...p })[0] as Id;

/** Paravan = jedna deska (pokyn uživatele 2026-12-19): atyp s jedinou svislou deskou na desce stolu. */
export function screen(c: SampleContext, at: Vec2, angle: number, width: number, name: string): Id {
  const id = cabinet(c, at, { angle, width, height: 400, depth: 100, plinth: 0, doors: 0, shelves: 0 });
  c.run('cabinet.update', { cabinetId: id, elevation: 750, name });
  const old = c.model.cabinets[id]?.boards.map((b) => b.id) ?? [];
  c.run('cabinet.addBoard', {
    cabinetId: id,
    role: 'carcass',
    name: 'paravan',
    orientation: 'front',
    ...{ x: 0, y: 82, z: 0, length: width, width: 400, thickness: 18 },
  });
  c.run('cabinet.deleteBoards', { cabinetId: id, boardIds: old });
  return id;
}

const named = (c: SampleContext, id: Id, name: string): Id => (
  c.run('cabinet.update', { cabinetId: id, name }),
  id
);

function kitchen(c: SampleContext) {
  const low = [0, 600].map((x) => named(c, cabinet(c, vec(x, 2290), LOW), 'Spodní skříňka'));
  const high = [0, 600].map((x) => named(c, cabinet(c, vec(x, 2500), HIGH), 'Horní skříňka'));
  const [aid] = c.run('assembly.create', { memberIds: [...low, ...high], name: 'Kuchyňská linka' });
  c.run('worktop.create', { cabinetIds: low });
  c.run('assembly.addSharedPart', { assemblyId: aid, kind: 'topCover' });
}

function workplace(c: SampleContext) {
  const desk = officeDesk(c, vec(3000, 300), '');
  const box = cabinet(c, vec(3150, 350), {
    width: 400,
    height: 600,
    depth: 500,
    plinth: 0,
    doors: 0,
    shelves: 2,
  });
  c.run('cabinet.update', { cabinetId: box, name: 'Kontejner' });
  const back = screen(c, vec(3000, 1000), 0, 1600, 'Paravan čelní');
  const side = screen(c, vec(3100, 300), 90, 700, 'Paravan boční');
  c.run('assembly.create', { memberIds: [desk, box, back, side], name: 'Pracovní místo' });
}

export const SESTAVY_SCENE: Sample = {
  key: 'sestavy',
  title: 'Atyp A5 – sestavy nábytku: kuchyňská linka a pracovní místo',
  kind: 'scena',
  date: '2026-12-19',
  description:
    'Místnost (vymyšlené rozměry): kuchyňská linka A ze čtyř skříněk – dvě spodní s pracovní deskou, dvě ' +
    'horní s horní krycí deskou (společný díl sestavy); pracovní místo = stůl, zásuvkový kontejner pod deskou ' +
    'a dva paravany na desce. Zkus (?flags=sestavy): klik na skříňku vybere celou sestavu, Tab jeden kus; ' +
    'posuň a otoč sestavu; vyjmi kus ze sestavy (dostane vlastní označení); Výkres atypu sestavy; vyber ' +
    'dvě samostatné skříně › Vytvořit sestavu.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-600, -600), vec(5200, -600), vec(5200, 3000), vec(-600, 3000)],
      closed: true,
    });
    kitchen(c);
    workplace(c);
  },
};
