// Testovací scéna – kóty v řezu, které chyběly při kótování podkroví (přání z praxe 2. 1. 2027): konec střechy, střecha za
// řezem, kaslík na trám, délka po spádu a hřeben. Podkroví z ukázky kaslíku, míry jsou vymyšlené, jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { levelTargets, type LevelTarget } from '../level-dim/index.ts';
import { dimPoints, type DimPoint } from '../section-dim/line-ends.ts';
import { roofLines } from '../section-dim/roof-lines.ts';
import { sideTargets } from '../section-dim/value.ts';
import { attic, beam } from './scenes-kaslik.ts';
import type { Sample, SampleContext } from './types.ts';

interface Parts {
  readonly roof: Id;
  readonly dormer: Id;
  readonly box: Id;
  readonly rafter: Id;
}

/** Podkroví s kaslíkem u okapu, pultovým vikýřem na druhé straně a krokví přístřešku před štítem. */
function house(c: SampleContext): Parts {
  attic(c);
  const roofs = () => Object.values(c.model.elements).filter((e) => e.category === 'roof');
  const roof = roofs()[0]?.id ?? '';
  const low = beam(c, [150, 200], 2849, 1150, [-150, 10150]);
  const [box = ''] = c.run('beamBox.create', { beamIds: [low] });
  c.run('dormer.create', {
    ...{ roofId: roof, edge: 2, along: 2500, front: 'facade', eaveDistance: 0, roofTo: 'slope', slope: 8 },
    ...{ width: 2400, frontHeight: 2900, overhangFront: 300, overhangSide: 150 },
  });
  const dormer = roofs().find((e) => e.id !== roof)?.id ?? '';
  const trunk = c.model.elements[low];
  const [rafter = ''] = c.run('beam.create', {
    ...{ storeyId: c.storeyId, role: 'beam' },
    ...(trunk?.category === 'beam' && { typeId: trunk.typeId }),
    ...{ start: { x: 11000, y: 1500, z: 2100 }, end: { x: 11000, y: 5500, z: 3600 } },
  });
  return { roof, dormer, box, rafter };
}

/** Kóty jednoho řezu nebo pohledu: cíle se berou z týchž dotazů jako v AI. */
function annotate(c: SampleContext, sectionId: Id) {
  const section = c.model.sections[sectionId];
  const level = (id: Id, pick: (t: LevelTarget) => boolean, at?: number) => {
    const t = levelTargets(c.model, sectionId).find(
      (x) => 'elementId' in x.ref && x.ref.elementId === id && pick(x),
    );
    if (t) c.run('levelDim.create', { sectionId, ref: t.ref, at: at ?? Math.round((t.u0 + t.u1) / 2) });
  };
  const length = (pair: readonly (DimPoint | undefined)[], offset: number) => {
    const [a, b] = pair;
    if (a && b) c.run('sectionDim.create', { sectionId, a: a.ref, b: b.ref, offset });
  };
  const points = (id: Id) =>
    section ? dimPoints(c.model, section).filter((p) => p.ref.elementId === id) : [];
  const sides = (id: Id) =>
    section ? sideTargets(c.model, section).filter((t) => t.ref.elementId === id) : [];
  const lines = (id: Id) => (section ? roofLines(c.model, section).filter((l) => l.elementId === id) : []);
  return { level, length, points, sides, lines };
}

const isEdge = (edge: 'top' | 'bottom') => (t: LevelTarget) => t.ref.kind === 'edge' && t.ref.edge === edge;

/** Řez: konec krytiny u okapu, napojení vikýře, dno a šířka kaslíku, délka střechy po spádu. */
function cut(c: SampleContext, p: Parts, sectionId: Id): void {
  const a = annotate(c, sectionId);
  const face = (t: LevelTarget) => t.ref.kind === 'layer' && t.ref.boundary === 0;
  const [eave] = a.lines(p.roof).filter((l) => l.boundary === 0 && l.a.y < l.b.y);
  if (eave) a.level(p.roof, face, Math.ceil(eave.a.x));
  const top = a.lines(p.dormer).filter((l) => l.boundary === 0)[0];
  if (top) a.level(p.dormer, face, Math.ceil(top.a.x));
  a.level(p.box, isEdge('bottom'));
  const [left, right] = a.sides(p.box);
  if (left && right) c.run('sectionDim.create', { sectionId, a: left.ref, b: right.ref, offset: 2400 });
  const slope = a.points(p.roof).filter((x) => x.line?.boundary === 0 && (x.dir?.y ?? 0) > 0);
  a.length(
    [slope.find((x) => x.name.startsWith('spodní')), slope.find((x) => x.name.startsWith('horní'))],
    800,
  );
}

export const SECTION_ATTIC_DIMS_SCENE: Sample = {
  key: 'koty-v-rezu',
  title: 'Kóty v řezu – konec střechy, střecha za řezem, kaslík na trám, délka po spádu a hřeben',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Podkroví se střechou 22°, kaslíkem u okapu a pultovým vikýřem. Obsah → Projekt → Řezy → Řez podkroví: výška ' +
    'krytiny na kraji okapu a v napojení vikýře, dno a šířka kaslíku, délka střechy po spádu. Pohled na štít: výška ' +
    'hřebene a délka krokve přístřešku. Pohled na okap: délka hřebene. Zkus (s přepínačem koty-v-rezu): 1) nástroj Kóta ' +
    '(D), klikni na spodní a horní konec střechy a pak nad ni – délka po spádu, Tab ji přepne na svislou a vodorovnou; ' +
    '2) Výšková kóta na dno kaslíku a na hřeben v pohledu; 3) změň sklon střechy – kóty se přepočítají; 4) smaž kaslík – ' +
    'jeho kóty zmizí a Ctrl+Z je vrátí.',
  build(c) {
    const p = house(c);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const view = (name: string, start: readonly [number, number], end: readonly [number, number]) =>
      c.run('section.create', { start: vec(...start), end: vec(...end), styleId, name, depth: 20000 })[0] ??
      '';
    const section = view('Řez podkroví', [7500, -1500], [7500, 9500]);
    c.run('section.update', { sectionId: section, scale: 25 });
    cut(c, p, section);
    const gable = view('Pohled na štít', [12000, -1500], [12000, 9500]);
    const g = annotate(c, gable);
    g.level(p.roof, isEdge('top'));
    const rafter = g.points(p.rafter);
    g.length([rafter[2], rafter[3]], 300);
    const eaves = view('Pohled na okap', [-1500, -2500], [11500, -2500]);
    const e = annotate(c, eaves);
    e.level(p.roof, isEdge('top'));
    e.length(
      e.points(p.roof).filter((x) => x.name === 'konec hřebene'),
      5200,
    );
  },
};
