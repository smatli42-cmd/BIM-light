// Výběr víc řádků a hromadné úpravy (navrh-obsah 2.7, OB4) levým klikem, každá úprava
// jeden krok Zpět.
import { act } from 'preact/test-utils';
import { organizerViews, viewFolderOf } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { longModel } from '../../testing/long-model.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { fire, must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { ContentLists } = await import('./ContentLists.tsx');

const T = 'navrh-obsah 2.7 / OB4';
const setup = () => {
  const s = new Session(longModel());
  const p = contents(panel(() => <ContentLists s={s} />));
  const before = s.model;
  const check = (i: number, extra = {}) => {
    act(() => fire(must(p.every('view-check').at(i)), 'click', extra));
    p.show();
  };
  const undoes = () => {
    s.undo();
    expect(s.model).toBe(before);
    p.show();
  };
  return { s, p, check, undoes };
};
const inViews = (s: Session) => organizerViews(s.model).length;

describe(`${T}: záložka Projekt`, () => {
  it(`${T}: Vybrat, zaškrtnout celý kus a Zařadit do Pohledů; výběr skončí, Zpět vrátí vše`, () => {
    const { s, p, undoes } = setup();
    const n = inViews(s);
    p.click('piece-group-N03 Jídelní lavice');
    p.click('cl-pick-mode');
    expect(p.text('cl-bulk')).toContain('Klikněte na řádky');
    const head = must(p.el('piece-group-N03 Jídelní lavice').parentNode?.childNodes[0]);
    act(() => fire(head, 'click'));
    p.show();
    expect(p.text('cl-bulk')).toMatch(/Vybráno [3-9]/);
    p.click('bulk-in-views');
    expect(inViews(s)).toBeGreaterThan(n);
    expect(p.show()).not.toContain('cl-bulk');
    undoes();
  });

  it(`${T}: Ctrl a Shift + klik začne výběr i bez tlačítka; v režimu klik vybírá a neotvírá`, () => {
    const { p } = setup();
    p.fire('open-storey-3.NP', 'click', { ctrlKey: true });
    p.fire('open-storey-1.NP', 'click', { shiftKey: true });
    expect(p.text('cl-bulk')).toContain('Vybráno 3');
    p.click('open-storey-2.NP');
    expect(p.text('cl-bulk')).toContain('Vybráno 2');
    p.click('cl-pick-end');
    expect(p.text('cl-footer')).toContain('Půdorys 1.NP');
  });

  it(`${T}: výběr v Projektu neplatí v Pohledech, i když je tam tentýž řez`, () => {
    const { p } = setup();
    p.click('cl-toggle-Řezy');
    const cut = must(p.show().find((x) => x.startsWith('open-section-')));
    p.fire(cut, 'click', { ctrlKey: true });
    p.click('ct-views');
    expect(p.show()).not.toContain('cl-bulk');
    p.click('ct-project');
    expect(p.text('cl-bulk')).toContain('Vybráno 1');
  });

  it(`${T}: přejmenování podlaží předvyplní jen jeho název, bez slova Půdorys`, () => {
    const { p } = setup();
    p.fire('open-storey-1.NP', 'dblclick');
    expect(p.el('cl-rename-input').value).toBe('1.NP');
  });

  it(`${T}: Na nový výkres a Smazat; podlaží se nemažou, počet to řekne`, () => {
    const { s, p, undoes } = setup();
    p.click('cl-toggle-Řezy');
    p.fire('open-storey-1.NP', 'click', { ctrlKey: true });
    const cut = must(p.show().find((x) => x.startsWith('open-section-')));
    p.click(cut);
    const sheets = Object.keys(s.model.sheets).length;
    p.click('bulk-sheet');
    p.click('cl-to-new');
    expect(Object.keys(s.model.sheets)).toHaveLength(sheets + 1);
    expect(p.text('cl-bulk')).toContain('Vybráno 2');
    undoes();
    p.click('bulk-more');
    expect(p.text('bulk-delete')).toBe('Smazat 1');
    // Řez leží na výkresu: smazání se zeptá (zkušební stavby 9-4).
    const asked: string[] = [];
    window.confirm = (t) => asked.push(t ?? '') > 1;
    p.click('bulk-delete');
    expect(p.show()).toContain(cut);
    p.click('bulk-more');
    p.click('bulk-delete');
    expect(asked[0]).toContain('Na výkresu');
    expect(p.show()).not.toContain(cut);
    undoes();
  });
});

describe(`${T}: záložka Pohledy`, () => {
  /** Bourací práce (2 půdorysy) a Řezy, vybrané první dva řádky a jeden řez. */
  const picked = () => {
    const t = setup();
    t.p.click('ct-views');
    t.p.click('cl-toggle-Bourací práce');
    t.p.click('cl-toggle-Řezy');
    t.p.click('cl-pick-mode');
    [0, 1, 2].forEach((i) => t.check(i));
    const ids = () => t.p.every('view-check').length;
    return { ...t, ids };
  };

  it(`${T}: měřítko a sada pro půdorysy i řez najednou`, () => {
    const { s, p, undoes } = picked();
    expect(p.text('cl-bulk')).toContain('Vybráno 3');
    p.click('bulk-scale');
    p.click('bulk-scale-20');
    expect(organizerViews(s.model).filter((v) => v.scaleLabel === '1:20').length).toBeGreaterThanOrEqual(3);
    undoes();
    p.click('bulk-more');
    p.click('bulk-style-Elektro');
    undoes();
  });

  it(`${T}: do nové složky jedním krokem a zamknout jen půdorysy`, () => {
    const { s, p, undoes } = picked();
    p.click('bulk-folder');
    p.click('cl-folder-new');
    const f = must(Object.values(s.model.viewFolders).find((x) => x.name === 'Nová složka'));
    expect(f.items).toHaveLength(3);
    expect(viewFolderOf(s.model, must(f.items[0]))?.id).toBe(f.id);
    undoes();
    Object.assign(globalThis, { confirm: () => true });
    p.click('bulk-more');
    p.click('bulk-lock');
    expect(Object.values(s.model.views).filter((v) => v.locked)).toHaveLength(2);
    undoes();
  });

  it(`${T}: Odebrat z Pohledů se zeptá na půdorysy z výkresů; Zrušit nechá vše`, () => {
    const { s, p, undoes } = picked();
    const n = inViews(s);
    let asked = '';
    const answer = (yes: boolean) =>
      Object.assign(globalThis, { confirm: (t: string) => ((asked = t), yes) });
    answer(false);
    p.click('bulk-more');
    p.click('bulk-remove');
    expect(asked).toContain('výkresech');
    expect(inViews(s)).toBe(n);
    answer(true);
    p.click('bulk-more');
    p.click('bulk-remove');
    expect(inViews(s)).toBe(n - 3);
    undoes();
  });
});

it('zkušební stavby 1 / Obsah: Delete na řádku podlaží nic nesmaže a řekne, kde se maže', () => {
  const { s, p } = setup();
  const before = s.model;
  p.fire('open-storey-1.NP', 'keydown', {
    key: 'Delete',
    preventDefault: () => {},
    stopPropagation: () => {},
  });
  expect(s.model).toBe(before);
  expect(s.toasts.at(-1)?.text).toBe('Podlaží smažeš v Nastavení podlaží.');
});
