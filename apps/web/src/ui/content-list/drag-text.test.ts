// Tažení řádku, když je na stránce označený text (Ctrl+A): cílem události je text, ne prvek.
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { longModel } from '../../testing/long-model.ts';
import { orgDrag } from './org-drag.ts';
import { projectGroups } from './project-items.ts';
import { rowAt, type ListGroup } from './types.ts';

describe('zkušební stavby 9-3: tažení v Organizátoru', () => {
  it('řádek s označeným textem se táhne stejně jako bez něj', () => {
    const s = new Session(longModel());
    const groups = projectGroups(s.model, Object.keys(s.model.storeys)[0] ?? '');
    const g = groups[0] as ListGroup;
    const key = rowAt(g.key, g.items[0]?.key ?? '');
    const row = { querySelector: () => ({ dataset: { key } }) };
    const button = { closest: (q: string) => (q === '.cl-row' ? row : null) };
    const start = (target: unknown) => {
      const data: string[] = [];
      const dataTransfer = { setData: (_: string, x: string) => data.push(x), effectAllowed: '' };
      const e = { dataTransfer, defaultPrevented: false, target } as unknown as DragEvent;
      orgDrag({ s, tab: 'project', groups, picked: [] }).onDragStart(e);
      return data;
    };
    expect(start(button)).toHaveLength(1);
    expect(start({ nodeType: 3, parentElement: button })).toEqual(start(button));
  });
});
