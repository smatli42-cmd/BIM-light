// Šablony skříní (navrh-editor-skrine 2.6, E3): každá šablona jde použít, rozměry a obsah sedí, poloha
// zůstane, horní kuchyňská nad pracovní deskou, Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetBox } from './frame.ts';
import { CABINET_TEMPLATES, cabinetTemplatePreview } from './templates.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-editor-skrine 2.6 / E3 šablony';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(500, 300),
    width: 600,
    height: 700,
    depth: 300,
  });
  return { f, id: id as string, c: () => f.model.cabinets[id as string] as Cabinet };
}

describe('E3 – šablony', () => {
  for (const t of CABINET_TEMPLATES)
    it(`${P}: ${t.name} – rozměry šablony, poloha zůstane, náhled má přihrádky`, () => {
      const { f, id, c } = cab();
      f.run('cabinet.fromTemplate', { cabinetId: id, template: t.key });
      const k = cabinetBox(c());
      expect([k.dx, k.dz, c().position]).toEqual([t.width, t.height, { x: 500, y: 300 }]);
      // Skříň z dílců (police, deska na stěnu – E4b) má v náhledu dílce místo přihrádek.
      const pv = cabinetTemplatePreview(t);
      if (t.parts) expect(pv.bars).toHaveLength(t.parts.length);
      else expect(pv.spaces.length).toBeGreaterThan(0);
    });

  it(`${P}: šatní skříň má tyč a madla; horní kuchyňská 1450 mm nad podlahou; Zpět vrátí původní skříň`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'wardrobe' });
    expect(
      cabinetFittings(c(), f.model)
        .map((r) => r.kind)
        .sort(),
    ).toEqual(['bar', 'hinge', 'pin', 'rail']);
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'kitchen-upper' });
    expect(c().elevation).toBe(1450);
    // Kontrola E3: šablona bez výšky nad podlahou postaví horní skříňku zpět na podlahu.
    f.run('cabinet.fromTemplate', { cabinetId: id, template: 'chest' });
    expect(c().elevation).toBe(0);
    f.editor.undo();
    f.editor.undo();
    f.editor.undo();
    expect(cabinetBox(c()).dx).toBe(600);
    expect(c().elevation).toBe(0);
  });
});
