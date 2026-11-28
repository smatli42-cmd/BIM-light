import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { sectionGrips } from './grips.ts';
import { sectionPickAt, sectionPickBox } from './pick.ts';
import { edgeCall, edgeLevel } from './edge-level.ts';
import type { Section } from './types.ts';

const v = (x: number, y: number) => ({ x, y });

/** Dům 6000 × 4000, sedlová střecha 40° (ref. čára 1000 nad podlažím, hřeben podél x); řez napříč v x = 3000. */
function scene(f: Fixture, line = { start: v(3000, -2000), end: v(3000, 5000) }) {
  const typeId = Object.values(f.model.wallTypes).find((t) => t.name === 'Zdivo 300')!.id;
  const walls = f.run('wall.rectangle', { storeyId: f.storeyId, typeId, a: v(0, 0), b: v(6000, 4000) });
  f.run('wall.setHeight', {
    wallIds: walls,
    height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
  });
  const roofType = Object.values(f.model.roofTypes).find((t) => t.mark === 'R1')!.id;
  const [roof] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: roofType,
    rect: { a: v(-300, -300), b: v(6300, 4300) },
    shape: 'gable',
    slope: 40,
    refOffset: 1000,
  });
  const [id] = f.run('section.create', line);
  return { roof: roof as string, s: f.model.sections[id as string] as Section };
}

// u = y + 2000; v y = 1000 je referenční rovina 1000 + 1300 · tg 40° ≈ 2091, krokve 200 mm nad ní.
const ON_RAFTERS = v(3000, 2200);

describe('hlášení uživatele 2026-11-28 / výběr střechy v řezu (pravidla-interakce → Výběr)', () => {
  it('výběr v řezu: klik na proříznutou střechu ji vybere', () => {
    const f = fixture();
    const { roof, s } = scene(f);
    expect(sectionPickAt(f.model, s, ON_RAFTERS, 20)[0]).toBe(roof);
  });

  it('výběr v řezu: pohledová plocha střechy za rovinou řezu jde vybrat', () => {
    const f = fixture();
    // Řez před domem (y = −2000, pohled k +y): přední rovina střechy je celá za rovinou; u = x + 1000.
    const { roof, s } = scene(f, { start: v(-1000, -2000), end: v(8000, -2000) });
    expect(sectionPickAt(f.model, s, v(4000, 2400), 20)[0]).toBe(roof);
  });

  it('výběr v řezu: trám v rovině řezu má přednost před střechou, pod ním je střecha druhá (Tab)', () => {
    const f = fixture();
    const { roof, s } = scene(f);
    const [beam] = f.run('beam.create', {
      storeyId: f.storeyId,
      status: 'existing',
      role: 'purlin',
      start: { x: 0, y: 1000, z: 2200 },
      end: { x: 6000, y: 1000, z: 2200 },
    });
    expect(sectionPickAt(f.model, s, ON_RAFTERS, 20).slice(0, 2)).toEqual([beam, roof]);
  });

  it('výběr v řezu: rámeček zleva doprava kolem celé střechy ji vybere, zprava i protnutou', () => {
    const f = fixture();
    const { roof, s } = scene(f);
    expect(sectionPickBox(f.model, s, v(-2000, -500), v(9000, 9000), false)).toContain(roof);
    expect(sectionPickBox(f.model, s, v(2900, 2100), v(3100, 2300), false)).not.toContain(roof);
    expect(sectionPickBox(f.model, s, v(2900, 2100), v(3100, 2300), true)).toContain(roof);
  });

  it('úchopy v řezu: střecha má jeden úchop – výška referenční čáry (posune celou střechu)', () => {
    const f = fixture();
    const { roof, s } = scene(f);
    const grips = sectionGrips(f.model, s, [roof]);
    expect(grips.map((g) => [g.edge, g.label, g.value, Math.round(g.z)])).toEqual([
      ['bottom', 'Ref. čára', 1000, 1000],
    ]);
    expect(edgeCall(f.model, roof, 'bottom', 1500)).toEqual({
      command: 'roof.update',
      params: { roofIds: [roof], refOffset: 1500 },
    });
    f.run('element.setEdgeLevel', { elementId: roof, edge: 'bottom', z: 1500 });
    expect(edgeLevel(f.model, roof, 'bottom')).toBe(1500);
  });
});
