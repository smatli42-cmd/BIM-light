// Testovací scéna „obsah-dlouhy“ (navrh-obsah, maketa data.js): vymyšlený dům se 4 podlažími, 14 kusy nábytku
// a 40 uloženými pohledy na 16 výkresech – dlouhé seznamy Obsahu, dlouhé názvy. Jen příkazy z registru.
import { vec, type Vec2 } from '../geometry/index.ts';
import { obsahSheets } from './obsah-dlouhy-vykresy.ts';
import type { Sample, SampleContext } from './types.ts';

/** Podlaží, místnosti a kusy scény podle krátkých klíčů. */
export interface LongHouse {
  readonly storeys: Readonly<Record<string, string>>;
  readonly rooms: Readonly<Record<string, string>>;
  readonly pieces: Readonly<Record<string, string>>;
}

const W = 12000;
const D = 9000;
const [X, Y] = [6000, 4500];
/** Čtvrtina podlaží: vlevo dole, vpravo dole, vlevo nahoře, vpravo nahoře. */
const CENTER: readonly Vec2[] = [vec(3000, 2250), vec(9000, 2250), vec(3000, 6750), vec(9000, 6750)];

const ROOMS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  '1.PP': [
    ['0.01', 'Sklep'],
    ['0.02', 'Prádelna'],
  ],
  '1.NP': [
    ['1.01', 'Zádveří'],
    ['1.02', 'Kuchyně s jídelnou'],
    ['1.03', 'Obývací pokoj'],
    ['1.04', 'Koupelna u vstupu'],
  ],
  '2.NP': [
    ['2.01', 'Ložnice'],
    ['2.02', 'Dětský pokoj'],
    ['2.03', 'Koupelna'],
    ['2.04', 'Šatna'],
  ],
  '3.NP': [
    ['3.01', 'Pracovna'],
    ['3.02', 'Koupelna pro hosty'],
  ],
};

/** Označení, název, místnost, šířka, výška, hloubka. */
const PIECES: readonly (readonly [string, string, string, number, number, number])[] = [
  ['N01', 'Kuchyňská linka', '1.02', 3000, 900, 600],
  ['N02', 'Ostrůvek s výklopným stolem', '1.02', 1800, 900, 900],
  ['N03', 'Jídelní lavice', '1.02', 1600, 450, 420],
  ['N04', 'Botník se sedákem', '1.01', 1000, 480, 380],
  ['N05', 'Vestavěná šatní skříň', '1.01', 1800, 2400, 600],
  ['N06', 'Knihovna s krbem', '1.03', 3200, 2400, 400],
  ['N07', 'Televizní stěna', '1.03', 2600, 1800, 420],
  ['N08', 'Skříňka pod umyvadlo', '1.04', 900, 560, 460],
  ['N09', 'Skříň nad pračkou', '0.02', 700, 1000, 400],
  ['N10', 'Postel s čalouněným čelem', '2.01', 1800, 420, 2000],
  ['N11', 'Vestavěná skříň pod šikminou', '2.04', 2400, 1600, 600],
  ['N12', 'Psací stůl s policemi', '2.02', 1400, 1500, 600],
  ['N13', 'Skříňka pod dvě umyvadla', '2.03', 1400, 560, 480],
  ['N14', 'Pracovní stůl s kontejnerem', '3.01', 1800, 740, 800],
];

function storeys(c: SampleContext): Record<string, string> {
  const at = (storeyId: string, where: 'above' | 'below', name: string) =>
    c.run('storey.insert', { storeyId, where, name })[0] as string;
  const second = at(c.storeyId, 'above', '2.NP');
  const third = at(second, 'above', '3.NP');
  return { '1.PP': at(c.storeyId, 'below', '1.PP'), '1.NP': c.storeyId, '2.NP': second, '3.NP': third };
}

/** Obvod a příčky do kříže; ve sklepě a pod střechou jen jedna. */
function shell(c: SampleContext, storeyId: string, four: boolean) {
  const typeId = c.type('Zdivo 300');
  const points = [vec(0, 0), vec(W, 0), vec(W, D), vec(0, D)];
  c.run('wall.chain', { storeyId, typeId, closed: true, points });
  c.line(vec(X, 0), vec(X, D), { storeyId });
  if (four) c.line(vec(0, Y), vec(W, Y), { storeyId });
}

function rooms(c: SampleContext, ids: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [storey, list] of Object.entries(ROOMS)) {
    const storeyId = ids[storey] as string;
    shell(c, storeyId, list.length > 2);
    list.forEach(([number, name], i) => {
      const [id] = c.run('room.create', { storeyId, point: CENTER[i], name });
      c.run('room.update', { roomId: id, number });
      out[number] = id as string;
    });
  }
  return out;
}

function pieces(c: SampleContext, rs: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  const used: Record<string, number> = {};
  for (const [mark, name, room, width, height, depth] of PIECES) {
    const [storey, i] = Object.values(ROOMS)
      .flatMap((list) => list.map((r, k) => [r[0], k] as const))
      .filter(([n]) => n === room)
      .map(([, k]) => [c.model.rooms[rs[room] as string]?.storeyId, k] as const)[0] as [string, number];
    const row = used[room] ?? 0;
    used[room] = row + 1;
    const p = CENTER[i] as Vec2;
    const point = vec(p.x - 1600, p.y - 1700 + row * 1200);
    const [id] = c.run('cabinet.create', { storeyId: storey, point, mark, name, width, height, depth });
    const [d] = c.run('pieceDrawing.create', {
      targetId: id,
      sides: ['top', 'front', 'left', 'section'],
      view3d: true,
      scale: 20,
    });
    out[mark] = d as string;
    // Druhá stejná skříňka vedle: výkres platí pro oba kusy (2×).
    if (mark === 'N08')
      c.run('cabinet.create', {
        ...{ storeyId: storey, point: vec(point.x, point.y + 1400), mark, name, width, height, depth },
      });
  }
  return out;
}

function sections(c: SampleContext) {
  const cut = (name: string, x1: number, y1: number, x2: number, y2: number) =>
    c.run('section.create', { name, start: vec(x1, y1), end: vec(x2, y2) });
  cut('Řez A – schodištěm', 3000, -1000, 3000, D + 1000);
  cut('Řez B – obývacím pokojem a krbem', -1000, 6500, W + 1000, 6500);
  cut('Řez C – přístavbou a terasou', 9000, -1000, 9000, D + 1000);
  cut('Řez D – koupelnami nad sebou', 10500, -1000, 10500, D + 1000);
  cut('Řez E – detail napojení střechy', -1000, 2000, W + 1000, 2000);
}

/** Dvě zídky na terase jako skupina, ať je v Obsahu i její typ. */
function terrace(c: SampleContext) {
  const typeId = c.type('Zdivo 300');
  const wall = (x: number) => c.line(vec(x, -4000), vec(x, -2500), { typeId });
  c.run('group.create', { memberIds: [wall(2000), wall(6000)], name: 'Zídky na terase' });
}

export const OBSAH_DLOUHY_SCENE: Sample = {
  key: 'obsah-dlouhy',
  title: 'Dlouhý Obsah – 4 podlaží, 14 kusů nábytku, 40 pohledů, 16 výkresů',
  kind: 'scena',
  date: '2026-12-27',
  description:
    'Vymyšlený dům s mnoha pohledy a dlouhými názvy. Zkus v Obsahu: ' +
    'klik na hlavičku skupiny nebo kusu ji sbalí, Sbalit vše, hledání „kuch“ nebo „INT.01“, ⋯ u řádku; v Pohledech ' +
    'dělit podle složky, druhu, kusu a výkresu a ukázat Jen bez výkresu; pohled nebo složku přetáhnout jinam a přes + ' +
    'založit Novou složku. Patička ukáže otevřený pohled v seznamu. ' +
    'V Organizátoru založ Nový výkres, napiš název a přetáhni na něj pohledy; kresbu přetáhni na jiný výkres. ' +
    'AI: „které pohledy ještě nejsou na výkresu“ (sheet.list › views › sheets).',
  build(c) {
    const ids = storeys(c);
    const rs = rooms(c, ids);
    const ps = pieces(c, rs);
    sections(c);
    c.run('elevation.create', {});
    terrace(c);
    obsahSheets(c, { storeys: ids, rooms: rs, pieces: ps });
  },
};
