// Klávesy při kreslení 2D (docs/standard-rucni-kresleni.md 2.4 a 2.12): Enter s číslem přidá bod, Backspace
// mimo psaní ubere poslední bod v každém nástroji, napsané číslo má přednost před zavřením řetězu.
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import type { PointerInfo, ToolId } from '../../types.ts';

const at = (x: number, y: number): PointerInfo => ({
  screen: { x: 0, y: 0 },
  world: { x, y },
  button: 0,
  shift: false,
  ctrl: false,
  alt: true,
});

function start(tool: ToolId) {
  const s = new Session();
  s.setTool(tool);
  const key = (k: string) => s.tool.key({ key: k, shift: false, ctrl: false, alt: false });
  const click = (x: number, y: number) => (s.tool.move(at(x, y)), s.tool.down(at(x, y)));
  const drafts = () => Object.values(s.model.drafts).map((d) => d.shape);
  return { s, key, click, drafts };
}

describe('standard-rucni-kresleni 2.12: klávesy během kreslení 2D (RR-8, RR-9)', () => {
  it('řetězová čára: délka a Enter přidají bod, další Enter řetěz dokončí', () => {
    const { s, key, click, drafts } = start('draftPolyline');
    click(0, 0);
    s.tool.move(at(1000, 0));
    for (const k of '3000') key(k);
    key('Enter');
    expect(drafts()).toEqual([]);
    s.tool.move(at(3000, 500));
    for (const k of '2000') key(k);
    key('Enter');
    key('Enter');
    const shape = drafts()[0];
    expect(
      shape?.kind === 'polyline' && shape.path.points.map((p) => [Math.round(p.x), Math.round(p.y)]),
    ).toEqual([
      [0, 0],
      [3000, 0],
      [3000, 2000],
    ]);
  });

  it('řetězová čára: napsaná délka platí, i když je myš u prvního bodu', () => {
    const { s, key, click, drafts } = start('draftPolyline');
    click(0, 0);
    click(3000, 0);
    click(3000, 2000);
    s.tool.move(at(0, 0));
    key('5');
    key('0');
    key('0');
    key('Enter');
    expect(drafts()).toEqual([]);
    expect(s.tool.tracker()).not.toBeNull();
  });

  it('volná křivka: Backspace ubere poslední bod', () => {
    const { key, click, drafts } = start('draftSpline');
    for (const [x, y] of [
      [0, 0],
      [1000, 500],
      [2000, 0],
      [9000, 9000],
    ] as const)
      click(x, y);
    expect(key('Backspace')).toBe(true);
    key('Enter');
    expect(JSON.stringify(drafts())).not.toContain('9000');
    expect(drafts()).toHaveLength(1);
  });

  it('úprava s číslem: Backspace nejdřív maže číslici, pak bod', () => {
    const { s, key, click } = start('draftPolygon');
    click(0, 0);
    s.tool.move(at(1000, 0));
    key('5');
    key('Backspace');
    expect(s.tool.overlay().markers).toHaveLength(1);
    key('Backspace');
    expect(s.tool.overlay().markers).toHaveLength(0);
  });
});
