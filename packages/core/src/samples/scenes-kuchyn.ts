// Testovací scéna pracovní desky E4e (docs/STAV-nabytek.md, E4e): kuchyň do L – horní řada spodních skříněk
// s mezerou na myčku, pravá řada až do rohu, jedna pracovní deska přes obě řady se spojem v rohu, pohled
// na linku a řez deskou; náhled 2: skříňka pod dřez (nosné lišty, kratší zásuvka, výřez pro sifon), dřez
// s výřezem v desce a ruční výřez pro baterii. Jen příkazy z registru, data vymyšlená.
import { wallNear } from '../cabinet/place.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const BASE = { height: 870, depth: 560, plinth: 100 };

/** Spodní kuchyňská skříňka zády ke stěně u bodu (bod = střed šířky). */
function base(c: SampleContext, p: Vec2, width: number, template = 'kitchen-base'): Id {
  const wall = wallNear(c.model, c.storeyId, p, 1000);
  if (!wall) throw new Error('Scéna kuchyň: chybí stěna u skříňky');
  const [id] = c.run('cabinet.create', {
    wallId: wall.id,
    point: p,
    width,
    ...BASE,
    name: 'Kuchyňská spodní',
  });
  c.run('cabinet.fromTemplate', { cabinetId: id, template });
  // Šablona dá šířku 600 a hloubku nové linky; tahle má korpusy hluboké 560 (přihrádky šablony zůstanou).
  c.run('cabinet.setCorpus', { cabinetId: id, width, depth: BASE.depth });
  return id as Id;
}

export function kitchenL(c: SampleContext): { cabinets: Id[]; worktop: Id } {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
    closed: true,
  });
  // Líc horní stěny y = 2900, pravé x = 3900. Horní řada 300–3340 (mezera 1500–2100 na myčku), pravá řada
  // od rohu dolů.
  const top = [
    base(c, vec(600, 2800), 600),
    base(c, vec(1200, 2800), 600, 'kitchen-sink'),
    base(c, vec(2400, 2800), 600),
    base(c, vec(3020, 2800), 640),
  ];
  const right = [base(c, vec(3800, 2600), 600), base(c, vec(3800, 2000), 600)];
  const cabinets = [...top, ...right];
  const [worktop] = c.run('worktop.create', {
    cabinetIds: cabinets,
    joints: [3040],
    overhang: { right: 20 },
  });
  // Náhled 2: dřez nad skříňkou K2 (pod dřez) udělá výřez v desce sám; baterie = ruční kruhový výřez.
  c.run('item.place', { template: 'sink', storeyId: c.storeyId, point: vec(1200, 2860) });
  c.run('cutout.add', { worktopId: worktop, shape: 'circle', x: 1200, y: 2850, width: 35 });
  // Náhled 3: tvar nakreslený 2D kresbou nad pravou řadou převzatý jako výřez (cutout.addShape); dvířka K1
  // s madlem vodorovně nahoře (cabinet.setHandle).
  const pts = [vec(3480, 1850), vec(3760, 1850), vec(3760, 2150), vec(3620, 2150), vec(3480, 2050)];
  const [shape] = c.run('draft.create', {
    storeyId: c.storeyId,
    shape: { kind: 'polyline', path: { points: pts, bulges: pts.map(() => 0), closed: true } },
  });
  c.run('cutout.addShape', { worktopId: worktop, shapeId: shape });
  c.run('cabinet.setHandle', { cabinetId: top[0], path: [1], orient: 'horizontal', place: 'top', edge: 50 });
  c.run('furniture.setMark', { elementId: top[1], mark: 'K2' });
  // Stejné skříňky mají společné označení (Type Mark): K3 = tři stejné zásuvkové, ostatní jsou každá jiná.
  c.run('furniture.setMark', { elementId: top[2], mark: 'K3' });
  c.run('furniture.setMark', { elementId: top[0], mark: 'K1' });
  c.run('furniture.setMark', { elementId: top[3], mark: 'K4' });
  return { cabinets, worktop: worktop as Id };
}

export const KITCHEN_SCENE: Sample = {
  key: 'kuchyn',
  title: 'Pracovní deska a výřezy E4e – kuchyň do L, deska přes víc skříněk, spoj v rohu, dřez s výřezem',
  kind: 'scena',
  date: '2026-12-13',
  description:
    'Kuchyň do L: šest spodních skříněk, jedna pracovní deska PD1 přes obě řady i přes mezeru ' +
    'na myčku, přesah vpředu 20 mm, spoj v rohu. Zkus: klikni na hranu desky – info box ukáže tloušťku, přesahy, ' +
    'spoje a materiál; posuň krajní skříňku K3 dole – deska jde za ní; smaž ji – deska ji vypustí. Vyber dvě skříňky a ' +
    'tlačítkem Pracovní deska založ novou. Dřez nad K2 má výřez v desce – posuň ho, výřez jde s ním; smaž ho, ' +
    'výřez zmizí. K2 je skříňka pod dřez: lišty místo stropu, kratší zásuvka, výřez pro sifon v zádech. ' +
    'Nad pravou řadou je tvar nakreslený 2D kresbou převzatý jako výřez; K1 má madlo dvířek vodorovně nahoře. ' +
    'Pohled Linka a Řez deskou, &3d ukáže desku s otvory na skříňkách.',
  build(c) {
    kitchenL(c);
    c.run('section.create', {
      start: vec(200, 1800),
      end: vec(3400, 1800),
      direction: 'left',
      name: 'Linka',
    });
    c.run('section.create', {
      start: vec(1200, 1600),
      end: vec(1200, 3400),
      direction: 'left',
      name: 'Řez deskou',
    });
  },
};
