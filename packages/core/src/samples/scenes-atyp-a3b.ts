// Testovací scéna atypu A3b (navrh-atyp-nabytek-2 kap. 5 A3 body 2–4, STAV-nabytek-atyp.md A3b): otevřená
// knihovna A31 – bočnice s horním předním rohem seříznutým obloukem R 200 (dílec z obrysu), obě police
// s přední hranou R3 (profil hrany) a tvarovaný sokl po levém boku, čele a pravém boku s pokosy (profilový
// dílec). Vedle recepce R1: horní deska se zaobleným čelem (oblouk 200 mm dopředu), boční hrany desky R3
// (hrana stolu) a ozdobná lišta po oblouku pod deskou (profilový dílec po křivce). Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import { boardOutlineEdges } from '../cabinet/board-edges.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const Q = Math.tan(Math.PI / 8);

/** Knihovna 900 × 2 000 × 580, dvě police, bez dvířek a soklu; vrátí id. */
function bookcase(c: SampleContext): Id {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(300, 600),
    ...{ width: 900, height: 2000, depth: 580, plinth: 0, shelves: 2, doors: 0 },
    mark: 'A31',
    name: 'Knihovna – tvarované dílce',
  });
  return id as Id;
}

/** Bočnice (obě, knihovna je souměrná): obrys s obloukem R 200 na horním předním rohu. */
function shapedSides(c: SampleContext, id: Id) {
  const sides = c.model.cabinets[id]?.boards.filter((x) => x.role === 'carcass' && x.orientation === 'side');
  for (const b of sides ?? []) {
    const [l, w] = [b.length, b.width];
    c.run('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: b.id,
      contour: {
        points: [vec(0, 0), vec(l, 0), vec(l, w), vec(200, w), vec(0, w - 200)],
        bulges: [0, 0, 0, Q, 0],
      },
    });
  }
}

/** Police s přední hranou R3. */
function roundedShelves(c: SampleContext, id: Id): Id {
  const [r3] = c.run('profile.create', { template: 'hrana-r3' });
  for (const b of c.model.cabinets[id]?.boards ?? [])
    if (b.role.startsWith('shelf'))
      c.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: b.id, edge: 0, profileId: r3 });
  return r3 as Id;
}

/** Recepce 1 600 × 1 100 × 600: deska se zaobleným čelem, boční hrany R3, ozdobná lišta po oblouku. */
function reception(c: SampleContext, r3: Id, sokl: Id) {
  const [id] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(1900, 300),
    ...{ width: 1600, height: 1100, depth: 600, plinth: 0, shelves: 0, doors: 0 },
    mark: 'R1',
    name: 'Recepce – zaoblené čelo',
  });
  const cid = id as Id;
  const boards = () => c.model.cabinets[cid]?.boards ?? [];
  const top = boards()
    .filter((b) => b.orientation === 'flat')
    .sort((a, b) => b.z - a.z)[0];
  if (!top) return;
  const [l, w] = [top.length, top.width];
  // Čelo desky obloukem vybouleným dopředu o 200 mm (vyboulení = 2 · 200 / 1 600).
  c.run('cabinet.setBoardOutline', {
    cabinetId: cid,
    boardId: top.id,
    contour: { points: [vec(0, 0), vec(l, 0), vec(l, w), vec(0, w)], bulges: [(2 * 200) / l, 0, 0, 0] },
  });
  const shaped = boards().find((b) => b.id === top.id);
  for (const e of shaped ? boardOutlineEdges(shaped) : [])
    if (e.name === 'levá' || e.name === 'pravá')
      c.run('cabinet.setEdgeProfile', { cabinetId: cid, boardId: top.id, edge: e.index, profileId: r3 });
  // Ozdobná lišta po oblouku čela těsně pod deskou (dráha v půdorysu zprava doleva, profil vpravo od směru =
  // pod přesahem desky; po směru hodin = záporné vyboulení).
  const z = top.z - 100;
  c.run('cabinet.addProfilePart', {
    cabinetId: cid,
    profileId: sokl,
    path: [
      { x: top.x + l, y: top.y, z },
      { x: top.x, y: top.y, z },
    ],
    arcs: [(-2 * 200) / l],
    name: 'ozdobná lišta',
    role: 'cover',
  });
}

export const ATYP_A3B_SCENE: Sample = {
  key: 'a3b',
  title: 'Atyp A3b – bočnice z obrysu, hrana R3, sokl a lišta po oblouku',
  kind: 'scena',
  date: '2026-12-16',
  description:
    'Knihovna A31: bočnice mají horní přední roh seříznutý obloukem R 200, police přední hranu R3 a kolem ' +
    'skříně je tvarovaný sokl s pokosy v rozích. Zkus: vyber skříň › Upravit v editoru › vyber bočnici › ' +
    'Upravit v Editoru 2D – otevře se okno Editoru 2D, změň oblouk (Zaoblit, kóta R) a Hotovo; řez, pohled, 3D ' +
    'i seznam dílců („tvar dle výkresu“) se změní. U police vyber Profil hrany › přední = Hrana R3 (v řezu ' +
    'zaoblená hrana, ve výpisu „hrana: R3“). Bez výběru dílce v panelu Profilové dílce: sokl, + Lišta. ' +
    'Recepce R1: deska se zaobleným čelem, ozdobná lišta po oblouku – v panelu Profilové dílce vyber lištu ' +
    '› Nakreslit dráhu… (okno Editoru 2D: čáry, oblouky, křivka; rovina půdorys / čelo / bok).',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-300, -300), vec(3700, -300), vec(3700, 1500), vec(-300, 1500)],
      closed: true,
    });
    const id = bookcase(c);
    shapedSides(c, id);
    const r3 = roundedShelves(c, id);
    const [sokl] = c.run('profile.create', { template: 'sokl-tvarovany' });
    c.run('cabinet.addProfilePart', {
      cabinetId: id,
      profileId: sokl,
      sides: ['left', 'front', 'right'],
      name: 'sokl tvarovaný',
    });
    reception(c, r3, sokl as Id);
  },
};
