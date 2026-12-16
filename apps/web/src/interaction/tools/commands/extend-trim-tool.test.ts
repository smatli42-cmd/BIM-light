// Připomínka uživatele 2026-12-16 k TR, i v půdorysu: nad 2D čárou Oříznout zvýrazní jen kus, který zmizí, a
// Prodloužit jen nový kus – ne celou čáru (stejně jako v Editoru 2D). Stěny beze změny.
import type { Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';
import { ExtendTrimTool } from './extend-trim-tool.ts';

const T = 'připomínka uživatele 2026-12-16 / TR v půdorysu';
/** Id nově vytvořené položky (příkaz uspěl). */
const made = (r: ReturnType<Session['run']>): string => (r.ok ? (r.created[0] ?? '') : '');
const at = (world: Vec2): PointerInfo => ({
  screen: { x: 0, y: 0 },
  world,
  button: 0,
  shift: false,
  ctrl: false,
  alt: false,
});

function setup() {
  const s = new Session();
  const line = (a: Vec2, b: Vec2) =>
    made(s.run('draft.create', { storeyId: s.storeyId, shape: { kind: 'line', a, b } }));
  const h = line({ x: 0, y: 0 }, { x: 4000, y: 0 });
  line({ x: 1000, y: -1000 }, { x: 1000, y: 1000 });
  return { s, h };
}

const shapes = (s: Session, ids: readonly string[] | undefined, m = s.model) =>
  (ids ?? []).map((id) => m.drafts[id]?.shape);

describe(T, () => {
  it(`${T}: Oříznout nad 2D čárou zvýrazní jen kus za průsečíkem`, () => {
    const { s, h } = setup();
    const tool = new ExtendTrimTool(s, 'trimElement');
    tool.move(at({ x: 3000, y: 0 }));
    const o = tool.overlay();
    expect(o.hover).not.toContain(h);
    expect(shapes(s, o.hover, o.previewModel ?? s.model)).toEqual([
      { kind: 'line', a: { x: 1000, y: 0 }, b: { x: 4000, y: 0 } },
    ]);
  });

  it(`${T}: Prodloužit zvýrazní jen nový kus`, () => {
    const { s } = setup();
    const k = made(
      s.run('draft.create', {
        storeyId: s.storeyId,
        shape: { kind: 'line', a: { x: 0, y: 2000 }, b: { x: 500, y: 2000 } },
      }),
    );
    s.run('draft.create', {
      storeyId: s.storeyId,
      shape: { kind: 'line', a: { x: 2000, y: 1500 }, b: { x: 2000, y: 2500 } },
    });
    const tool = new ExtendTrimTool(s, 'extend');
    tool.move(at({ x: 450, y: 2000 }));
    const o = tool.overlay();
    expect(o.hover).not.toContain(k);
    expect(shapes(s, o.hover, o.previewModel ?? s.model)).toEqual([
      { kind: 'line', a: { x: 500, y: 2000 }, b: { x: 2000, y: 2000 } },
    ]);
  });
});
