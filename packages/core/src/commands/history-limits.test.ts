// Historie editoru – hraniční případy (fronta 01-15): limit 200 kroků, výjimka v posluchači, příkaz beze
// změny, zkušební běh (preview).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';

const P = 'fronta 01-15 / základ 6';
const A = { x: 0, y: 0 };
const B = { x: 4000, y: 0 };

/** Stěna a zkratka „posuň její konec na y“. */
function moved() {
  const f = fixture();
  const id = f.line(A, B);
  const params = (y: number) => ({ wallId: id, end: 'end', point: { x: B.x, y } });
  const move = (y: number) => f.run('wall.moveEndpoint', params(y));
  return { f, id, params, move };
}

describe(`${P}: limit historie`, () => {
  it(`${P}: výchozí historie drží 200 kroků, nejstarší se zahodí`, () => {
    const { f, id, move } = moved();
    for (let y = 1; y <= 205; y++) move(y);
    expect(f.editor.history).toHaveLength(200);
    let steps = 0;
    while (f.editor.undo()) steps++;
    expect(steps).toBe(200);
    // Vytvoření stěny a prvních 5 posunů už vrátit nejde.
    expect(f.wall(id).path.end.y).toBe(5);
  });
});

describe(`${P}: výjimka v posluchači`, () => {
  it(`${P}: výjimka vyletí z execute, ale změna i krok Zpět zůstanou a editor jde dál`, () => {
    const { f, id, move } = moved();
    const off = f.editor.subscribe(() => {
      throw new Error('posluchač spadl');
    });
    expect(() => move(1000)).toThrow('posluchač spadl');
    off();
    expect(f.wall(id).path.end.y).toBe(1000);
    expect(f.editor.history).toHaveLength(2);
    move(2000);
    expect(f.editor.undo()).toBe(true);
    expect(f.editor.undo()).toBe(true);
    expect(f.wall(id).path.end.y).toBe(0);
  });

  it(`${P}: odhlášený posluchač se už nevolá`, () => {
    const { f, move } = moved();
    let calls = 0;
    const off = f.editor.subscribe(() => calls++);
    move(1000);
    off();
    move(2000);
    expect(calls).toBe(1);
  });
});

describe(`${P}: příkaz beze změny`, () => {
  it(`${P}: odmítnutý příkaz nepřidá krok a nesmaže Znovu`, () => {
    const { f, move } = moved();
    move(1000);
    f.editor.undo();
    const model = f.model;
    expect(f.editor.execute('wall.moveEndpoint', { wallId: 'nic', end: 'end', point: B }).ok).toBe(false);
    expect(f.editor.execute('neni.prikaz', {}).ok).toBe(false);
    expect(f.model).toBe(model);
    expect(f.editor.history).toHaveLength(1);
    expect(f.editor.canRedo).toBe(true);
  });
});

describe(`${P}: stejná hodnota`, () => {
  // fronta 01-19: příkaz, který nic nezmění, přidá prázdný krok Zpět. Až se opraví, `.fails` smazat.
  it.fails(`fronta 01-19 – ${P}: posun konce na totéž místo nepřidá krok Zpět`, () => {
    const { f, move } = moved();
    move(0);
    expect(f.editor.history).toHaveLength(1);
  });
});

describe(`${P}: preview`, () => {
  it(`${P}: náhled nesmaže Znovu a nevolá posluchače`, () => {
    const { f, params, move } = moved();
    move(1000);
    f.editor.undo();
    let calls = 0;
    f.editor.subscribe(() => calls++);
    expect(f.editor.preview('wall.moveEndpoint', params(3000))).not.toBeNull();
    expect(calls).toBe(0);
    expect(f.editor.canRedo).toBe(true);
  });

  it(`${P}: porušený zámek kóty dá v náhledu null stejně jako odmítnutí příkazu`, () => {
    const { f, id } = moved();
    const [dim] = f.run('dimension.create', {
      kind: 'length',
      viewId: f.viewId,
      ref: { wallId: id, face: 'ref' },
      offset: 800,
    });
    f.run('dimension.setLocked', { dimensionId: dim, locked: true });
    const p = { wallId: id, end: 'end', point: { x: 5000, y: 0 } };
    expect(f.editor.execute('wall.moveEndpoint', p).ok).toBe(false);
    expect(f.editor.preview('wall.moveEndpoint', p)).toBeNull();
  });

  it(`${P}: náhled obsahuje navázané přepočty (napojená stěna jde s koncem)`, () => {
    const { f, id, params } = moved();
    const other = f.line(B, { x: B.x, y: 3000 });
    f.run('wall.connect', { wallId: other, end: 'start', toWallId: id, at: 'ATEND' });
    const m = f.editor.preview('wall.moveEndpoint', params(500));
    const e = m?.elements[other];
    expect(e && 'path' in e && e.path.start.y).toBe(500);
    expect(f.wall(other).path.start.y).toBe(0);
  });
});
