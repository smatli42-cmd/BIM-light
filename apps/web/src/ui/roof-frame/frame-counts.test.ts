// Zkušební stavby 2026-12-29, nález 3-5: průvodce krovem psal „1 vaznic, 4 pozednic“ a karta střechy „4 rovin“.
import { elementInfo } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { card } from '../hover-card-data.ts';
import { frameCounts } from './RoofFrameDialog.tsx';

it('zkušební stavby 3-5: počty trámů a rovin střechy mají správný tvar slova', () => {
  expect(frameCounts({ rafter: 61, purlin: 1, wallplate: 4, hip: 4 })).toEqual([
    '61 krokví',
    '1 vaznice',
    '4 pozednice',
    '4 nárožní krokve',
  ]);
  const s = new Session();
  const rect = { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } };
  const typeId = Object.keys(s.model.roofTypes)[0];
  const r = s.run('roof.create', { storeyId: s.storeyId, typeId, rect, shape: 'hip', slope: 40 });
  expect(card(elementInfo(s.model, (r.ok && r.created[0]) || '')!).head).toMatch(/ 4 roviny$/);
});
