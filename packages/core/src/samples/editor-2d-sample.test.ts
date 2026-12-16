// Scéna ed1 (navrh-editor-2d-2 ED1, docs/STAV-editor-2d.md): stanoviště úprav 2D kresby v půdorysu, roh v řezu
// a na výkrese; na stanovišti Zaoblit jde příkaz z registru projít stejně jako myší.
import { expect, it } from 'vitest';
import { buildSample, findSample } from './index.ts';
import { sequentialIds } from '../ids/index.ts';

it('navrh-editor-2d-2 ED1 / ukázka ed1: stanoviště s popisy, kresba v půdorysu, řezu a na výkrese', () => {
  const m = buildSample(findSample('ed1')!, sequentialIds());
  const drafts = Object.values(m.drafts);
  const kinds = new Set(drafts.map((d) => d.owner.kind));
  expect([...kinds].sort()).toEqual(['section', 'sheet', 'storey']);
  expect(drafts.filter((d) => d.shape.kind === 'text').length).toBeGreaterThanOrEqual(12);
  expect(drafts.some((d) => d.shape.kind === 'circle')).toBe(true);
});

it('navrh-editor-2d-2 ED2 / ukázka ed2: symbol Umyvadlo s kótou od bodu vložení, blok Recepce 8 m, červená čára', () => {
  const m = buildSample(findSample('ed2')!, sequentialIds());
  const blocks = Object.values(m.blocks);
  expect(blocks.map((b) => b.name).sort()).toEqual(['Recepce', 'Umyvadlo']);
  const wash = blocks.find((b) => b.name === 'Umyvadlo')!;
  expect(Object.values(wash.dims ?? {})[0]?.a).toEqual({ kind: 'base' });
  const desk = blocks.find((b) => b.name === 'Recepce')!;
  expect(desk.units).toBe('model');
  const deskItems = Object.values(m.drafts).filter(
    (d) => d.owner.kind === 'block' && d.owner.blockId === desk.id,
  );
  expect(deskItems.length).toBeGreaterThanOrEqual(10);
  expect(Object.values(m.drafts).some((d) => d.pen === 5 && d.color === '#d32f2f')).toBe(true);
});

it('STAV-editor-2d / ED2b / ukázka ed2b: hladiny Osy, Bourání, Obrys a symbol Sloup s kresbou Dle hladiny', () => {
  const m = buildSample(findSample('ed2b')!, sequentialIds());
  const names = Object.values(m.display.layers)
    .filter((l) => l.kind === 'annotation')
    .map((l) => l.name);
  expect(names).toEqual(expect.arrayContaining(['Osy', 'Bourání', 'Obrys']));
  const col = Object.values(m.blocks).find((b) => b.name === 'Sloup')!;
  const items = Object.values(m.drafts).filter((d) => d.owner.kind === 'block' && d.owner.blockId === col.id);
  expect(items.filter((d) => d.lineType === null && d.color === null).length).toBe(items.length);
  expect(items.some((d) => d.pen === 1)).toBe(true);
});

it('navrh-editor-2d-2 ED3, ED4 / ukázka ed34: stanoviště s popisy, navázané kóty Ø, R, ⌒, úhlu a rovnoběžných čar, oblouk v řezu a na výkrese', () => {
  const m = buildSample(findSample('ed34')!, sequentialIds());
  const drafts = Object.values(m.drafts);
  const dims = drafts.flatMap((d) => (d.shape.kind === 'dim' ? [d.shape] : []));
  // + kóta dvou rovnoběžných čar (standard 2.20) – měří kolmo, navázaná.
  expect(dims.map((d) => d.dim).sort()).toEqual(['aligned', 'angle', 'arcLength', 'diameter', 'radius']);
  expect(dims.every((d) => d.refs)).toBe(true);
  const kinds = new Set(drafts.map((d) => d.owner.kind));
  expect([...kinds].sort()).toEqual(['section', 'sheet', 'storey']);
  expect(drafts.some((d) => d.shape.kind === 'hatch')).toBe(false);
});

it('standard ručního kreslení 2.19 / ukázka osnap: čáry, kružnice a text na úchopy, stěna s čárou, blok Úchopy', () => {
  const m = buildSample(findSample('osnap')!, sequentialIds());
  const drafts = Object.values(m.drafts);
  expect(drafts.some((d) => d.shape.kind === 'circle')).toBe(true);
  expect(drafts.some((d) => d.shape.kind === 'text')).toBe(true);
  expect(Object.keys(m.elements).length).toBeGreaterThan(0);
  const block = Object.values(m.blocks).find((b) => b.name === 'Úchopy')!;
  expect(drafts.filter((d) => d.owner.kind === 'block' && d.owner.blockId === block.id)).toHaveLength(3);
});
