// Scéna popiska-nabytku (STAV-interier „Popiska nábytku v kolečku“): stavy popisek podle popisu scény.
import { expect, it } from 'vitest';
import { liveDraft } from '../furniture/label.ts';
import { furnitureTagLayout, tagContent, type TagShape } from '../furniture/tag.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from './index.ts';

it('STAV-interier Popiska nábytku v kolečku / ukázka: uvnitř, venku s čárou a bez ní, půdorys i pohled', () => {
  const m = buildSample(findSample('popiska-nabytku')!, sequentialIds());
  const rows = (kind: string) =>
    Object.values(m.drafts)
      .filter((d) => d.owner.kind === kind)
      .map((d) => {
        const s = liveDraft(m, d).shape as TagShape;
        const line = furnitureTagLayout(s, 50).leader ? 'čára' : s.leader === false ? 'vypnutá' : 'uvnitř';
        return `${tagContent(s).lines[0]?.text} ${line}`;
      });
  expect(rows('storey').sort()).toEqual([
    'A01 uvnitř',
    'A01 vypnutá',
    'A01 čára',
    'A02 uvnitř',
    'A03.1 uvnitř',
    'A03.1 uvnitř',
    'A04 čára',
    'N01 čára',
  ]);
  expect(rows('section')).toEqual(['A01 uvnitř', 'A01 čára', 'A01 vypnutá']);
});
