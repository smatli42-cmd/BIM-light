// Kolečko popisky nábytku myší: tažení v okně řezu a pohledu, nástroj Popiska a okno výběru (STAV-interier „Popiska nábytku v kolečku“ 3).
import { describe, expect, it } from 'vitest';
import { furnitureTagLayout, isTagShape, liveDraft, pieceFootprint } from '@bim-light/core';
import { DraftEngine } from '../tools/draft/draft-engine.ts';
import type { EditHost } from '../tools/draft-edit/engine.ts';
import { SelectPhase } from '../tools/draft-edit/select-phase.ts';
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

describe(`${P}: nástroj Popiska a okno výběru`, () => {
  /** Skříň A01 v půdorysu, popiska nakreslená dvěma kliky dovnitř. */
  function draw(text: string | null, rows?: string[]) {
    const s = sampleSession('popiska-nabytku');
    if (rows) s.run('labelType.update', { target: 'furniture', rows });
    const c = Object.values(s.model.cabinets)[0]!;
    const { center } = pieceFootprint(s.model, c.id)!;
    const e = new DraftEngine(
      {
        s,
        owner: () => ({ storeyId: c.storeyId }),
        px: (n) => n,
        labelLink: () => ({ elementId: c.id }),
        snap: (raw) => ({ point: raw, label: null, guides: [] }),
      },
      'label',
    );
    const had = new Set(Object.keys(s.model.drafts));
    const second = { x: center.x + 200, y: center.y + 50 };
    e.down({ x: center.x - 200, y: center.y }, 0, false, false);
    e.down(second, 0, false, false);
    const edit = s.valueEdit!;
    edit.commit(text ?? edit.value);
    const made = Object.values(s.model.drafts).find((d) => !had.has(d.id))!.shape;
    if (made.kind !== 'label') throw new Error('není popiska');
    return { made, center, second };
  }

  it(`${P} 1: označení nechané beze změny = kolečko na středu kusu`, () => {
    const { made, center } = draw(null);
    expect(made.link).toBeDefined();
    expect(made.elbow.x).toBeCloseTo(center.x);
  });

  it('navrh-editor-popisek P1: víc řádků v typu – potvrzený text zůstane navázaný na kus', () => {
    const { made } = draw(null, ['{Označení}', '{Šířka} × {Hloubka}']);
    expect(made.link).toBeDefined();
  });

  it(`${P} (obyčejné popisky): přepsaný text = popiska tam, kam se kliklo (kontrola rozdílu)`, () => {
    const { made, second } = draw('dub masiv');
    expect(made.link).toBeUndefined();
    expect(made.elbow).toEqual(second);
  });

  it(`${P} 3: okno zprava doleva přes odkazovou čáru popisku vybere (kontrola rozdílu)`, () => {
    const s = sampleSession('popiska-nabytku');
    const withLine = Object.values(s.model.drafts).flatMap((d) => {
      const live = d.owner.kind === 'storey' ? liveDraft(s.model, d).shape : null;
      const line = live && isTagShape(live) ? furnitureTagLayout(live, 50).leader : null;
      return line ? [{ tag: d, points: line.points }] : [];
    });
    const { tag, points } = withLine[0]!;
    const [a, b] = points as [{ x: number; y: number }, { x: number; y: number }];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const host = { s, owned: () => [tag.id], selected: () => [], textScale: () => 50 };
    const phase = new SelectPhase(host as unknown as EditHost);
    phase.click({ x: mid.x + 20, y: mid.y - 20 }, null);
    phase.click({ x: mid.x - 20, y: mid.y + 20 }, null);
    expect(s.selection.drafts).toEqual([tag.id]);
  });
});
