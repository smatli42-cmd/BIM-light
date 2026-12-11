// Testovací scéna povrchových šraf (docs/navrh-povrchove-srafy.md, etapy P1–P5): dům 9 × 6 m s dřevěným
// fasádním obkladem (prkna 140 svisle) a jednou stěnou s cihelným obkladem; okna přeruší vzor.
import { vec } from '../geometry/index.ts';
import { elementFaces } from '../surface-pattern/faces.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

/** Kopie typu „Obvodová zateplená 465“ s materiálem `key` na vnější (poslední) vrstvě. */
function claddedType(c: SampleContext, name: string, key: string): string {
  const [materialId] = c.run('material.load', { keys: [key] });
  const [typeId] = c.run('wallType.duplicate', { typeId: c.type('Obvodová zateplená 465'), name });
  c.run('wallType.setLayerMaterial', { typeId: typeId ?? '', layerIndex: 2, materialId: materialId ?? '' });
  return typeId ?? '';
}

/** Terasa před severní stěnou se dveřmi: kopie typu „Podlaha dřevěná 120“ s horní vrstvou z terasových prken. */
function terrace(c: SampleContext) {
  const base = Object.values(c.model.slabTypes).find((t) => t.name === 'Podlaha dřevěná 120');
  if (!base) return;
  const [decking] = c.run('material.load', { keys: ['decking'] });
  const [typeId] = c.run('slabType.duplicate', { typeId: base.id, name: 'Terasa – prkna' });
  if (!typeId || !decking) return;
  c.run('slabType.updateLayer', { typeId, layerIndex: 1, materialId: decking });
  const [slabId] = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: vec(1000, 6465), b: vec(8000, 9000) },
    topOffset: 0,
  });
  // P5: prkna terasy kolmo k domu (natočení plochy navíc k natočení materiálu).
  if (slabId) c.run('surface.setPattern', { elementId: slabId, face: 'top', angle: 90 });
}

/** P5: vnější líc štítové stěny přetřený cihelným obkladem (skladba typu zůstane s dřevěným obkladem). */
function paintGable(c: SampleContext, wallId: string | undefined) {
  const el = wallId ? c.model.elements[wallId] : undefined;
  const brick = Object.values(c.model.materials).find((m) => m.name === 'Cihelný obklad');
  if (!el || !brick) return;
  // Venku je líc, jehož normála míří od středu domu.
  const out = elementFaces(c.model, el).find(
    (f) => f.n.x * (f.origin.x - 4500) + f.n.y * (f.origin.y - 3000) > 0,
  );
  if (out) c.run('surface.paint', { elementId: el.id, face: out.key, materialId: brick.id });
}

/** Půdorys s rovinou řezu nad hřebenem: střecha shora (řady tašek rovnoběžně s okapem). */
function roofPlanView(c: SampleContext) {
  const style = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt');
  if (!style) return;
  const [viewId] = c.run('view.create', { storeyId: c.storeyId, styleId: style.id, name: 'Střecha shora' });
  if (viewId) c.run('view.setCutPlane', { viewId, height: 9000 });
  // Řez přes terasu s pohledem na dům: prkna fasády a tašky za rovinou řezu (i náhled Nastavení zobrazení).
  c.run('section.create', {
    start: vec(-2500, 7500),
    end: vec(11500, 7500),
    direction: 'right',
    styleId: style.id,
  });
}

export const POVRCHOVE_SRAFY_SCENE: Sample = {
  key: 'povrchove-srafy',
  title: 'Povrchové šrafy – dřevěná fasáda a cihelný obklad',
  kind: 'scena',
  date: '2026-12-11',
  description:
    'Otevři s &flags=povrchove-srafy. Dům 9 × 6 m: vnější vrstva tří stěn je Obklad dřevěný fasádní (prkna ' +
    '140 svisle), jižní stěna Cihelný obklad 240 × 71, sedlová střecha s pálenou krytinou (tašky 300 × 330). ' +
    'Zkus: pohledy 1–4 (prkna, cihly a tašky ve skutečných mm, okna vzor přeruší, ve štítovém pohledu je ' +
    'rovina střechy z boku bez vzoru); půdorys 1.NP – terasa s prkny podél delší hrany; pohled „Střecha ' +
    'shora“ – tašky v půdorysu zhuštěné podle sklonu; v Editoru typů › Materiály u obkladu sekci ' +
    'Povrchová šrafa – změň natočení na 90° nebo šrafu na Fasádní desky a sleduj pohled; měřítko pohledu ' +
    '1 : 500 cihly skryje (hustší než 0,5 mm). P5: štítová stěna je zvenku přetřená cihelným obkladem a ' +
    'prkna terasy jsou natočená kolmo k domu – vyber stěnu nebo terasu › info box › Povrchy › Automaticky.',
  build(c) {
    claddedType(c, 'Obvodová s dřevěným obkladem', 'cladding-wood');
    const brick = claddedType(c, 'Obvodová s cihelným obkladem', 'brick-cladding');
    const walls = rect(c, 'Obvodová s dřevěným obkladem', 9000, 6000);
    // Stěny obdélníku po řadě; třetí (s cihelným obkladem) je vidět v pohledu 1 – Jižní.
    const [w1, w2, w3, w4] = walls;
    c.run('wall.setType', { wallIds: [w3], typeId: brick });
    c.run('opening.create', { wallId: w1, offset: 1500, width: 1500, height: 1500, sill: 900 });
    c.run('opening.create', { wallId: w1, offset: 5500, width: 1000, height: 2100, sill: 0 });
    c.run('opening.create', { wallId: w2, offset: 2500, width: 1200, height: 1500, sill: 900 });
    c.run('opening.create', { wallId: w3, offset: 4000, width: 900, height: 600, sill: 1500 });
    c.run('opening.create', { wallId: w4, offset: 2000, width: 1200, height: 1500, sill: 900 });
    c.run('room.create', { storeyId: c.storeyId, point: vec(4500, 3000), name: 'Obytný prostor' });
    // Sedlová střecha s pálenou krytinou (krytina má povrchovou šrafu Tašky) – řady tašek v pohledech 1 a 3.
    const roofType = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id;
    if (roofType)
      c.run('roof.create', {
        storeyId: c.storeyId,
        typeId: roofType,
        rect: { a: vec(-465, -465), b: vec(9465, 6465) },
        shape: 'gable',
        slope: 35,
        overhang: 400,
        refOffset: 3000,
      });
    terrace(c);
    paintGable(c, w2);
    roofPlanView(c);
  },
};
