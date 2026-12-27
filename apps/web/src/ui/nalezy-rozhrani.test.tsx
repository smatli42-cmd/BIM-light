// Nálezy rozhraní z docs/fronta-nalezu-2.md (50-4, 58-3, 59-2, 63-2, R5-1): každý test chytí původní chybu.
import { describe, expect, it } from 'vitest';
import { zoomPlan } from '../interaction/surface.ts';
import { Session } from '../session/session.ts';
import { installPanelDom, make, panel } from '../testing/panel.tsx';
import { sampleSession } from '../testing/section-driver.ts';
import { must } from '../testing/tiny-dom.ts';
import { selectionAvoid } from './hover-avoid.ts';
import { lastIsLayerChange } from './bottom/layer-actions.ts';

installPanelDom();
const { ModelCheckSection } = await import('./infobox/ModelCheck.tsx');
const { SectionDimsInfo } = await import('./infobox/SectionDimInfo.tsx');
const { SchemaForm } = await import('./SchemaForm.tsx');

const pt = (x: number, y: number) => ({ x, y });
const line = (s: Session, a: [number, number], b: [number, number]) =>
  make(s, 'draft.create', { storeyId: s.storeyId, shape: { kind: 'line', a: pt(...a), b: pt(...b) } });
const session = () => {
  const s = new Session();
  s.viewport.resize(1000, 800);
  return s;
};
const onScreen = (s: Session, x: number, y: number) => {
  const p = s.viewport.toScreen(pt(x, y));
  return p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 800;
};

describe('fronta nálezů 2: rozhraní', () => {
  it('fronta 50-4: Home přiblíží i podlaží bez stěn, Z i vybranou čáru', () => {
    const s = session();
    line(s, [90000, 90000], [95000, 92000]);
    const far = line(s, [200000, 90000], [201000, 90500]);
    zoomPlan(s, false);
    expect([onScreen(s, 90000, 90000), onScreen(s, 201000, 90500)]).toEqual([true, true]);
    s.selection.only('draftIds', [far]);
    zoomPlan(s, true);
    expect([onScreen(s, 90000, 90000), onScreen(s, 200500, 90200)]).toEqual([false, true]);
  });

  it('fronta R5-1: karta prvku se vyhne i vybrané čáře, bez výběru ničemu', () => {
    const s = session();
    const id = line(s, [0, 0], [4000, 2000]);
    expect(selectionAvoid(s)).toBeNull();
    s.selection.only('draftIds', [id]);
    const [a, b] = [s.viewport.toScreen(pt(0, 0)), s.viewport.toScreen(pt(4000, 2000))];
    const r = selectionAvoid(s);
    expect(r && r.x0 < a.x && r.x1 > b.x && r.y0 < b.y && r.y1 > a.y).toBe(true);
  });

  it('fronta 63-2: „Zpět změnu vrstev“ pozná příkaz, ne podobný název kroku', () => {
    const s = session();
    const layer = Object.keys(s.model.display.layers)[0] ?? '';
    s.run('view.setLayerStates', { viewId: s.viewId, states: { [layer]: { visible: false } } });
    expect(lastIsLayerChange(s)).toBe(true);
    const mark = s.editor.mark();
    line(s, [0, 0], [1000, 0]);
    line(s, [0, 0], [2000, 0]);
    s.editor.squash(mark, 'Vrstvy v kresbě');
    expect(lastIsLayerChange(s)).toBe(false);
  });

  it('fronta 59-2: po úpravě modelu kontrola řekne, že je stará; nové spuštění to zruší', () => {
    const s = session();
    const p = panel(() => <ModelCheckSection s={s} />);
    p.click('check-run');
    p.click('integrity-run');
    expect(p.show()).not.toContain('check-old');
    line(s, [0, 0], [1000, 0]);
    expect(p.show().filter((x) => x === 'check-old')).toHaveLength(2);
    p.click('check-run');
    p.click('integrity-run');
    expect(p.show()).not.toContain('check-old');
  });

  it('fronta 58-3: slovo „barva“ v popisu textového pole z něj výběr barvy neudělá', () => {
    const p = panel(() => (
      <SchemaForm
        fields={{
          note: { type: 'string', description: 'poznámka, třeba barva dveří' },
          color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
        }}
        labels={{}}
        value={{ note: 'modrá', color: '#112233' }}
        onChange={() => undefined}
      />
    ));
    expect(p.el('field-note').getAttribute?.('type') ?? '').not.toBe('color');
    expect(p.el('field-color').getAttribute?.('type')).toBe('color');
  });
});

describe('kontrola-menu 3: kóta v řezu', () => {
  it('kontrola-menu 3: Číslo kóty doprostřed je i v panelu, jen když je číslo posunuté', () => {
    const s = sampleSession('vykres-kusu');
    const pult = must(Object.values(s.model.cabinets).find((c) => c.mark === 'V1'));
    const sec = must(Object.values(s.model.sections).find((x) => x.piece?.side === 'front'));
    const side = (edge: string) => ({ kind: 'side', elementId: pult.id, side: edge });
    const id = make(s, 'sectionDim.create', {
      ...{ sectionId: sec.id, a: side('left'), b: side('right'), offset: -500 },
    });
    const dim = () => must(s.model.sectionDims[id]);
    const p = panel(() => <SectionDimsInfo s={s} dims={[dim()]} />);
    expect(p.show()).not.toContain('section-dim-center');
    s.run('sectionDim.update', { dimId: id, textShift: 700 });
    p.show();
    p.click('section-dim-center');
    expect(dim().textShift ?? 0).toBe(0);
    expect(p.show()).not.toContain('section-dim-center');
  });
});
