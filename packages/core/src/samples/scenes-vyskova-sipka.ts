// Testovací scéna k pokynu uživatele 2026-11-30 (výšková kóta šipkou, vzor z detailu skladby R1): detail
// ploché střechy v měřítku 1:20 – deska se skladbou R1 (omítka, ŽB, EPS, štěrk), výšková kóta šipkou na horním
// líci (+7,951 jako ve vzoru), na hranici EPS / ŽB s ramenem vlevo, pod spodním lícem praporek pro srovnání,
// popis skladby R1. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const material = (c: SampleContext, name: string) =>
  Object.values(c.model.materials).find((m) => m.name === name)?.id ?? '';

/** Typ „Plochá střecha R1“: kopie ŽB stropu 250 s tepelnou izolací a štěrkem navrch (510 mm). */
function flatRoofType(c: SampleContext): string {
  const [id] = c.run('slabType.duplicate', {
    typeId: c.slabType('ŽB strop 250'),
    name: 'Plochá střecha R1',
    ownComposition: true,
  });
  c.run('slabType.update', { typeId: id, mark: 'R1' });
  const add = (name: string, thickness: number, fn: string) =>
    c.run('slabType.addLayer', {
      typeId: id,
      layer: { materialId: material(c, name), thickness, function: fn },
    });
  add('Tepelná izolace EPS', 200, 'insulation');
  add('Štěrk', 50, 'finish');
  return id ?? '';
}

export const LEVEL_ARROW_SCENE: Sample = {
  key: 'vyskova-sipka',
  title: 'Výšková kóta šipkou s odkazovou čarou (detail skladby)',
  kind: 'scena',
  date: '2026-11-30',
  description:
    'Detail ploché střechy R1 v Řezu A (1:20). Zkus: 1) Obsah → Řezy → Řez A: na horním líci skladby kóta ' +
    '+7,951 – otevřená šipka hrotem na líc, svislá čára, rameno doprava, hodnota nad ramenem; na rozhraní ' +
    'EPS / ŽB šipka s ramenem vlevo; pod spodním lícem praporek. 2) Táhni rameno s hodnotou: hrot zůstane, ' +
    'mění se výška lomu a strana (myší přes hrot doleva). 3) Info box kóty: Tvar značky (praporek / šipka), ' +
    'Strana ramene, zámek. 4) Nástroj Výšková kóta: v info boxu Tvar v řezu = šipka, klik na hranici vrstev ' +
    've skladbě (čárkovaná čára ukáže, co se chytí). 5) Změň tloušťku EPS v editoru typů – kóty se přepočítají.',
  build(c) {
    const typeId = flatRoofType(c);
    const [slab] = c.run('slab.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: vec(0, 0), b: vec(3000, 2000) },
      topOffset: 7951,
    });
    const projekt = Object.values(c.model.display.styles).find((st) => st.name === 'Projekt')?.id;
    const [sec] = c.run('section.create', {
      start: vec(1500, -500),
      end: vec(1500, 2500),
      scale: 20,
      styleId: projekt,
    });
    if (!sec || !slab) return;
    const arrow = (ref: Record<string, unknown>, at: number, extra: Record<string, unknown> = {}) =>
      c.run('levelDim.create', { sectionId: sec, ref, at, marker: 'arrow', ...extra });
    arrow({ kind: 'layer', elementId: slab, boundary: 0 }, 1300);
    arrow({ kind: 'layer', elementId: slab, boundary: 2 }, 1600, { side: 'left', rise: 3 });
    c.run('levelDim.create', {
      sectionId: sec,
      ref: { kind: 'edge', elementId: slab, edge: 'bottom' },
      at: 2200,
      below: true,
    });
    c.run('compositionTag.create', {
      sectionId: sec,
      elementId: slab,
      at: vec(2400, 7700),
      points: [vec(2400, 8300), vec(3300, 8300)],
    });
  },
};
