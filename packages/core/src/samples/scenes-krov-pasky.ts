// Testovací scéna k připomínkám uživatele ke krovu (2026-11-29): stojatá stolice v půdorysu – dvě vaznice,
// sloupky k vaznicím, pásky (parametrické – úhel, výška napojení na sloupek od podlahy, strana), krokve po 1 m
// a párová kleština; kóty v půdorysu (sloupek od čela vaznice, vaznice od sebe) a v Řezu A (výška
// vaznice, osy vaznic), které posunou trám změnou čísla. Jeden sloupek je bez pásků – na zkoušku ve 3D.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const PURLIN_Y = [2000, 5000];
const POST_X = [1000, 5000, 9000];

/** Krokve 45° po 1 m: spodní líc od okapu (z 900) přes horní líc vaznic (2900) ke hřebeni (y 3500). */
function rafters(c: SampleContext): string[][] {
  const r = (x: number, y0: number) =>
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'rafter',
      start: { x, y: y0, z: 900 },
      end: { x, y: 3500, z: 4400 },
      vAlign: 'bottom',
    })[0] as string;
  return [500, 1500, 2500, 3500, 4500, 5500, 6500, 7500, 8500, 9500].map((x) => [r(x, 0), r(x, 7000)]);
}

/** Vaznice, sloupky k jejich spodnímu líci, pásky na obě strany (kromě posledního sloupku první vaznice). */
function stolice(c: SampleContext) {
  return PURLIN_Y.map((y, i) => {
    const [purlin] = c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'purlin',
      start: { x: 0, y, z: 2900 },
      end: { x: 10000, y, z: 2900 },
      vAlign: 'top',
    });
    const posts = POST_X.map(
      (x) => c.run('beam.post', { storeyId: c.storeyId, point: vec(x, y), topId: purlin })[0] as string,
    );
    posts.forEach((post, k) => {
      if (i === 0 && k === 2) return;
      for (const side of [1, -1])
        c.run('beam.brace', { postId: post, purlinId: purlin, side, angle: 45, footHeight: 1800 });
    });
    return { purlin: purlin as string, posts };
  });
}

function dims(c: SampleContext, s: ReturnType<typeof stolice>) {
  const [a, b] = s as [(typeof s)[0], (typeof s)[0]];
  const ref = (ownerId: string, edge: number) => ({ outline: 'beam', ownerId, edge });
  c.run('dimension.create', {
    viewId: c.viewId,
    kind: 'linear',
    refs: [ref(a.purlin, 3), ref(a.posts[0] as string, 3)],
    offset: -900,
  });
  c.run('dimension.create', {
    viewId: c.viewId,
    kind: 'linear',
    refs: [ref(a.purlin, 4), ref(b.purlin, 4)],
    offset: -900,
  });
  const [sec] = c.run('section.create', { start: vec(5000, -500), end: vec(5000, 7500), name: 'Řez A' });
  c.run('sectionDim.create', {
    sectionId: sec,
    a: { kind: 'storey', storeyId: c.storeyId },
    b: { kind: 'edge', elementId: a.purlin, edge: 'top' },
    offset: -300,
  });
  c.run('sectionDim.create', {
    sectionId: sec,
    a: { kind: 'side', elementId: a.purlin, side: 'axis' },
    b: { kind: 'side', elementId: b.purlin, side: 'axis' },
    offset: 3600,
  });
}

export const KROV_PASKY: Sample = {
  key: 'krov-pasky',
  title: 'Krov – pásky upravitelné, Tab přes vaznici, pásek ve 3D, kóty posouvají trámy',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Stojatá stolice: 2 vaznice, sloupky, pásky, krokve po 1 m, párová kleština, kóty a Řez A. Zkus: 1) klikni ' +
    'na pásek – v info boxu „Pásek“ změň úhel, „Výšku napojení na sloupek od podlahy“ (náhled s kótou) ' +
    'nebo stranu; posuň sloupek – pásky jdou s ním. 2) Nástroj Trám (J), role Pásek: v půdorysu najeď na ' +
    'sloupek pod vaznicí – zvýrazní se sloupek, Tab přepne na vaznici (stavový řádek), klik použije. Pravý ' +
    'sloupek horní vaznice nemá pásky. 3) Totéž ve 3D okně: klik na sloupek a na vaznici (strana podle místa ' +
    'kliku); role Kleština: klik na dvě protější krokve. 4) Kóty: vyber sloupek, klikni na číslo kóty od čela ' +
    'vaznice a napiš 3000 – sloupek se posune. V Řezu A klikni na číslo výšky vaznice a napiš 3100 – vaznice ' +
    'se zvedne, sloupky i pásky ji sledují; vodorovná kóta os vaznic posune druhou vaznici.',
  build(c) {
    const slabType = c.slabType('ŽB strop 250');
    c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: slabType,
      rect: { a: vec(0, 0), b: vec(10000, 7000) },
      topOffset: 0,
    });
    const s = stolice(c);
    const pairs = rafters(c);
    c.run('beam.collarPair', { rafterIds: pairs[4], z: 3600 });
    dims(c, s);
  },
};
