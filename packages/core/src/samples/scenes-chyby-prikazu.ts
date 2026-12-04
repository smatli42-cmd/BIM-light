// Testovací scény ke kolu 8 oprav z revize (2026-12-04): rozdělení stěny a navázané prvky (09-3, 39-1, 08-2)
// a zábradlí na hraně desky po úpravě obrysu (25-1). Vymyšlená data, jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import { electroView, onWall } from './electro-sample.ts';
import { rect } from './scene-helpers.ts';
import type { Sample } from './types.ts';

export const SPLIT_REFS_SCENE: Sample = {
  key: 'rozdeleni-steny',
  title: 'Rozdělení stěny a co na ní visí (opravy z revize, kolo 8)',
  kind: 'scena',
  date: '2026-12-04',
  description:
    'Místnost 8 × 4 m (styl Elektro): dolní stěna s oknem je okótovaná celá (řetěz a celková délka), vpravo ' +
    'příčná kóta, na stěně značka typu a zásuvka v x = 6000. Nad místností dvě propojené skupiny s jednou příčkou. Zkus: 1) Rozdělit (X) a klik ' +
    'na dolní stěnu v x = 4000 – kóty dál měří totéž a zůstaly na místě, značka a zásuvka patří pravé ' +
    'části (posuň ji, jdou s ní). Dřív kóta k čelu stěny ukázala jen levou část a příčná kóta uskočila. ' +
    '2) Najeď na horní příčku, Tabem vyber samotnou stěnu a rozděl ji (X) – i druhá skupina má dvě části; ' +
    'dřív se v ní stěna zkrátila. 3) Vyber pravou část dolní stěny a smaž ji – hláška řekne, že se stěnou ' +
    'zanikla zásuvka (Ctrl+Z ji vrátí). 4) Přidej značku typu na příčku v dolní skupině a prodluž příčku ' +
    'v horní skupině – hláška řekne, že přenos změny značku smazal.',
  build(c) {
    const [top, , bottom] = rect(c, 'Zdivo 300', 8000, 4000);
    if (!top || !bottom) return;
    // Styl Elektro ukáže zásuvku; kóty a značka vzniknou až po přepnutí, ať jsou v jeho skupině anotací.
    electroView(c);
    const wall = c.model.elements[bottom];
    const reversed = wall?.category === 'wall' && wall.path.start.x > wall.path.end.x;
    const offset = reversed ? 8000 - 1000 - 1500 : 1000;
    c.run('opening.create', { wallId: bottom, offset, width: 1500, height: 1500, sill: 900 });
    c.run('dimension.wholeWall', { wallId: bottom, viewId: c.viewId });
    const across = [
      { wallId: bottom, face: 'ref' },
      { wallId: top, face: 'ref' },
    ];
    const [cross] = c.run('dimension.create', { kind: 'linear', refs: across, viewId: c.viewId });
    if (cross) c.run('dimension.place', { dimensionIds: [cross], point: vec(7000, 2000) });
    c.run('wallTag.create', { wallIds: [bottom], viewId: c.viewId, position: reversed ? 0.3 : 0.7 });
    onWall(c, 'socket', vec(6000, 400));
    // Dvě propojené skupiny s jednou příčkou (rozdělení člena skupiny se má přenést celé).
    const partition = c.line(vec(0, 6000), vec(4000, 6000));
    const [groupId] = c.run('group.create', { memberIds: [partition], name: 'Příčka P1' });
    if (groupId) c.run('group.copy', { groupId, vector: { x: 0, y: 1500 }, linked: true });
  },
};

export const RAILING_EDGE_SCENE: Sample = {
  key: 'zabradli-hrana-desky',
  title: 'Zábradlí na hraně desky po úpravě obrysu (opravy z revize, kolo 8)',
  kind: 'scena',
  date: '2026-12-04',
  description:
    'Balkon 3 × 1,35 m pod stěnou domu se zábradlím po třech volných hranách (levá, vnější, pravá); hrana ' +
    'u domu je bez zábradlí. Zkus: 1) Vyber desku a tažením středu hrany u domu přidej do obrysu bod – ' +
    'zábradlí zůstane na svých hranách (dřív přeskočilo o hranu dál). 2) Přidej bod do vnější hrany ' +
    'a vytáhni ho ven – zábradlí vede ' +
    'i přes nový lom. 3) Vyber desku i zábradlí a Zrcadlit – kopie má zábradlí zase na třech volných hranách. ' +
    '4) 3D náhled ukáže zábradlí na okraji desky.',
  build(c) {
    c.line(vec(-1000, 0), vec(4000, 0), { typeId: c.type('Zdivo 300') });
    const outline = [vec(0, -1500), vec(3000, -1500), vec(3000, -150), vec(0, -150)];
    const [slabId] = c.run('slab.create', {
      storeyId: c.storeyId,
      typeId: c.slabType('Podlaha anhydrit 150'),
      outline,
    });
    const slab = slabId ? c.model.elements[slabId] : undefined;
    if (slab?.category !== 'slab') return;
    const at = (x: number, y: number) => slab.outline.findIndex((p) => p.x === x && p.y === y);
    // Proti směru hodin od levého rohu u domu přes vnější hranu k pravému rohu u domu: tři volné hrany.
    c.run('railing.create', {
      segments: [{ kind: 'slab-edge', slabId, from: at(0, -150), to: at(3000, -150) }],
    });
  },
};
