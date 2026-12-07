// Řezy a pohledy ukázkového domu (rozhodnutí 19), výškové kóty v řezu a v půdorysu, popisy skladby a kóty
// otvorů v řezu a pohledech. Rozděleno z house.ts (základ 33). Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { SampleContext } from './types.ts';
import { houseCompositionTags } from './house-tags.ts';
import { houseOpeningLevels } from './house-windows.ts';

/** Řezy a pohledy (rozhodnutí 19): Řez A přes okna, Řez B napříč, zalomený Řez C, 4 pohledy kolem domu. */
export function houseSections(c: SampleContext, W: number, H: number) {
  const [a] = c.run('section.create', {
    start: vec(2250, -2500),
    end: vec(2250, H + 2500),
    styleId: projectStyle(c),
  });
  // Výškové kóty v Řezu A (ČSN 01 3420): úroveň 2.NP uvnitř domu a spodní líc stropu pod ní (praporek dole).
  const upper = Object.values(c.model.storeys).find((st) => st.elevation > 0);
  const ceiling = Object.values(c.model.elements).find(
    (e) =>
      e.category === 'slab' &&
      e.storeyId === upper?.id &&
      c.model.slabTypes[e.typeId]?.slabFunction === 'structure',
  );
  if (a && upper)
    c.run('levelDim.create', { sectionId: a, ref: { kind: 'storey', storeyId: upper.id }, at: 6000 });
  if (a && ceiling)
    c.run('levelDim.create', {
      sectionId: a,
      ref: { kind: 'edge', elementId: ceiling.id, edge: 'bottom' },
      at: 6000,
      below: true,
    });
  // Horní líc stropu šipkou s odkazovou čarou (detail skladby, pokyn uživatele 2026-11-30).
  if (a && ceiling)
    c.run('levelDim.create', {
      sectionId: a,
      ref: { kind: 'layer', elementId: ceiling.id, boundary: 0 },
      at: 7200,
      marker: 'arrow',
    });
  if (a) houseCompositionTags(c, a);
  if (a) houseOpeningLevels(c, a);
  c.run('section.create', { start: vec(-2500, 3000), end: vec(W + 2500, 3000), styleId: projectStyle(c) });
  // Zalomený řez se stylem řezu (hloubka 6 m, vzdálená oblast od 3 m): přes obývák a koupelnu.
  const preset = Object.values(c.model.sectionPresets).find((p) => p.depth === 6000)?.id ?? null;
  const points = [vec(-2500, 6500), vec(5000, 6500), vec(5000, 8000), vec(W + 2500, 8000)];
  c.run('section.create', { points, direction: 'right', presetId: preset, styleId: projectStyle(c) });
  // Pohledy 1–4 (Jižní, Východní…) vznikly samy s první stěnou a jdou za obálkou domu.
  housePlanLevels(c, H);
  // Kóty terénu v Řezu A z kót u nároží (UT nad čarou, RT pod ní), 2026-12-07.
  if (a) c.run('levelDim.terrain', { sectionId: a });
}

/** Výškové kóty v půdorysu 1.NP: podlaha v rámečku, kóty terénu RT / UT u dvou nároží. */
function housePlanLevels(c: SampleContext, H: number) {
  const plan = { storeyId: c.storeyId, viewId: c.viewId };
  c.run('planLevelDim.create', { ...plan, point: vec(1500, 3000) });
  c.run('planLevelDim.create', {
    ...plan,
    point: vec(-465, -465),
    textAt: vec(-2000, -1200),
    marker: 'circle',
    rt: -200,
    ut: -150,
  });
  c.run('planLevelDim.create', {
    ...plan,
    point: vec(-465, H + 465),
    textAt: vec(-2000, H + 1200),
    marker: 'circle',
    rt: -300,
    ut: -150,
  });
  // Výškové kóty patří skupině stylu jako délkové (rozhodnutí uživatele 2026-11-28): Projekt má vlastní.
  const projekt = c.model.display.styles[projectStyle(c)]?.defaultAnnotationLayerId;
  c.run('planLevelDim.create', { ...plan, point: vec(1500, 3000), annotationLayerId: projekt });
}

const projectStyle = (c: SampleContext) =>
  Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id ?? '';
