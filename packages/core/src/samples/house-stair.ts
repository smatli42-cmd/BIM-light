// Schodiště ukázkového domu (katalog-schodiste S2, 2026-12-01): dvouramenné U s podestou z 1.NP do 2.NP
// v chodbě u nosné zdi, šířka ramene 900; otvor ve stropě nad 1.NP vyřízne schodiště samo (dřív ruční
// otvor D3). Kóta od hrany otvoru k líci nosné zdi (D4) zůstává. Zábradlí na vnitřní straně (S3), skladba
// ŽB deska s dřevěným obkladem (K2).
// Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { SampleContext } from './types.ts';

export function houseStair(c: SampleContext, groundId: Id, upperId: Id) {
  // Stopa po zónách mezi příčkou (x 3500) a nosnou zdí (líc x 6670, obklad stupňů přesahuje hrany o 20): podesta
  // 900 u příčky. Dřív předvolba s nástupem 160 mm ve zdi a podestou 98 mm v příčce (našla kontrola kolizí K3).
  const [stairId] = c.run('stair.create', {
    storeyId: groundId,
    footprint: [
      { kind: 'flight', left: [vec(6650, 5150), vec(4400, 5150)], right: [vec(6650, 6050), vec(4400, 6050)] },
      { kind: 'landing', outline: [vec(3500, 5150), vec(4400, 5150), vec(4400, 6950), vec(3500, 6950)] },
      { kind: 'flight', left: [vec(4400, 6950), vec(6650, 6950)], right: [vec(4400, 6050), vec(6650, 6050)] },
    ],
    // Zábradlí po nakreslení na vnitřní straně (u zrcadla), výška podle ČSN 74 3305 (S3).
    railings: 'right',
  });
  // Skladba (K2): ŽB deska s dřevěným obkladem, dole uložená na nosnou desku; nosná úroveň podle skladby
  // podlahy v modelu (K3b – anhydrit 150 na ŽB desce).
  c.run('stair.setAssembly', {
    stairId,
    from: 'zb-deska-obklad',
    parts: [{ part: 'body', foot: { shape: 'horizontal', depth: 150, auto: true, length: 0 } }],
  });
  // Hrana otvoru nejblíž nosné zdi (svislá hrana s největším x) – kóta k líci zdi.
  const hole = Object.values(c.model.slabOpenings).find(
    (o) => o.storeyId === upperId && o.generator?.generatorId === stairId,
  );
  const bearing = Object.values(c.model.elements).find(
    (e) => e.category === 'wall' && e.storeyId === upperId && e.typeId === c.type('Nosná zeď 330'),
  );
  if (!hole || !bearing) return;
  const o = hole.outline;
  const edges = o.map((p, i) => ({ i, p, q: o[(i + 1) % o.length] ?? p }));
  const vertical = edges.filter((e) => Math.abs(e.p.x - e.q.x) < 1).sort((a, b) => b.p.x - a.p.x)[0];
  if (!vertical) return;
  c.run('dimension.create', {
    kind: 'linear',
    refs: [
      { outline: 'slabOpening', ownerId: hole.id, edge: vertical.i },
      { wallId: bearing.id, face: 'ref' },
    ],
    viewId: c.viewId,
    offset: 0,
  });
}

/**
 * Výkres schodiště (K5): kóty schodiště v půdorysu 1.NP (délka ramen, podesta, šířky, zrcadlo, výška podesty)
 * a řez schodištěm nástupním ramenem s výškovými kótami a světlou výškou. Až po řezech domu (písmena A, B).
 */
export function houseStairDrawing(c: SampleContext) {
  const stair = Object.values(c.model.stairs)[0];
  if (!stair) return;
  c.run('stair.dimension', { stairId: stair.id, viewId: c.viewId, distance: 900 });
  c.run('stair.section', { stairId: stair.id });
  // K5b: detaily nástupu a výstupu 1 : 20 a výpisy schodišť a dílů (obecné výkazy).
  c.run('stair.details', { stairId: stair.id });
  c.run('schedule.create', { source: 'stairs', name: 'Výpis schodišť' });
  c.run('schedule.create', { source: 'stair-parts', name: 'Výpis dílů schodiště' });
}
