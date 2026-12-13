// Pojistky povrchových šraf z kontroly rozdílu P1–P4 (navrh-povrchove-srafy 4.1, 5, 6.3).
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/check.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import type { View3d } from '../view-3d/types.ts';
import { showsSurfacePatterns3d } from './element-3d.ts';

const matId = (f: Fixture, name: string) =>
  Object.values(f.model.materials).find((m) => m.name === name)?.id as string;
const styleId = (f: Fixture, name: string) =>
  Object.values(f.model.display.styles).find((s) => s.name === name)?.id as string;

/** Výsledek příkazu bez vyhození (chyba = text). */
function tryRun(f: Fixture, name: string, params: unknown): string | null {
  try {
    f.run(name, params);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

describe('navrh-povrchove-srafy – pojistky z kontroly rozdílu P1–P4', () => {
  it('5 (P4) / H1c pokyn uživatele 13. 12.: tlačítko 3D = vrstva Povrchové šrafy – Elektro ji má ve výchozí kombinaci skrytou, tlačítko ji odkryje, Projekt vidět', () => {
    const f = fixture();
    const [id] = f.run('view3d.create', { name: 'Elektro 3D', styleId: styleId(f, 'Elektro') });
    const v = () => f.model.views3d[id!] as View3d;
    expect(showsSurfacePatterns3d(f.model, v())).toBe(false);
    f.run('view3d.setSurfacePatterns', { viewId: id, visible: true });
    expect(showsSurfacePatterns3d(f.model, v())).toBe(true);
    f.run('view3d.setSurfacePatterns', { viewId: id, visible: null });
    expect(showsSurfacePatterns3d(f.model, { ...v(), styleId: styleId(f, 'Projekt') })).toBe(true);
    f.run('view3d.setSurfacePatterns', { viewId: id, visible: false });
    expect(showsSurfacePatterns3d(f.model, { ...v(), styleId: styleId(f, 'Projekt') })).toBe(false);
  });

  it('4.2: odkaz materiálu i přetření na neexistující povrch hlásí kontrola celistvosti', () => {
    const f = fixture();
    const id = matId(f, 'Zdivo keramické');
    const m = f.model;
    const broken = {
      ...m,
      materials: { ...m.materials, [id]: { ...m.materials[id]!, appearanceId: 'povrch.neni' } },
    };
    expect(checkIntegrity(broken).some((i) => i.field === 'appearanceId')).toBe(true);
    const wallId = f.line({ x: 0, y: 0 }, { x: 3000, y: 0 });
    const wall = f.model.elements[wallId]!;
    const painted = {
      ...f.model,
      elements: {
        ...f.model.elements,
        [wallId]: { ...wall, surfaces: { ref: { appearanceId: 'povrch.neni' } } },
      },
    };
    expect(checkIntegrity(painted).some((i) => i.field === 'surfaces.ref.appearanceId')).toBe(true);
  });

  it('4.1: 2D kresba odmítne povrchovou (modelovou) šrafu, kreslicí přijme', () => {
    const f = fixture();
    const storeyId = Object.keys(f.model.storeys)[0];
    const boundary = {
      points: [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 1000, y: 1000 },
      ],
      bulges: [0, 0, 0],
      closed: true,
    };
    const shape = (hatchId: string) => ({
      kind: 'hatch',
      boundary,
      holes: [],
      hatchId,
      hatchPen: 1,
      fillColor: null,
      outline: true,
    });
    expect(tryRun(f, 'draft.create', { storeyId, shape: shape('hatch.prkna-140') })).toMatch(/povrchov/);
    expect(tryRun(f, 'draft.create', { storeyId, shape: shape('hatch.beton-prosty') })).toBeNull();
  });
});
