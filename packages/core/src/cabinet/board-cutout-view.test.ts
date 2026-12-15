// Připomínka uživatele k náhledu A1 (2026-12-15) 1: dílec s otvorem se v pohledu a řezu kreslí jen obrysem
// dílce a obrysem otvoru – švy konvexních kusů (triangulace tělesa) nejsou vidět. Skříň bez dvířek má jen
// pravoúhlé dílce a otvory, takže každá čára kresby je vodorovná nebo svislá.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele A1 2026-12-15 / 1';

function withHoles() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600 },
  });
  const c = () => f.model.cabinets[id as string] as Cabinet;
  const back = c().boards.find((b) => b.role === 'back')!;
  const left = c().boards.find((b) => b.orientation === 'side')!;
  const bottom = c().boards.find((b) => b.gen === 'bottom')!;
  for (const [b, x, y] of [
    [back, 300, 800],
    [left, 200, 900],
    [bottom, 400, 250],
  ] as const)
    f.run('cutout.add', { cabinetId: id, boardId: b.id, x, y, width: 150, depth: 90, radius: 0 });
  return { m: f.model, id: id as string };
}

/** Šikmé úseky čar skříně (vodorovné a svislé projdou). */
function slanted(ps: readonly Primitive[], id: string): Vec2[][] {
  const out: Vec2[][] = [];
  for (const p of ps) {
    if (p.kind !== 'line' || p.source.elementId !== id) continue;
    const pts = p.closed ? [...p.points, p.points[0]!] : p.points;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1]!, pts[i]!];
      if (Math.abs(a.x - b.x) > 0.5 && Math.abs(a.y - b.y) > 0.5) out.push([a, b]);
    }
  }
  return out;
}

describe(P, () => {
  for (const view of ['front', 'section', 'plan'] as const)
    it(`${P}: ${view} editoru – otvor v zádech, boku a dně bez šikmých švů`, () => {
      const { m, id } = withHoles();
      const d = drawCabinetEditorView(m, id, view, view === 'section' ? 9 : undefined);
      expect(slanted(d.primitives, id)).toEqual([]);
    });
});

describe(`${P} – druhé hlášení`, () => {
  it(`${P} (2. hlášení): ukázka atyp-a1 bez úprav – čelo, řez i půdorys editoru bez šikmé čáry od otvoru`, async () => {
    const { buildSample, findSample } = await import('../samples/index.ts');
    const { sequentialIds } = await import('../ids/index.ts');
    const m = buildSample(findSample('atyp-a1')!, sequentialIds());
    const id = Object.keys(m.cabinets ?? {})[0]!;
    for (const view of ['front', 'section', 'plan'] as const) {
      const d = drawCabinetEditorView(m, id, view, view === 'section' ? 9 : undefined);
      expect([view, slanted(d.primitives, id)]).toEqual([view, []]);
    }
    // Pohledy a řezy modelu (i čárkované zakryté dílce) – stejná kresba skříně.
    const { drawSection } = await import('../section/draw.ts');
    for (const sec of Object.values(m.sections))
      expect([sec.name, slanted(drawSection(m, sec.id).primitives, id)]).toEqual([sec.name, []]);
  });
});
