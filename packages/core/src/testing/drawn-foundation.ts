// Založený dům výkresu základů (samples/scenes-zaklady-vykres.ts) pro testy etapy Z4.
import type { Primitive } from '../drawing/primitives.ts';
import { drawnHouse } from '../samples/scenes-zaklady-vykres.ts';
import { pergola } from '../samples/scenes-zaklady.ts';
import type { SampleContext } from '../samples/types.ts';
import { drawView } from '../view/draw-view.ts';
import { fixture } from './fixture.ts';

export function drawnFoundation() {
  const f = fixture();
  const c = {
    run: (name: string, params: Record<string, unknown>) => [...f.run(name, params)],
    get model() {
      return f.model;
    },
    storeyId: f.storeyId,
    viewId: f.viewId,
    type: f.type,
  } as unknown as SampleContext;
  const house = drawnHouse(c);
  const plan = () => {
    const v = Object.values(f.model.views).find((x) => x.kind === 'foundation');
    if (!v) throw new Error('Půdorys základů nevznikl');
    return v;
  };
  return Object.assign(f, house, {
    pergola: () => pergola(c),
    annotate: (parts?: string[]) =>
      f.run('foundation.annotate', { storeyId: f.storeyId, ...(parts && { parts }) }),
    draw: (): readonly Primitive[] => drawView(f.model, plan().id).primitives,
    plan,
    query(name: string, params: Record<string, unknown> = {}): unknown {
      const r = f.editor.query(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.data;
    },
  });
}

export const roleOf = (p: Primitive): string | undefined =>
  (p as { source?: { role?: string } }).source?.role;
