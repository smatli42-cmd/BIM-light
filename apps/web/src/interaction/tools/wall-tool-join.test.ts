// Kreslení myší přes příčku nakreslenou dřív (fronta DS2-4): stejný výsledek jako příkaz s autoConnect.
import { assert, describe, expect, it } from 'vitest';
import type { Vec2 } from '@bim-light/core';
import { Session } from '../../session/session.ts';
import type { PointerInfo } from '../types.ts';
import { WallTool } from './wall-tool.ts';

const at = (x: number, y: number): PointerInfo => ({
  world: { x, y },
  screen: { x: 0, y: 0 },
  button: 0,
  shift: false,
  alt: true,
  ctrl: false,
});

describe('základ 24 / fronta DS2-4: nástroj Stěna', () => {
  it('základ 24 / fronta DS2-4: stěna nakreslená myší napojí dřívější příčku; jeden krok Zpět', () => {
    const s = new Session();
    const wall = (start: Vec2, end: Vec2) => {
      const path = { kind: 'line', start, end };
      const r = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
      return r.ok ? r.created[0] : assert.fail(r.error.message);
    };
    const partition = wall({ x: 3000, y: -3000 }, { x: 3000, y: 0 });
    const before = s.model;
    const tool = new WallTool(s);
    tool.down(at(0, 0));
    tool.down(at(6000, 0));
    const links = Object.values(s.model.relations).filter((r) => r.kind === 'wall-connection');
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({
      relating: { at: 'ATPATH' },
      related: { wallId: partition, at: 'ATEND' },
    });
    s.editor.undo();
    expect(s.model).toBe(before);
  });
});
