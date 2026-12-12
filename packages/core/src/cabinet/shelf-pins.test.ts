// Pevná a nastavitelná police v kresbě (připomínka uživatele – police 2): nastavitelná má pod konci kolíky,
// pevná (konstrukční, dělení řad) ne; za zavřenými dvířky se kolíky nekreslí.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawCabinetEditorView } from './editor-view.ts';

const P = 'připomínka uživatele (police 2)';

function cab(doors: number) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 800, height: 2000, depth: 600, plinth: 80, shelves: 2, doors },
  });
  const pins = () =>
    drawCabinetEditorView(f.model, id as string, 'front').primitives.filter((p) =>
      p.source.role.startsWith('kolík police'),
    ).length;
  return { f, id: id as string, pins };
}

describe('kolíky nastavitelných polic', () => {
  it(`${P}: otevřená skříň – 2 nastavitelné police = 4 kolíky; pevná police (dělení řad) kolíky nemá`, () => {
    const { f, id, pins } = cab(0);
    expect(pins()).toBe(4);
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 0 });
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'rows', count: 2 });
    expect(pins()).toBe(0);
  });

  it(`${P}: za zavřenými dvířky se kolíky nekreslí`, () => {
    const { pins } = cab(2);
    expect(pins()).toBe(0);
  });
});
