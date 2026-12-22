// Akceptační list „3D pohled na výkrese“ 10: výkres na výpočet nečeká, ukazuje poslední kresbu a stav.
import { createEmptyProject, sequentialIds, type Drawing, type Model, type View3d } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { drawingQueue } from './view3d-drawer.ts';
import type { DrawAnswer, DrawRequest } from './view3d-worker.ts';

function setup() {
  const posted: DrawRequest[] = [];
  let answer: (a: DrawAnswer) => void = () => {};
  let changes = 0;
  const draw = drawingQueue(
    { post: (r) => void posted.push(r), onAnswer: (fn) => (answer = fn) },
    () => void changes++,
  );
  const model = createEmptyProject(sequentialIds(), 'Dům');
  const view = Object.values(model.views3d)[0] as View3d;
  const finish = (scale: number) => {
    const drawing: Drawing = { scale, primitives: [] };
    answer({ job: posted.length, drawing });
    return drawing;
  };
  return {
    draw,
    model,
    view,
    posted,
    finish,
    changes: () => changes,
    fail: () => answer({ job: posted.length, error: 'x' }),
  };
}

const moved = (m: Model): Model => ({ ...m, elements: { ...m.elements } });

describe('3D pohled na výkrese 10: fronta kreseb', () => {
  it('první kresba je prázdná a počítá se jednou, i když se výkres překresluje; po dokončení se ohlásí', () => {
    const x = setup();
    expect(x.draw(x.model, x.view)).toEqual({ drawing: null, ready: false });
    x.draw(x.model, x.view);
    expect(x.posted).toHaveLength(1);
    const drawing = x.finish(1);
    expect(x.changes()).toBe(1);
    expect(x.draw(x.model, x.view)).toEqual({ drawing, ready: true });
    expect(x.posted).toHaveLength(1);
  });

  it('po změně modelu zůstane stará kresba do hotova a mezilehlé změny se přeskočí', () => {
    const x = setup();
    x.draw(x.model, x.view);
    const old = x.finish(1);
    let m = x.model;
    for (let i = 0; i < 4; i++) {
      m = moved(m);
      expect(x.draw(m, x.view)).toEqual({ drawing: old, ready: false });
    }
    expect(x.posted).toHaveLength(2);
    x.finish(2);
    expect(x.posted).toHaveLength(3);
    const last = x.finish(3);
    expect(x.draw(m, x.view)).toEqual({ drawing: last, ready: true });
  });

  it('po změně projekce se stará kresba v jiných jednotkách neukáže', () => {
    const x = setup();
    x.draw(x.model, { ...x.view, projection: 'perspective' });
    x.finish(1);
    expect(x.draw(x.model, { ...x.view, projection: 'axonometric' })).toEqual({
      drawing: null,
      ready: false,
    });
  });

  it('chyba výpočtu nechá poslední kresbu a nezkouší to pořád dokola', () => {
    const x = setup();
    const error = console.error;
    console.error = () => {};
    x.draw(x.model, x.view);
    x.fail();
    console.error = error;
    expect(x.draw(x.model, x.view)).toEqual({ drawing: null, ready: true, failed: true });
    expect(x.posted).toHaveLength(1);
  });
});
