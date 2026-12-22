// Klik na značku typu stěny (docs/navrh-editor-popisek.md P4/3): vybere stěnu, ale jen když je značka vidět.
import {
  buildSample,
  findSample,
  sequentialIds,
  wallLabel,
  type Sample,
  type WallTag,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';
import { pressWallTag } from './wall-tag-press.ts';

const P = 'navrh-editor-popisek P4/3';

function scene() {
  const s = new Session(buildSample(findSample('popisky-steny') as Sample, sequentialIds()));
  const tag = Object.values(s.model.wallTags)[0] as WallTag;
  const world = wallLabel(s.model, tag, s.view.scale)!.at;
  const press = () => pressWallTag(s, { world, shift: false } as PointerInfo);
  return { s, tag, press };
}

describe(`${P}: klik na značku stěny`, () => {
  it(`${P}: vybere stěnu značky`, () => {
    const { s, tag, press } = scene();
    expect(press()).not.toBeNull();
    expect(s.selection.walls).toEqual([tag.wallId]);
  });

  it(`${P}: značku skrytou pravidlem grafiky klik nezachytí`, () => {
    const { s, press } = scene();
    const r = s.run('rule.create', {
      name: 'Bez popisek',
      conditions: [{ property: 'category', op: 'eq', value: 'label' }],
      effect: { visible: false },
    });
    if (!r.ok) throw new Error('pravidlo');
    s.run('view.setRules', { viewId: s.viewId, ruleIds: [r.created[0]] });
    expect(press()).toBeNull();
    expect(s.selection.walls).toEqual([]);
  });
});
