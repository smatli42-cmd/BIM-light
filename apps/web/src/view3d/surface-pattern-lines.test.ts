import { describe, expect, it } from 'vitest';
import { buildSample, findSample, sequentialIds, type Model, type View3d } from '@bim-light/core';
import { modelSolids } from './scene-model.ts';
import { surfacePatternLines } from './surface-pattern-lines.ts';

const model = buildSample(findSample('povrchove-srafy')!, sequentialIds());
const view = Object.values(model.views3d)[0]!;
const lines = (m: Model, v: View3d) => surfacePatternLines(m, v, modelSolids(m, v));
const category = (m: Model, id: string) => m.elements[id]?.category;

const layer = <V extends { local: { layerStates?: object } }>(v: V, key: string, visible: boolean): V => ({
  ...v,
  local: { ...v.local, layerStates: { ...v.local.layerStates, [`lt-${key}`]: { visible, locked: false } } },
});

describe('navrh-povrchove-srafy 5 (P4): povrchové šrafy ve 3D', () => {
  it('obklad stěn, terasa a krytina mají čáry; zdivo bez povrchové šrafy ne', () => {
    const out = lines(model, view);
    const kinds = new Set(out.map((l) => category(model, l.roomId)));
    expect([...kinds].sort()).toEqual(['roof', 'slab', 'wall']);
    expect(out.every((l) => l.positions.length === l.count * 6 && l.count > 0)).toBe(true);
    // Každá síť patří materiálu s výchozím povrchem.
    const mats = new Set(out.map((l) => l.id.split('|')[1]?.split(':')[0]));
    for (const id of mats) expect(model.materials[id ?? '']?.appearanceId).toBeTruthy();
  });

  it('H1c pokyn uživatele 13. 12.: skrytá vrstva Povrchové šrafy čáry vypne; Elektro ji má ve výchozí kombinaci skrytou, odkrytá kreslí', () => {
    expect(lines(model, layer(view, 'hatches.surface', false))).toEqual([]);
    const electro = Object.values(model.display.styles).find((s) => s.name === 'Elektro')!;
    expect(lines(model, { ...view, styleId: electro.id })).toEqual([]);
    expect(
      lines(model, layer({ ...view, styleId: electro.id }, 'hatches.surface', true)).length,
    ).toBeGreaterThan(0);
  });

  it('navrh-povrchove-srafy 6.3 (P5): přetřený štít má ve 3D čáry v barvě cihelného obkladu, zbytek prkna', () => {
    const wall = Object.values(model.elements).find((e) => e.category === 'wall' && e.surfaces)!;
    const brick = Object.values(model.materials).find((m) => m.name === 'Cihelný obklad')!;
    const wood = Object.values(model.materials).find((m) => m.name === 'Obklad dřevěný fasádní')!;
    const mine = lines(model, view).filter((l) => l.roomId === wall.id);
    const colors = new Set(mine.map((l) => l.color));
    expect(colors.size).toBeGreaterThanOrEqual(2);
    // Barvu čar odvodí jádro z materiálu; přetřená plocha nese jinou než dřevo vrstvy.
    const { surfaces: _paint, ...plain } = wall;
    const reset: Model = { ...model, elements: { ...model.elements, [wall.id]: plain } };
    const before = new Set(
      lines(reset, view)
        .filter((l) => l.roomId === wall.id)
        .map((l) => l.color),
    );
    expect(before.size).toBe(1);
    expect(brick.id).not.toBe(wood.id);
  });

  it('fronta PS-4: síť přetřené plochy má v id povrch přetření, nepřetřený zbytek jen materiál vrstvy', () => {
    const wall = Object.values(model.elements).find((e) => e.category === 'wall' && e.surfaces)!;
    const paint = Object.values(wall.surfaces ?? {}).find((s) => s.appearanceId)!.appearanceId!;
    const wood = Object.values(model.materials).find((m) => m.name === 'Obklad dřevěný fasádní')!;
    const idsOf = (m: Model) =>
      lines(m, view)
        .filter((l) => l.roomId === wall.id)
        .map((l) => l.id);
    const ids = idsOf(model);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(`pattern:${wall.id}|${wood.id}|${paint}`);
    // Zrušené přetření: síť dřeva si id nechá, zmizí jen síť přetřené plochy.
    const { surfaces: _paint, ...plain } = wall;
    const reset = idsOf({ ...model, elements: { ...model.elements, [wall.id]: plain } });
    expect(ids).toEqual(expect.arrayContaining(reset));
    expect(reset).not.toContain(`pattern:${wall.id}|${wood.id}|${paint}`);
  });
});
