// Bublina nástroje je věta pro člověka, ne návod pro AI (zkušební stavby 2026-12-29, nález 2-11): nad Střechou, Trámem
// a dalšími dvaceti nástroji visel popis příkazu s názvy parametrů, u desky přes tisíc znaků.
import { describe, expect, it } from 'vitest';
import { DRAFT_EDIT_TOOLS } from '../../interaction/tools/draft-edit/toolset.ts';
import { Session } from '../../session/session.ts';
import { describeTool, EDITS, PALETTE } from './tool-defs.ts';

const TECHNICAL = /[a-z][A-Z]|=|[{}[\]]|\b(id|null|outline|point|factor|gap|from|to|at|rect|start|end)\b/;

describe('zkušební stavby 2-11: bubliny nástrojů', () => {
  const s = new Session();
  const all = [...PALETTE.flat(), ...EDITS.flat(), ...DRAFT_EDIT_TOOLS];
  it.each([...new Map(all.map((d) => [d.tool, d])).values()].map((d) => [d.tool, d] as const))(
    '%s: krátká věta bez názvů parametrů',
    (_tool, d) => {
      const { description } = describeTool(s, d);
      expect(description.length).toBeLessThanOrEqual(140);
      expect(description).not.toMatch(TECHNICAL);
    },
  );
});
