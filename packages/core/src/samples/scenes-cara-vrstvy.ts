// Testovací scéna – čára vrstvy zvolená ve skladbě (přání uživatele 2027-01-01): řez v sadě Studie je šedý a je v něm
// jen čára pojistné fólie. Sedlová střecha a vikýř s rovným zatepleným stropem, kde čára jde od hrotu vzduchové mezery
// k čelní stěně; ve stěně vikýře má čáru parozábrana. Jen příkazy z registru, vymyšlený dům.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { twoDormers } from './scenes-okap-vikyre.ts';
import type { Sample, SampleContext } from './types.ts';

/** Pořadí první vrstvy s materiálem ve skladbě. */
function layerOf(c: SampleContext, compositionId: Id | undefined, material: string): number {
  const layers = c.model.compositions[compositionId ?? '']?.layers ?? [];
  return layers.findIndex((l) => c.model.materials[l.materialId]?.name === material);
}

/** Typ vikýře se střechou bez izolace: nad rovným stropem jen fólie, latě a krytina (kopie R1 drží čáru fólie). */
function coldDormer(c: SampleContext, from: Id): Id {
  const [typeId = ''] = c.run('roofType.duplicate', {
    typeId: from,
    name: 'Střecha vikýře nad stropem',
    mark: 'R4',
    ownComposition: true,
  });
  c.run('roofType.updateLayer', { typeId, layerIndex: 4, function: 'core' });
  for (let i = 0; i < 3; i++) c.run('roofType.removeLayer', { typeId, layerIndex: 0 });
  return c.run('dormerType.create', { name: 'Pultový se stropem', roofTypeId: typeId })[0] ?? '';
}

/** Rovný zateplený strop pravého vikýře, nahoře seříznutý podle jeho střechy. */
function flatCeiling(c: SampleContext, mainRoofId: Id) {
  const roofs = Object.values(c.model.elements).flatMap((e) => (e.category === 'roof' ? [e] : []));
  const own = roofs.filter((r) => r.id !== mainRoofId).at(-1);
  const typeId = Object.values(c.model.slabTypes).find((t) => t.slabFunction === 'ceiling')?.id ?? '';
  const [slabId = ''] = c.run('slab.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: vec(9060, 258), b: vec(11940, 2111) },
    topOffset: 2874,
  });
  c.run('slab.joinRoof', { slabId, roofId: own?.id });
}

export const LAYER_LINE_SCENE: Sample = {
  key: 'cara-vrstvy',
  title: 'Čára vrstvy ve Studii: v šedém řezu je vidět jen fólie',
  kind: 'scena',
  date: '2027-01-02',
  description:
    'Řezy v sadě Studie: skladby jsou šedé a čárou je v nich jen pojistná fólie, ve stěně vikýře parozábrana. ' +
    '1) Otevři Řez vikýřem: čára jde od hrotu vzduchové mezery nad stropem k čelní stěně. 2) Řez střechou: čára ' +
    'jde od okapu přes hřeben k druhému okapu. 3) Editor typů ▸ Střechy ▸ R1, klikni na číslo Pojistné ' +
    'hydroizolace a u Čáry v řezu dej ne – v řezu zmizí. 4) U krokví (vrstva s izolací) zkus dole a nahoře. ' +
    '5) Přepni sadu na Projekt: vidět jsou všechny vrstvy a čára se nezdvojí.',
  build(c) {
    const roofType = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1');
    const layerIndex = layerOf(c, roofType?.compositionId, 'Pojistná hydroizolace');
    c.run('roofType.updateLayer', { typeId: roofType?.id, layerIndex, line: 'inner' });
    const { roofId } = twoDormers(
      c,
      [{}, { eave: 'hollow', typeId: coldDormer(c, roofType?.id ?? '') }],
      1200,
    );
    flatCeiling(c, roofId);
    const wallType = Object.values(c.model.wallTypes).find((t) => t.name.startsWith('Rámová stěna vikýře'));
    const sheet = layerOf(c, wallType?.bands[0]?.compositionId, 'Parozábrana');
    c.run('wallType.updateLayer', { typeId: wallType?.id, layerIndex: sheet, line: 'inner' });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Studie')?.id;
    c.run('view.setStyle', { viewId: c.viewId, styleId });
    const cut = (x: number, name: string) =>
      c.run('section.create', { start: vec(x, -2000), end: vec(x, 12000), styleId, name });
    cut(10500, 'Řez vikýřem');
    cut(7000, 'Řez střechou');
  },
};
