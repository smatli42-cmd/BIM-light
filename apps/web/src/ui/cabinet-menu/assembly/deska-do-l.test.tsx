// Zkušební stavba 5 (docs/revize/2026-12-29-zkusebni-stavby.md): připojená linka přes roh v editoru sestavy.
import type { FurnitureAssembly, Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import { El, installDom, must } from '../../../testing/tiny-dom.ts';

installDom();
const { under } = await import('./deck.ts');
const { ASM_TARGETS } = await import('./targets.ts');
const { Picture } = await import('../../item-place/FaceStage.tsx');
const N = 'zkušební stavby 5';

function corner() {
  const s = new Session();
  const run = (name: string, p: object): Id[] => {
    const r = s.run(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created as Id[];
  };
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  const row = (point: object, angle: number, width: number) =>
    run('assembly.createRow', { kind: 'kitchen', storeyId, point, angle, width });
  const main = row({ x: 0, y: 0 }, 0, 1800);
  const side = row({ x: 578, y: -1200 }, 90, 1200);
  run('assembly.create', { memberIds: [main[0], side[0]] });
  const a = () => Object.values(s.model.furnitureAssemblies)[0] as FurnitureAssembly;
  return { s, run, a };
}

describe(`${N}: linka do L v editoru`, () => {
  it(`${N}-1: spoj na pokos u dvou desek řekne, že se nejdřív musí stát jednou`, () => {
    const { s, a } = corner();
    const said: string[] = [];
    s.toast = (t: string) => void said.push(t);
    ASM_TARGETS.spojP.run({ s, a: a() } as never);
    expect(said.join()).toContain('víc desek');
    expect(said.join()).not.toContain('nemá roh');
  });

  it(`${N}-3: rozvinutá deska má obrys do L a neotočí se, když je nad řadou plno`, () => {
    const { s, run, a } = corner();
    run('worktop.delete', { worktopIds: Object.keys(s.model.worktops) });
    const lower = a().memberIds.filter((id) => (s.model.cabinets[id]?.elevation ?? 1) === 0);
    const top = run('worktop.create', { cabinetIds: lower })[0] as Id;
    const w = () => must(s.model.worktops[top]);
    const angle = () => must(under({ s, a: a() }, w())).angle;
    const first = must(under({ s, a: a() }, w()));
    expect(angle()).toBeCloseTo(0);
    const host = { worktop: top, cabinet: first.id };
    run('item.place', { template: 'hob', mount: { kind: 'face', side: 'top', host, u: 300, v: 280 } });
    expect(angle()).toBeCloseTo(0);
    const root = new El('div');
    act(() =>
      render(
        <Picture m={s.model} own={first.id} face={{ host, side: 'top' }} at={{ x: 0, y: 0, k: 1 }} w={900} />,
        root as never,
      ),
    );
    const all = (n: El): El[] => [n, ...((n.childNodes ?? []) as El[]).flatMap(all)];
    const outline = all(root).find((n) => n.getAttribute?.('data-testid') === 'face-outline');
    const pts = (outline?.getAttribute('points') ?? '').split(' ').map((q) => q.split(',').map(Number));
    const area = pts.reduce((sum, [x = 0, y = 0], i) => {
      const [nx = 0, ny = 0] = pts[(i + 1) % pts.length] ?? [];
      return sum + (x * ny - nx * y) / 2;
    }, 0);
    // Řada 1 800 × 600 a rameno 1 200 − 22 pod ní; obdélník by měl 1 800 × 1 778.
    expect(Math.abs(area)).toBeCloseTo(1800 * 600 + 1178 * 600, -1);
  });
});
