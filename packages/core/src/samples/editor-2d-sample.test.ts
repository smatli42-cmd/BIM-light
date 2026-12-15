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
