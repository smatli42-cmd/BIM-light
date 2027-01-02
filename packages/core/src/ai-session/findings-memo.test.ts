// Dávka kót přes AI (pád programu 2. 1. 2027, docs/STAV-vykon.md): kóta nálezy kontroly nemění, takže se po ní kolize
// nábytku ani schodiště nepočítají znovu a cena kroku neroste s počtem kót.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { DRAWN_PARTS } from '../memo/model-parts.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { findingRows } from './diff.ts';
import { AiSession } from './session.ts';

const P = 'STAV-vykon / dávka kót';
const fresh = (m: Model): Model => JSON.parse(JSON.stringify(m)) as Model;
const sample = (key: string) => {
  if (key === 'kusy') return kindsScene().model;
  const s = findSample(key);
  if (!s) throw new Error(`Ukázka ${key} chybí`);
  return buildSample(s, sequentialIds());
};

describe(`${P}: nálezy kontroly po zápisu`, () => {
  it.each(['kusy', 'dum', 'dum-podkrovi', 'calouneny-panel', 'calouneni'])(
    `${P}: nálezy nečtou kóty, popisky, pohledy ani výkresy (%s)`,
    (key) => {
      const { model, reads } = trackModel(sample(key));
      findingRows(model);
      const parts = new Set([...reads.keys()].map((k) => k.split('/')[0]));
      expect(parts.size).toBeGreaterThan(0);
      expect(DRAWN_PARTS.filter((p) => parts.has(p))).toEqual([]);
    },
    60_000,
  );

  it(`${P}: po kótě se nálezy ani výšky nábytku nepočítají znovu, po posunu skříně ano a sedí`, () => {
    const ai = new AiSession(sample('calouneny-panel'), { newId: sequentialIds(7) });
    const run = (name: string, args: unknown) => ai.call('command.run', { name, args });
    const s = Object.values(ai.model.sections).find((x) => x.kind === 'section')!;
    const edges = (run('levelDim.targets', { sectionId: s.id }).data as { ref: { kind: string } }[])
      .map((t) => t.ref)
      .filter((r) => r.kind === 'edge' || r.kind === 'board');
    const dim = (i: number) => {
      const [a, b] = [edges[i % edges.length], edges[(i + 1) % edges.length]];
      const r = run('sectionDim.create', { sectionId: s.id, a, b, offset: -500 - 100 * i });
      drawSection(ai.model, s.id);
      return r.ok;
    };
    expect(edges.length).toBeGreaterThan(8);
    expect(edges.map((_, i) => dim(i)).some(Boolean)).toBe(true);
    const before = workCounts();
    const more = edges.map((_, i) => dim(i + edges.length)).filter(Boolean);
    const work = workSince(before);
    expect(more.length).toBeGreaterThan(5);
    expect([work.findings, work.furnitureLevel, work.sectionBody]).toEqual([0, 0, 0]);

    const c = Object.values(ai.model.cabinets)[0]!;
    const mid = workCounts();
    const position = { x: c.position.x + 300, y: c.position.y };
    expect(run('cabinet.update', { cabinetId: c.id, position }).ok).toBe(true);
    drawSection(ai.model, s.id);
    expect(workSince(mid).findings).toBe(1);
    expect(findingRows(ai.model)).toEqual(findingRows(fresh(ai.model)));
    expect(drawSection(ai.model, s.id)).toEqual(drawSection(fresh(ai.model), s.id));
  });
});
