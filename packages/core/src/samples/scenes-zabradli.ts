// Testovací scéna zábradlí S3 (katalog-schodiste 29–38, cílový vzor uživatele 9b, 2026-12-02): venkovní
// schodiště do L s podestou z terénu na balkon 2.NP. Zábradlí s lanky jednou trasou: strana schodiště →
// hrana balkonu; druhá strana schodiště svislými pruty; volné zábradlí zvýšené terasy. Jen příkazy z registru,
// data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import { stairSidePath } from '../railing/stair-side.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

/** Schodiště do L podél fasády (sever = y 0), horní rameno těsně u fasády; vrátí id a konec pravé strany. */
function outdoorStair(c: SampleContext): { stairId: string; end: Vec2 } {
  const [stairId = ''] = c.run('stair.createPreset', {
    storeyId: c.storeyId,
    shape: 'L-landing',
    origin: vec(1500, -5000),
    direction: 90,
    turn: 'right',
    width: 1000,
    railings: 'both',
  });
  // Horní rameno posunout k fasádě: severní okraj 200 před lícem.
  const top = () => {
    const st = allStairs(c.model).find((s) => s.id === stairId);
    const g = st ? stairGeometry(c.model, st) : 'Schodiště chybí';
    if (typeof g === 'string') throw new Error(g);
    return { g, y: Math.max(...stairSidePath(g, 1000, 'left', 0).map((p) => p.y)) };
  };
  const dy = -200 - top().y;
  const points = (c.model.stairs[stairId]?.points ?? []).map((p) => vec(p.x, p.y + dy));
  c.run('stair.update', { stairId, points });
  const right = stairSidePath(top().g, 1000, 'right', 0);
  return { stairId, end: right[right.length - 1] as Vec2 };
}

/** Balkon 2.NP za horním ramenem (deska) a zábradlí s lanky: pravá strana schodiště → hrany balkonu. */
function balcony(c: SampleContext, upper: string, stairId: string, end: Vec2) {
  const [slabId = ''] = c.run('slab.create', {
    storeyId: upper,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(end.x, end.y), b: vec(end.x + 3000, -200) },
    topOffset: 0,
  });
  const o = (c.model.elements[slabId] as unknown as { outline: Vec2[] }).outline;
  const at = (x: number, y: number) => o.findIndex((p) => Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1);
  const rails = Object.values(c.model.railings).filter((r) =>
    r.segments.some((x) => x.kind === 'stair' && x.stairId === stairId && x.side === 'right'),
  );
  const cables = Object.values(c.model.railingTypes).find((t) => t.source?.itemId === 'ocel-lanka');
  const rail = rails[0];
  if (!cables || !rail) throw new Error('Chybí zábradlí schodiště nebo typ s lanky');
  // Ocelové zábradlí kotvené z boku do schodnice, sloupek vždy u přední hrany stupně (oprava 2026-12-02).
  c.run('railingType.update', { typeId: cables.id, posts: { mount: 'side', onTread: 'front' } });
  c.run('railing.update', {
    railingId: rail.id,
    typeId: cables.id,
    segments: [
      ...rail.segments,
      { kind: 'slab-edge', slabId, from: at(end.x, end.y), to: at(end.x + 3000, -200) },
    ],
  });
}

export const RAILING_SCENE: Sample = {
  key: 'zabradli',
  title: 'Zábradlí S3 – venkovní schodiště do L na balkon, lanka jednou trasou, výška podle ČSN 74 3305',
  kind: 'scena',
  date: '2026-12-02',
  description:
    'Cílový vzor (venkovní ocelové schodiště): schodiště do L z 1.NP na balkon 2.NP. Zkus: 1) 1.NP – madlo ' +
    'zábradlí po obou stranách, nad rovinou řezu čárkovaně; Zobrazení ⋯ jemná = madlo dvěma čarami a sloupky. ' +
    '2) Klikni na zábradlí – info box Kontrola ČSN 74 3305 (výška 900 / 1000 podle volné hloubky, mezera ' +
    'výplně, lanka lezitelná ⚠), délka a počet sloupků; Typ = madlo, sloupky, výplň. 3) 3D – lanka ve sklonu ' +
    'ramene a vodorovně po balkonu (jedna trasa: schodiště → hrana balkonu). 4) Změň šířku schodiště v info ' +
    'boxu – zábradlí jde za ním. 5) Nástroj Zábradlí (Shift+R): Volně, Na schodiště, Po hraně desky. ' +
    '6) Řez A – madlo a sloupky v pohledu. 7) Sloupky na rameni stojí na stupních, na každém n-tém stupni na ' +
    'stejném místě (lanka: z boku u přední hrany, pruty: shora uprostřed); Editor typů › Zábradlí – náhled, ' +
    'Kotvení a Místo na stupni.',
  build(c) {
    rect(c, 'Zdivo 300', 8000, 6000);
    const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    c.run('slab.create', {
      storeyId: upper,
      typeId: c.slabType('ŽB strop 250'),
      rect: { a: vec(0, 0), b: vec(8000, 6000) },
      topOffset: 0,
    });
    const { stairId, end } = outdoorStair(c);
    balcony(c, upper, stairId, end);
    // Zvýšená terasa 600 nad terénem: volné zábradlí (volná hloubka 600 > 500 → nutné, výška 900).
    c.run('railing.create', {
      storeyId: c.storeyId,
      baseOffset: 600,
      segments: [{ kind: 'free', points: [vec(5000, -1200), vec(5000, -3500), vec(8000, -3500)] }],
    });
    c.run('section.create', { start: vec(1500, -6000), end: vec(1500, 500), direction: 'left' });
  },
};
