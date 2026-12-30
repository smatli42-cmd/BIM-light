// Duplikovat výkres a přesunout kresbu z panelu (docs/akceptace-po-kontrolach-2026-12-30.md, A2).
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { contents } from '../../testing/contents.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';
import { must } from '../../testing/tiny-dom.ts';

installPanelDom();
const { SheetTree } = await import('./SheetTree.tsx');
const { DrawingRows } = await import('./SheetProps.tsx');

const T = 'návrhy 12-30 / A2';

describe(T, () => {
  it(`${T}: ⋯ › Duplikovat založí kopii a vybere ji; Přesunout je jen s druhým výkresem`, () => {
    const s = new Session();
    const r = s.run('sheet.place', { source: { kind: 'storey', id: s.storeyId } });
    const id = r.ok ? must(r.created[0]) : '';
    const drawing = () => {
      const sh = must(s.model.sheets[id]);
      return contents(panel(() => <DrawingRows s={s} sh={sh} d={must(sh.drawings[0])} />)).show();
    };
    expect(drawing()).not.toContain('sheet-drawing-transfer');
    const before = s.model;
    const picked: string[] = [];
    const pick = (x: string) => void picked.push(x);
    const tree = contents(panel(() => <SheetTree s={s} selected={null} onPick={pick} onOpen={pick} />));
    tree.show();
    tree.click('row-more');
    tree.click('sheet-duplicate');
    const copy = Object.keys(s.model.sheets).find((x) => x !== id);
    expect(picked).toEqual([copy]);
    expect(drawing()).toContain('sheet-drawing-transfer');
    s.undo();
    expect(s.model).toBe(before);
  });
});
