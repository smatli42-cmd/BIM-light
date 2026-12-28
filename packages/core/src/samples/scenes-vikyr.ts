// Testovací scéna vikýře (prvky stavby 15, 2026-11-30): půdní vestavba se zachovaným krovem (stojatá stolice
// z generátoru, stávající), nová střecha a pultový vikýř s čelem v líci fasády a dvěma francouzskými okny.
// Nadezdívka pod čelem je přerušená (okna do podlahy). Druhý vikýř na protější straně stojí na střeše.
// Jen příkazy z registru (vymyšlený domek 10 × 8 m, sklon 45°, nadezdívka 800).
import { vec } from '../geometry/index.ts';
import { KNEE, LENGTH, SPAN } from './krov-frame.ts';
import type { Sample, SampleContext } from './types.ts';

/** Nadezdívka (s mezerou pro čelo vikýře, nebo průběžná), strop pod podkrovím a sedlová střecha. */
export function attic(c: SampleContext, gap?: [number, number]): string {
  const roofTypeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } };
  const typeId = c.type('Zdivo 300');
  const wall = (a: [number, number], b: [number, number]) =>
    c.run('wall.create', {
      storeyId: c.storeyId,
      typeId,
      path: { kind: 'line', start: vec(...a), end: vec(...b) },
      height,
      status: 'existing',
    })[0] as string;
  const walls = [
    ...(gap ? [wall([0, 0], [gap[0], 0]), wall([gap[1], 0], [LENGTH, 0])] : [wall([0, 0], [LENGTH, 0])]),
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId,
      points: [vec(LENGTH, 0), vec(LENGTH, SPAN), vec(0, SPAN), vec(0, 0)],
      height,
      status: 'existing',
    }),
  ].flat();
  const [roofId = ''] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId: roofTypeId,
    rect: { a: vec(0, 0), b: vec(LENGTH, SPAN) },
    shape: 'gable',
    slope: 45,
    refOffset: KNEE,
  });
  c.run('wall.attachRoof', { wallIds: walls, roofId });
  c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(0, 0), b: vec(LENGTH, SPAN) },
    topOffset: 0,
    status: 'existing',
  });
  return roofId;
}

/** Nadezdívka po obou stranách čela v líci fasády končí na bočnicích vikýře (fronta DS2-3, R2812-5). */
function joinCheeks(c: SampleContext): void {
  const walls = Object.values(c.model.elements).flatMap((e) => (e.category === 'wall' ? [e] : []));
  const at = (x: number) => walls.find((w) => w.path.start.x === x && w.path.end.x === x)?.id;
  for (const w of walls) {
    if (w.path.start.y !== 0 || w.path.end.y !== 0 || w.status !== 'existing') continue;
    const [end, x] =
      w.path.start.x === 0 ? (['end', w.path.end.x] as const) : (['start', w.path.start.x] as const);
    c.run('wall.connect', { wallId: w.id, end, toWallId: at(x), at: 'ATPATH' });
  }
}

export const DORMER_SCENE: Sample = {
  key: 'vikyr',
  title: 'Vikýř – pultový vikýř s francouzskými okny, otvor ve střeše, výměny v krovu',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Půdní vestavba se zachovaným krovem (stojatá stolice) a pultový vikýř s čelem v líci fasády a dvěma ' +
    'francouzskými okny; na zadní straně menší vikýř v ploše střechy. Zkus: 1) Vyber stěnu nebo střechu ' +
    'vikýře – info box › Vikýř: šířka, výška čela, odstup od okapu, sklon, přesahy, čelo na střeše / v líci ' +
    'fasády; změna přepočítá všechny díly, okna zůstanou uprostřed. 2) Úchyty vikýře v půdorysu: střed čela ' +
    'posune vikýř, boční úchyty mění šířku. 3) Obsah → Řezy → Řez vikýřem: čelo, střecha vikýře, otvor ' +
    'v hlavní střeše a výměny. 4) Přidej &3d: bočnice jsou trojúhelníky na hlavní střeše. 5) Výkazy → ' +
    'Kusovník krovu: krokve vikýře a výměny. 6) Nástroj Vikýř (Střecha ▸ Vikýř) – klik do roviny střechy.',
  build(c) {
    const roofId = attic(c, [3300, 6700]);
    c.run('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000, status: 'existing' });
    c.run('dormer.create', {
      roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      frontBase: 0,
      eaveDistance: 0,
      width: 3400,
      frontHeight: 2600,
      slope: 15,
      window: { count: 2 },
    });
    joinCheeks(c);
    c.run('dormer.create', {
      roofId,
      point: vec(5000, SPAN - 1200),
      width: 2000,
      frontHeight: 1600,
      window: { template: 'okno-1k' },
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', {
      start: vec(4100, -2500),
      end: vec(4100, SPAN + 2500),
      styleId,
      name: 'Řez vikýřem',
    });
  },
};
