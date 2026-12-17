// Paleta editoru skříně: stejné sloučení nástrojů v nízkém okně jako ve schválené maketě okna a všechny
// nástroje dosavadní lišty na svém místě.
import type { Id } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { CAB_PALETTE, flatTools, paletteLevels } from './palette-groups.ts';
import { toolGroups } from './toolbar-tools.ts';

const P = 'navrh-revize-rozhrani R7 / editor skříně podle makety okna';

describe('paleta editoru skříně', () => {
  it(`${P}: v nízkém okně se od spodu sloučí příbuzné nástroje, nic se neposouvá`, () => {
    // 1366 × 650 v maketě: Vnitřek rozbalený, Čela a Dílce s rodinami; 1920 × 1000: všechno rozbalené.
    expect(paletteLevels(CAB_PALETTE, 39)).toEqual([0, 1, 1]);
    expect(paletteLevels(CAB_PALETTE, 67)).toEqual([0, 0, 0]);
    expect(paletteLevels(CAB_PALETTE, 24)).toEqual([1, 2, 2]);
  });

  it(`${P}: paleta má všechny nástroje lišty; pant a obnovení dílců jsou v panelu a v Další`, () => {
    const s = new Session();
    const storeyId = Object.keys(s.model.storeys)[0] as Id;
    const size = { width: 1000, height: 900, depth: 450 };
    const r = s.run('cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
    const c = s.model.cabinets[(r.ok ? r.created[0] : '') as Id]!;
    const bar = toolGroups(s, c, 'board')
      .flat()
      .map((t) => t.testid)
      .filter((id) => !id.startsWith('tb-overlay') && id !== 'tb-boards-restore');
    const palette = CAB_PALETTE.flatMap(flatTools).map((t) => t.id);
    expect([...palette].sort()).toEqual([...bar, 'tb-front-only', 'tb-face-tool'].sort());
  });
});
