import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';
import { modelMemo, viewMemo } from './model-memo.ts';

const fake = () => ({ views: {} }) as unknown as Model;

describe('revize 52-3: mezipaměť výpočtu podle modelu', () => {
  it('revize 52-3 / a: stejný model a klíč se počítají jednou, jiný model nebo klíč znovu', () => {
    let built = 0;
    const memo = modelMemo(
      (a: string, b?: number) => `${a}|${b ?? ''}`,
      (model, a: string, b?: number) => ({ model, a, b, n: ++built }),
    );
    const m1 = fake();
    const m2 = fake();
    const first = memo(m1, 'x', 1);
    expect(memo(m1, 'x', 1)).toBe(first);
    expect(built).toBe(1);
    expect(memo(m1, 'x', 2).b).toBe(2);
    expect(memo(m1, 'y', 1).a).toBe('y');
    // Jiný objekt modelu (po příkazu) = nový výpočet, i se stejným klíčem.
    expect(memo(m2, 'x', 1).model).toBe(m2);
    expect(built).toBe(4);
    // Návrat ke staršímu modelu (Zpět) vrátí jeho výsledek, ne výsledek novějšího.
    expect(memo(m1, 'x', 1)).toBe(first);
    expect(built).toBe(4);
  });

  it('revize 52-3 / e: drží nejvýš `limit` výsledků, vypadne nejdéle nepoužitý', () => {
    let built = 0;
    const memo = modelMemo(
      (k: string) => k,
      (_m, k: string) => `${k}${++built}`,
      3,
    );
    const m = fake();
    memo(m, 'a');
    memo(m, 'b');
    memo(m, 'c');
    memo(m, 'a');
    memo(m, 'd');
    expect(memo.size()).toBe(3);
    // „a“ se použilo naposledy, zůstalo; „b“ vypadlo a počítá se znovu.
    expect(memo(m, 'a')).toBe('a1');
    expect(memo(m, 'b')).toBe('b5');
    for (let i = 0; i < 50; i++) memo(fake(), 'x');
    expect(memo.size()).toBe(3);
  });

  it('revize 52-3 / b: výpočet nad pohledem se drží podle pohledu; kopie pohledu mimo model se nepamatuje', () => {
    const h = houseEditor();
    const m = h.editor.model;
    let built = 0;
    const memo = viewMemo((_model, view) => ({ scale: view.scale, n: ++built }));
    const view = m.views[h.viewId] as View;
    const other = m.views[h.otherViewId] as View;
    expect(memo(m, view)).toBe(memo(m, view));
    expect(memo(m, other)).not.toBe(memo(m, view));
    expect(built).toBe(2);
    // Upravená kopie pohledu (jiné měřítko) nesmí dostat výsledek pohledu z modelu.
    expect(memo(m, { ...view, scale: 7 }).scale).toBe(7);
    expect(memo(m, { ...view, scale: 7 }).scale).toBe(7);
    expect(built).toBe(4);
    // Změna měřítka příkazem = nový model = nový výsledek.
    const next = h.run('view.setScale', { viewId: h.viewId, scale: 20 });
    expect(memo(next, next.views[h.viewId] as View).scale).toBe(20);
    expect(memo(m, view).scale).toBe(view.scale);
  });
});
