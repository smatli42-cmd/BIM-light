// Šablony skříní (navrh-editor-skrine 2.6, E3): každá šablona jde použít, rozměry a obsah sedí, poloha
// zůstane, horní kuchyňská nad pracovní deskou, Zpět.
import { describe, expect, it } from 'vitest';
import { undersideOf } from '../board-job/underside.ts';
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
      // Výška kontejneru je i s kolečky pod dnem.
      const top = c().elevation - (t.elevation ?? 0) + k.dz;
      expect([k.dx, top, c().position]).toEqual([t.width, t.height, { x: 500, y: 300 }]);
      // Skříň z dílců (police, deska na stěnu – E4b) má v náhledu dílce místo přihrádek.
      const pv = cabinetTemplatePreview(t);
      if (t.parts) expect(pv.bars).toHaveLength(t.parts.length);
      else expect(pv.spaces.length).toBeGreaterThan(0);
    });

  it('průchod nábytkem 2026-12-27 / kontejner 2: tři zásuvky na kolečkách, i s jinou výškou celkem; pod nožky jde přepnout', () => {
    const f = fixture();
    const [id] = f.run('cabinet.createFromTemplate', {
      ...{ template: 'pedestal', storeyId: f.storeyId, point: vec(0, 0), height: 640 },
    });
    const c = () => f.model.cabinets[id as string] as Cabinet;
    expect(c()).toMatchObject({
      name: 'Kontejner ke stolu',
      elevation: 75,
      corpus: { height: 565, plinth: 0 },
    });
    expect(c().boards.filter((b) => b.role === 'drawerFront')).toHaveLength(3);
    expect(undersideOf(c())).toMatchObject({ kind: 'caster', height: 75 });
    f.run('cabinet.setUnderside', { cabinetId: id, kind: 'foot' });
    expect(c().elevation + (c().corpus?.height ?? 0)).toBe(640);
    f.editor.undo();
    f.editor.undo();
    expect(c()).toBeUndefined();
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
