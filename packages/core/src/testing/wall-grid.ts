// Mřížka místností z příkazů pro testy výkonu: `nx × ny` polí 4 × 4 m, obvod ze zdiva, uvnitř příčky v T
// a křížích, v každém poli místnost. Dost velká, aby se poznalo „každý s každým“, a postaví se rychle.
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { allWalls } from '../wall/queries.ts';

export const FIELD = 4000;

export function wallGrid(nx: number, ny: number) {
  const newId = sequentialIds();
  const editor = new Editor(createEmptyProject(newId, 'Mřížka'), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown): readonly Id[] => {
    const r = editor.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created;
  };
  const storeyId = Object.values(editor.model.storeys).find((s) => s.elevation === 0)?.id as Id;
  const type = (name: string) => Object.values(editor.model.wallTypes).find((t) => t.name === name)?.id as Id;
  const end = vec(nx * FIELD, ny * FIELD);
  run('wall.rectangle', { storeyId, typeId: type('Zdivo 300'), a: vec(0, 0), b: end });
  const typeId = type('Příčka 125');
  const line = (a: Vec2, b: Vec2) =>
    run('wall.create', { storeyId, typeId, path: { kind: 'line', start: a, end: b }, autoConnect: true });
  for (let i = 1; i < nx; i++)
    for (let j = 0; j < ny; j++) line(vec(i * FIELD, j * FIELD), vec(i * FIELD, (j + 1) * FIELD));
  for (let j = 1; j < ny; j++)
    for (let i = 0; i < nx; i++) line(vec(i * FIELD, j * FIELD), vec((i + 1) * FIELD, j * FIELD));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      run('room.create', { storeyId, point: vec((i + 0.5) * FIELD, (j + 0.5) * FIELD) });
  return { editor, run, storeyId, typeId, walls: () => allWalls(editor.model) };
}
