// Číslo kóty v řezu a pohledu myší a přichycení kóty na body obrysu a lamely (připomínka uživatele 2026-12-26, bod 11;
// scéna vykres-kusu: šikmý pult s lamelami, výkres je rovně podle pultu).
import { describe, expect, it } from 'vitest';
import { sectionDimView, type Section } from '@bim-light/core';
import { driveSection, sampleSession } from '../../testing/section-driver.ts';
import type { PointerInfo } from '../types.ts';
import { sectionDimMenu } from './dim-menu.ts';
import { SectionDimTextMode } from './select/dim-text.ts';
import type { SectionSpace } from './space.ts';

const P = 'připomínka 2026-12-26, bod 11';

function front() {
  const s = sampleSession('vykres-kusu');
  const pult = Object.values(s.model.cabinets).find((c) => c.mark === 'V1');
  const sec = Object.values(s.model.sections).find(
    (x) => x.piece?.side === 'front' && !x.name.includes('Nástavec'),
  ) as Section;
  const boardId = pult?.boards.find((b) => b.outline)?.id;
  const side = (edge: string) => ({ kind: 'side', elementId: pult?.id, side: edge, boardId });
  const r = s.run('sectionDim.create', {
    sectionId: sec.id,
    a: side('left'),
    b: side('right'),
    offset: -500,
  });
  const id = (r.ok ? r.created[0] : '') as string;
  const dim = () => {
    const d = s.model.sectionDims[id];
    if (!d) throw new Error('kóta chybí');
    return d;
  };
  const number = () => sectionDimView(s.model, sec, dim())?.at ?? { x: 0, y: 0 };
  return { s, sec, id, dim, number, d: driveSection(s, sec.id) };
}

describe(`${P}: číslo kóty v pohledu`, () => {
  it(`${P}: tažení čísla vybrané kóty ho posune po čáře, čára kóty stojí`, () => {
    const { s, id, dim, number, d } = front();
    const at = number();
    d.click(at.x, at.y);
    expect(s.selection.levelDims).toEqual([id]);
    s.valueEdit = null;
    d.move(at.x, at.y);
    d.press();
    d.move(at.x + 700, at.y + 40);
    expect(d.overlay().prims?.some((p) => p.kind === 'text')).toBe(true);
    d.release();
    expect(d.names()).toEqual(['sectionDim.update']);
    expect(dim().textShift).toBe(700);
    expect(dim().offset).toBe(-500);
    expect(number().x).toBeCloseTo(at.x + 700, 3);
  });

  it('fronta K5-5: skrytou kótu řezu nejde kliknutím vybrat', () => {
    const { s, sec, id, number, d } = front();
    const at = number();
    s.run('view.hideElements', { viewId: sec.id, elementIds: [id] });
    d.click(at.x, at.y);
    expect(s.selection.levelDims).toEqual([]);
  });

  it(`${P}: rychlý tah, u kterého puštění přijde bez pohybu, číslo také posune`, () => {
    const { s, sec, dim, number, d } = front();
    const at = number();
    d.click(at.x, at.y);
    const p = (x: number) => ({ screen: { x: x / 5, y: 0 }, world: { x, y: at.y } }) as PointerInfo;
    let clicked = false;
    const mode = new SectionDimTextMode(
      { s, sec, px: (n: number) => n } as SectionSpace,
      dim(),
      p(at.x),
      () => {
        clicked = true;
      },
    );
    mode.up(p(at.x + 300));
    expect([clicked, dim().textShift]).toEqual([false, 300]);
  });

  it(`${P}: klik na kótovací čáru vedle čísla kótu jen vybere, klik na číslo otevře hodnotu`, () => {
    const { s, sec, id, dim, number, d } = front();
    const at = number();
    const half = sectionDimView(s.model, sec, dim())?.half ?? 0;
    d.click(at.x - half - 60, dim().offset);
    expect([s.selection.levelDims, s.valueEdit]).toEqual([[id], null]);
    d.click(at.x, at.y);
    expect(s.valueEdit?.value).toBeTruthy();
  });

  it(`${P}: Esc během tahu číslo nechá, nabídka kóty ho vrátí doprostřed`, () => {
    const { s, sec, id, dim, number, d } = front();
    const at = number();
    d.click(at.x, at.y);
    s.valueEdit = null;
    d.move(at.x, at.y);
    d.press();
    d.move(at.x + 500, at.y);
    d.key('Escape');
    d.release();
    expect(dim().textShift).toBeUndefined();
    s.run('sectionDim.update', { dimId: id, textShift: 400 });
    sectionDimMenu(s, sec.id, id, { x: 0, y: 0 });
    s.menu?.items.find((x) => 'label' in x && x.label === 'Číslo kóty doprostřed')?.action?.();
    expect(dim().textShift).toBeUndefined();
  });
});
