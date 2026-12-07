// Schodiště ukázkového domu (katalog-schodiste S2, 2026-12-01): dvouramenné U s podestou z 1.NP do 2.NP
// v chodbě u nosné zdi, šířka ramene 900; otvor ve stropě nad 1.NP vyřízne schodiště samo (dřív ruční
// otvor D3). Kóta od hrany otvoru k líci nosné zdi (D4) zůstává. Zábradlí na vnitřní straně (S3), skladba
// ŽB deska s dřevěným obkladem (K2).
// Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { SampleContext } from './types.ts';

export function houseStair(c: SampleContext, groundId: Id, upperId: Id) {
  const [stairId] = c.run('stair.createPreset', {
    storeyId: groundId,
    shape: 'U-landing',
    origin: vec(6830, 5600),
    direction: 180,
    turn: 'right',
    width: 900,
    // Stopa ze zón jako z nástroje (K1b, fronta R1207-3): úchopy hranic, značka po ramenech, zábradlí po okrajích.
    footprintFrom: 'zones',
    // Zábradlí po nakreslení na vnitřní straně (u zrcadla), výška podle ČSN 74 3305 (S3).
    railings: 'right',
  });
  // Skladba (K2): ŽB deska s dřevěným obkladem, dole uložená na nosnou desku pod podlahou 100.
  c.run('stair.setAssembly', {
    stairId,
    from: 'zb-deska-obklad',
    parts: [{ part: 'body', foot: { shape: 'horizontal', depth: 100, length: 0 } }],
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
