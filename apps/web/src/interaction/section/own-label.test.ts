// Popisky oken a dveří v okně řezu a pohledu myší (docs/navrh-editor-popisek.md, etapa P5; scéna popisky-rezy).
import { describe, expect, it } from 'vitest';
import { sectionLabelsOf } from '@bim-light/core';
import { drawStats } from '../../render/drawings.ts';
import { driveSection, sampleSession, sectionNamed } from '../../testing/section-driver.ts';

const P = 'navrh-editor-popisek P5/3';

function facade() {
  const s = sampleSession('popisky-rezy');
  const d = driveSection(s, sectionNamed(s.model, 'Jižní').id);
  const { id } = sectionNamed(s.model, 'Jižní');
  const label = () => sectionLabelsOf(s.model, id).find((l) => l.lines[0]?.text === 'O01')!;
  return { s, d, label };
}

describe(`${P}: popiska okna myší`, () => {
  it(`${P}: tah ukáže popisku v nové poloze a řez při něm znovu nepočítá`, () => {
    const { s, d, label } = facade();
    const from = label().at;
    d.move(from.x, from.y);
    d.press();
    d.paint();
    const before = { ...drawStats(s) };
    for (let i = 1; i <= 10; i++) {
      d.move(from.x, from.y + i * 150, { alt: true });
      d.paint();
    }
    expect(d.overlay().prims?.some((p) => p.kind === 'text' && p.text === 'O01')).toBe(true);
    expect(drawStats(s).section - before.section).toBe(0);
    expect(d.names()).toEqual([]);
    d.release();
    expect(d.names()).toEqual(['label.move']);
    expect(label().at.y).toBeCloseTo(from.y + 1500, 0);
    expect(label().at.x).toBeCloseTo(from.x, 0);
  });

  it(`${P}: Esc během tahu nechá popisku být, klik bez tahu vybere okno`, () => {
    const { s, d, label } = facade();
    const { at, elementId } = label();
    d.move(at.x, at.y);
    d.press();
    d.move(at.x, at.y + 900);
    d.key('Escape');
    d.release();
    expect(d.names()).toEqual([]);
    d.click(at.x, at.y);
    expect(s.selection.openings).toEqual([elementId]);
    expect(label().at).toEqual(at);
  });
});
