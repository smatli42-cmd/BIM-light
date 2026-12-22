// Kolečko popisky nábytku v okně řezu a pohledu (STAV-interier „Popiska nábytku v kolečku“ 3).
import { describe, expect, it } from 'vitest';
import { driveSection, sampleSession, sectionNamed } from '../../testing/section-driver.ts';

const P = 'STAV-interier Popiska nábytku v kolečku';

function view() {
  const s = sampleSession('popiska-nabytku');
  const d = driveSection(s, sectionNamed(s.model, 'Pohled na skříně').id);
  const tag = Object.values(s.model.drafts).find((x) => x.owner.kind === 'section')!;
  const at = () => {
    const shape = s.model.drafts[tag.id]!.shape;
    if (shape.kind !== 'label') throw new Error('není popiska');
    return shape.elbow;
  };
  return { s, d, id: tag.id, at };
}

describe(`${P}: tažení v pohledu`, () => {
  it(`${P} 3: kolečko chycené mimo střed se posune o tah, klik bez tahu jen vybere`, () => {
    const { s, d, id, at } = view();
    const before = at();
    const grab = { x: before.x + 100, y: before.y + 40 };
    d.click(grab.x, grab.y);
    expect(s.selection.drafts).toEqual([id]);
    expect(at()).toEqual(before);
    d.key('Escape');
    d.drag(grab, { x: grab.x, y: grab.y + 1700 }, { alt: true });
    expect(d.names()).toEqual(['draft.setVertex']);
    expect(at().x).toBeCloseTo(before.x, 0);
    expect(at().y).toBeCloseTo(before.y + 1700, 0);
  });

  it(`${P} 3: Esc během tažení kolečko vrátí, zamčená popiska se netáhne`, () => {
    const { s, d, id, at } = view();
    const before = at();
    d.move(before.x + 100, before.y);
    d.press();
    d.move(before.x + 100, before.y + 900);
    expect(d.overlay().draftModel).toBeTruthy();
    d.key('Escape');
    d.release();
    expect(at()).toEqual(before);
    s.run('draft.update', { draftIds: [id], locked: true });
    d.names();
    d.drag({ x: before.x + 100, y: before.y }, { x: before.x + 100, y: before.y + 900 });
    expect(d.names()).not.toContain('draft.setVertex');
  });
});
