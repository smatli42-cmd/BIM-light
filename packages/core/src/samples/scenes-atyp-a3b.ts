// Testovací scéna atypu A3b (navrh-atyp-nabytek-2 kap. 5 A3 body 2–4, STAV-nabytek-atyp.md A3b): otevřená
// knihovna A31 – bočnice s horním předním rohem seříznutým obloukem R 200 (dílec z obrysu), obě police
// s přední hranou R3 (profil hrany) a tvarovaný sokl po levém boku, čele a pravém boku s pokosy (profilový
// dílec). Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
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
function roundedShelves(c: SampleContext, id: Id) {
  const [r3] = c.run('profile.create', { template: 'hrana-r3' });
  for (const b of c.model.cabinets[id]?.boards ?? [])
    if (b.role.startsWith('shelf'))
      c.run('cabinet.setEdgeProfile', { cabinetId: id, boardId: b.id, edge: 0, profileId: r3 });
}

export const ATYP_A3B_SCENE: Sample = {
  key: 'a3b',
  title: 'Atyp A3b – bočnice z obrysu, hrana R3, tvarovaný sokl',
  kind: 'scena',
  date: '2026-12-16',
  description:
    'Knihovna A31: bočnice mají horní přední roh seříznutý obloukem R 200, police přední hranu R3 a kolem ' +
    'skříně je tvarovaný sokl s pokosy v rozích. Zkus: vyber skříň › Upravit v editoru › vyber bočnici › ' +
    'Upravit obrys… – otevře se okno Editoru 2D, změň oblouk (Zaoblit, kóta R) a Hotovo; řez, pohled, 3D ' +
    'i seznam dílců („tvar dle výkresu“) se změní. U police vyber Profil hrany › přední = Hrana R3 (v řezu ' +
    'zaoblená hrana, ve výpisu „hrana: R3“). Bez výběru dílce v panelu Profilové dílce: sokl, + Lišta.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(-300, -300), vec(1800, -300), vec(1800, 1500), vec(-300, 1500)],
      closed: true,
    });
    const id = bookcase(c);
    shapedSides(c, id);
    roundedShelves(c, id);
    const [sokl] = c.run('profile.create', { template: 'sokl-tvarovany' });
    c.run('cabinet.addProfilePart', {
      cabinetId: id,
      profileId: sokl,
      sides: ['left', 'front', 'right'],
      name: 'sokl tvarovaný',
    });
  },
};
