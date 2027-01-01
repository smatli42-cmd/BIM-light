// Testovací scéna – dutý bedněný okap vikýře (docs/navrh-podkrovi-detaily.md 3): dva stejné pultové vikýře v líci
// fasády, vlevo okap podle typu střechy, vpravo dutý bedněný s čelem 300. Míry jako v návrhu: vikýř 3 400, čelo 2 700,
// sklon 6°, přesah 450. Řez každým vikýřem a pohled na fasádu. Jen příkazy z registru, vymyšlený dům.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const LENGTH = 14000;
const DEPTH = 10000;
const KNEE = 1000;

/** Nadezdívka, sedlová střecha 35° se žlabem a dva vikýře; `eave` = nastavení okapu levého a pravého. */
export function twoDormers(
  c: SampleContext,
  settings: readonly [Record<string, unknown>, Record<string, unknown>],
  knee = KNEE,
): { roofId: string; dormers: string[] } {
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: knee } };
  const walls = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(LENGTH, 0), vec(LENGTH, DEPTH), vec(0, DEPTH), vec(0, 0)],
    closed: true,
    height,
  });
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  c.run('roofType.setEdgeProfiles', { typeId, gutter: {} });
  const [roofId = ''] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(LENGTH, DEPTH) },
    shape: 'gable',
    slope: 35,
    refOffset: knee,
  });
  c.run('wall.attachRoof', { wallIds: walls, roofId });
  const dormers = settings.flatMap((s, i) =>
    c
      .run('dormer.create', {
        ...{ roofId, edge: 0, along: i ? 10500 : 3500, front: 'facade', eaveDistance: 0, width: 3400 },
        ...{ frontHeight: 2700, roofTo: 'slope', slope: 6, overhangFront: 450 },
        window: { count: 2, template: 'okno-2k', sill: 900 },
        ...s,
      })
      .slice(0, 1),
  );
  return { roofId, dormers };
}

export const DORMER_EAVE_SCENE: Sample = {
  key: 'okap-vikyre',
  title: 'Okap vikýře – vlevo jako typ střechy, vpravo dutý bedněný',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Dva stejné vikýře: vlevo krokve v přesahu, vpravo dutý bedněný okap s čelem 300. Zkus: 1) Obsah → Řezy → Řez ' +
    'dutým okapem: podhled má spodek +2,633. 2) Vyber čelo pravého vikýře → info box › Vikýř › Výška čela okapu: 350 → ' +
    'spodek +2,583; 200 program odmítne. 3) Okap: Jako typ střechy a zpět. 4) Přidej &3d: čelo jde i po bocích.',
  build(c) {
    twoDormers(c, [{}, { eave: 'hollow' }]);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const cut = (x: number, name: string) =>
      c.run('section.create', { start: vec(x, -2000), end: vec(x, 6000), styleId, name });
    cut(3500, 'Řez okapem podle střechy');
    cut(10500, 'Řez dutým okapem');
  },
};
