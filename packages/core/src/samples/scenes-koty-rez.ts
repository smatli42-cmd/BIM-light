// Testovací scéna – kóty v řezu na hranice vrstev a na šikmou střechu (přání z fronty 1. 1. 2027). Vymyšlené podkroví
// 10 × 8 m, jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { layerDimTargets } from '../section-dim/layer-targets.ts';
import type { SectionLayerRef } from '../section-dim/types.ts';
import { layerLines } from '../section-dim/layer-lines.ts';
import { lineZ } from '../section-dim/points.ts';
import type { Sample, SampleContext } from './types.ts';

type Ref = Readonly<Record<string, unknown>> | SectionLayerRef;

/** Zateplené stěny, podlaha ve vrstvách a sedlová střecha 40°. */
function house(c: SampleContext): { slab: Id; roof: Id } {
  const typeId = c.type('Obvodová zateplená 465');
  const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } };
  c.run('wall.chain', {
    ...{ storeyId: c.storeyId, typeId, closed: true, height },
    points: [vec(0, 0), vec(0, 8000), vec(10000, 8000), vec(10000, 0)],
  });
  const floor = Object.values(c.model.slabTypes).find(
    (t) => (c.model.compositions[t.compositionId]?.layers.length ?? 0) > 2,
  );
  const [slab = ''] = c.run('slab.create', {
    ...{ storeyId: c.storeyId, typeId: floor?.id, topOffset: 0 },
    rect: { a: vec(0, 0), b: vec(10000, 8000) },
  });
  const roofType = Object.values(c.model.roofTypes).find((t) => t.name === 'Šikmá střecha, pálená krytina');
  const [roof = ''] = c.run('roof.create', {
    ...{ storeyId: c.storeyId, typeId: roofType?.id, shape: 'gable', slope: 40, refOffset: 800 },
    // Vnější líc stěn (tloušťka 465 jde ven od vnitřního líce).
    rect: { a: vec(-465, -465), b: vec(10465, 8465) },
  });
  return { slab, roof };
}

export const SECTION_LAYER_DIMS_SCENE: Sample = {
  key: 'koty-rez',
  title: 'Kóty v řezu – hranice vrstev stěny a podlahy, šikmá střecha kolmo, svisle i vodorovně',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Podkroví 10 × 8 m se střechou 40°. Otevři Obsah → Projekt → Řezy → Řez A: vlevo střecha okótovaná po vrstvách ' +
    'kolmo na šikminu, pod ní tatáž tloušťka svisle a výška od podlahy ke spodnímu líci, dole vrstvy podlahy. Zkus: ' +
    '1) nástroj Kóta (D), klikni na horní a na spodní líc střechy vpravo a pak do volna – kóta je kolmá; 2) totéž a před ' +
    'usazením stiskni Tab – svisle, vodorovně (jde i v panelu vpravo); 3) přibliž si stěnu, až jsou vrstvy od ' +
    'sebe, a klikni na čáru mezi vrstvami; 4) vyber střechu a změň sklon na 30° – tloušťka zůstane, výšky se přepočítají.',
  build(c) {
    const { slab, roof } = house(c);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const [sectionId = ''] = c.run('section.create', {
      ...{ start: vec(5000, -2500), end: vec(5000, 10500), styleId, scale: 25 },
    });
    const section = c.model.sections[sectionId];
    if (!section) return;
    // Hranice levé roviny střechy shora (0 = krytina) v místě u.
    const planes = layerLines(c.model, section).filter((l) => l.elementId === roof && l.a.y < l.b.y);
    // Jen hranice od sebe aspoň 5 mm (fólie vynechané, jejich čísla by se v řadě nevešla).
    const faces = [...planes]
      .sort((a, b) => a.boundary - b.boundary)
      .filter((l, i, all) => i === 0 || Math.abs((all[i - 1]?.rise ?? 0) - (l.rise ?? 0)) > 5)
      .map((l) => l.boundary);
    const on = (boundary: number, u: number): Ref => {
      const line = planes.find((l) => l.boundary === boundary);
      return { kind: 'layer', elementId: roof, boundary, spot: { x: u, y: line ? lineZ(line, u) : 0 } };
    };
    const row = ([a, b, ...chain]: readonly Ref[], offset: number, orientation: string) =>
      c.run('sectionDim.create', {
        ...{ sectionId, a, b, orientation, offset },
        ...(chain.length && { chain }),
      });
    const last = Math.max(...planes.map((l) => l.boundary));
    row([on(0, 5200), on(last, 5200)], 5200, 'aligned');
    row(
      faces.map((k) => on(k, 3900)),
      3900,
      'aligned',
    );
    row([{ kind: 'storey', storeyId: c.storeyId }, on(last, 4600), on(0, 4600)], 4600, 'vertical');
    const edge = (side: string): Ref => ({ kind: 'edge', elementId: slab, edge: side });
    const inner = layerDimTargets(c.model, section).filter((t) => t.ref.elementId === slab);
    row([edge('top'), ...inner.map((t) => t.ref), edge('bottom')], 7000, 'vertical');
  },
};
