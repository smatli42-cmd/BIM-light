// Řez stolem v editoru sestavy: deska a nohy, ne plný obdélník (průchod výkresem kusu 27. 12. 2026 / 6).
import { assemblyView, type Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { asmRig } from '../../testing/asm-rig.tsx';
import { El, installDom, must } from '../../testing/tiny-dom.ts';

installDom();
const { AssemblyMenu } = await import('../cabinet-menu/assembly/AssemblyMenu.tsx');
const { SectionPic } = await import('./assembly-pics.tsx');
const T = 'výkres kusu 27. 12. 2026';

const rects = (n: El): El[] => [
  ...(n.localName === 'rect' ? [n] : []),
  ...(n.childNodes as El[]).flatMap((c) => (c instanceof El ? rects(c) : [])),
];

function rig() {
  const r = asmRig(AssemblyMenu);
  const storeyId = must(r.s.model.cabinets[r.lower[0] as Id]).storeyId;
  const size = { shape: 'rect', base: 'legs', width: 1400, depth: 800, height: 750 };
  const out = r.s.run('cabinet.createTable', { storeyId, point: { x: 2400, y: 0 }, ...size });
  const id = (out.ok && out.created[0]) as Id;
  r.s.run('assembly.addMember', { assemblyId: r.id, memberIds: [id] });
  const v = assemblyView(r.s.model, r.a());
  const q = must(v.pieces.find((x) => x.id === id));
  const at = (cutX: number, sel: Id[] = []) => {
    const root = new El('svg');
    const place = { x: 0, y: 0, k: 1 };
    act(() => render(<SectionPic m={r.s.model} v={v} at={place} sel={sel} cutX={cutX} />, root as never));
    return rects(root).map((e) => e.getAttribute('class'));
  };
  return { q, at, id };
}

it(`${T} / 6: řez středem stolu ukáže řezanou desku a dvě nohy za rovinou, bez plného obdélníku`, () => {
  const { q, at } = rig();
  expect(at((q.box.x0 + q.box.x1) / 2)).toEqual(['d-cut2', 'd-cut2', 'd-cut']);
});

it(`${T} / 6: řez nohou ji ukáže řezanou; vybraný stůl má modrý obrys`, () => {
  const { q, at, id } = rig();
  const leg = must(q.legs[0]);
  expect(at((leg.x0 + leg.x1) / 2).filter((c) => c === 'd-cut').length).toBeGreaterThan(1);
  expect(at((q.box.x0 + q.box.x1) / 2, [id])).toContain('d-selp');
});
