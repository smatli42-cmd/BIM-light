import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { drawSection } from './draw.ts';
import { sectionStoreyLevels } from './storey-levels.ts';
import { storeyValueText } from './storey-mark.ts';

const v = (x: number, y: number) => ({ x, y });

function scene() {
  const f = fixture();
  f.line(v(0, 0), v(6000, 0));
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id] = f.run('section.create', { start: v(3000, -2000), end: v(3000, 5000) });
  const sectionId = id as string;
  const styleId = f.model.sections[sectionId]?.styleId as string;
  return { f, sectionId, styleId };
}

describe('úrovně podlaží v pohledech (akceptační list 2026-12-19, vzor Revit Levels)', () => {
  it('úrovně 3: u ±0,000 se zadanou georeferencí „= 285,450 Bpv“, jinde jen výška', () => {
    expect(storeyValueText(0, null)).toBe('±0,000');
    expect(storeyValueText(0, 285.45)).toBe('±0,000 = 285,450 Bpv');
    expect(storeyValueText(3000, 285.45)).toBe('+3,000');
    const { f, sectionId } = scene();
    f.run('project.setGeoreference', { sjtskY: 0, sjtskX: 0, rotationDeg: 0, elevationBpv: 285.45 });
    const values = sectionStoreyLevels(f.model, sectionId).map((l) => l.marks[0]?.value);
    expect(values).toEqual(['±0,000 = 285,450 Bpv', '+3,000']);
  });

  it('úrovně 1: styl přepne značky vlevo / vpravo / obě (style.setStoreyLevelEnds)', () => {
    const { f, sectionId, styleId } = scene();
    const sides = () => sectionStoreyLevels(f.model, sectionId)[0]?.marks.map((m) => m.side);
    expect(sides()).toEqual(['left', 'right']);
    f.run('style.setStoreyLevelEnds', { styleId, ends: 'right' });
    expect(sides()).toEqual(['right']);
    f.run('style.setStoreyLevelEnds', { styleId, ends: 'left' });
    expect(sides()).toEqual(['left']);
    f.run('style.setStoreyLevelEnds', { styleId, ends: 'both' });
    expect(f.model.display.styles[styleId]?.storeyLevelEnds).toBeUndefined();
  });

  it('úrovně 4: změna výšky 1.NP hned posune čáru a značky 2.NP', () => {
    const { f, sectionId } = scene();
    f.run('storey.update', { storeyId: f.storeyId, height: 3500 });
    const l = sectionStoreyLevels(f.model, sectionId)[1];
    expect([l?.z, l?.marks[0]?.value]).toEqual([3500, '+3,500']);
  });

  it('úrovně 6: skrytá položka grafiky Úrovně podlaží v řezu skryje čáru i značky', () => {
    const { f, sectionId, styleId } = scene();
    f.run('display.setItems', { styleId, items: { 'section.levelLine': { visible: false } } });
    expect(sectionStoreyLevels(f.model, sectionId)).toEqual([]);
    const texts = drawSection(f.model, sectionId).primitives.flatMap((p) =>
      p.kind === 'text' ? [p.text] : [],
    );
    expect(texts).not.toContain('2.NP');
  });
});
