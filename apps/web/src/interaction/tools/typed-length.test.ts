// Napsaná délka v kreslicích nástrojích (docs/katalog-kresleni-sten-kotovani.md 1.4 a 2.5: napsané číslo má vždy
// přednost; fronta 51-2). Číslo, které délkou být nemůže, Enter nesmí nahradit délkou podle myši.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beamPlaceDefaults } from '../../session/beam-place-defaults.ts';
import { ends, toolBench } from '../../testing/tool-bench.ts';
import type { ToolId } from '../types.ts';

const T = 'katalog-kresleni 2.5';
const TOOLS: readonly ToolId[] = [
  'wall',
  'arc',
  'beam',
  'footing',
  'section',
  'slab',
  'draftLine',
  'draftPolyline',
];

describe(`${T}: číslo, které délkou být nemůže`, () => {
  for (const tool of TOOLS)
    it(`${T}: ${tool} – Enter po 0, −500 nebo „12,“ nic nepoloží, řekne proč a po opravě pokračuje`, () => {
      for (const text of ['0', '-500', '12,']) {
        const { s, click, move, type, key, bad } = toolBench();
        // Trám čárou (výchozí sloupek se vkládá jedním klikem).
        beamPlaceDefaults(s).method = 'line';
        s.setTool(tool);
        const before = s.model;
        click(0, 0);
        move(3000, 0);
        type(text);
        expect(s.typed.len, text).toBe(text);
        key('Enter');
        expect(s.model, text).toBe(before);
        expect(s.typed.len, text).toBe(text);
        expect(bad(), text).toEqual([expect.stringContaining(`„${text}“`)]);
        for (let i = 0; i < text.length; i++) key('Backspace');
        type('1200');
        key('Enter');
        // Položený bod číslo smaže.
        expect(s.typed.len, text).toBe('');
        expect(bad(), text).toHaveLength(1);
      }
    });
});

describe(`${T}: klik myší s číslem, které délkou být nemůže (51-2b)`, () => {
  for (const tool of TOOLS)
    it(`${T}: ${tool} – klik po 0, −500 nebo „12,“ nic nepoloží, řekne proč a číslo nechá k opravě`, () => {
      for (const text of ['0', '-500', '12,']) {
        const { s, click, move, type, key, bad } = toolBench();
        beamPlaceDefaults(s).method = 'line';
        s.setTool(tool);
        const before = s.model;
        click(0, 0);
        move(3000, 0);
        type(text);
        click(3000, 0);
        expect(s.model, text).toBe(before);
        expect(s.typed.len, text).toBe(text);
        expect(bad(), text).toEqual([expect.stringContaining(`„${text}“`)]);
        for (let i = 0; i < text.length; i++) key('Backspace');
        type('1200');
        click(3000, 0);
        expect(s.typed.len, text).toBe('');
        expect(bad(), text).toHaveLength(1);
      }
    });

  it(`${T}: každý nástroj, do kterého se píše číslo, řekne službě, jaká čísla bere (typedFields)`, () => {
    const dirs = ['tools', 'tools/commands', 'section'].map((d) => `apps/web/src/interaction/${d}`);
    const files = dirs.flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`));
    const bad = files
      .filter((f) => /(-tool|\/base)\.ts$/.test(f))
      .map((f) => [f, readFileSync(f, 'utf8')] as const)
      .filter(([, text]) => text.includes('editTyped(') && !text.includes('typedFields'));
    expect(bad.map(([f]) => f)).toEqual([]);
  });

  it(`${T}: stěna – klik s platným číslem dál položí napsanou délku, bez čísla délku podle myši`, () => {
    const { s, click, move, type, walls } = toolBench();
    s.setTool('wall');
    click(0, 0);
    move(3000, 0);
    type('1200');
    click(3000, 0);
    click(1200, 2000);
    expect(walls().map(ends)).toEqual([
      [0, 0, 1200, 0],
      [1200, 0, 1200, 2000],
    ]);
  });

  it(`${T}: obdélník desky, přesun a schodiště – klik s „12,“ nic neudělá`, () => {
    for (const tool of ['slab', 'move', 'stair', 'rect'] as const) {
      const { s, click, move, type, wall, bad } = toolBench();
      s.slab.method = 'rect';
      s.selection.only('wallIds', [wall({ x: 0, y: 4000 }, { x: 4000, y: 4000 })]);
      s.setTool(tool);
      const before = s.model;
      click(0, 0);
      move(3000, 2000);
      type('12,');
      click(3000, 2000);
      expect(s.model, tool).toBe(before);
      expect(s.typed.len, tool).toBe('12,');
      expect(bad(), tool).toEqual([expect.stringContaining('„12,“')]);
    }
  });
});

describe(`${T}: nedopsané číslo v příkazech a schodišti`, () => {
  it(`${T}: přesun – Enter po „12,“ výběr neposune podle myši; −500 posune proti směru čáry`, () => {
    const { s, click, move, type, key, wall, bad, walls } = toolBench();
    s.selection.only('wallIds', [wall({ x: 0, y: 0 }, { x: 4000, y: 0 })]);
    s.setTool('move');
    const before = s.model;
    click(0, 3000);
    move(2000, 3000);
    type('12,');
    key('Enter');
    expect(s.model).toBe(before);
    expect(bad()).toEqual([expect.stringContaining('„12,“')]);
    for (let i = 0; i < 3; i++) key('Backspace');
    type('-500');
    key('Enter');
    expect(ends(walls()[0])).toEqual([-500, 0, 3500, 0]);
    expect(s.tool.id).toBe('select');
  });

  it(`${T}: schodiště – Enter po délce ramene 0 schodiště podle myši nezaloží`, () => {
    const { s, click, move, type, key, bad } = toolBench();
    s.setTool('stair');
    const before = s.model;
    click(0, 0);
    move(3000, 0);
    type('0');
    key('Enter');
    expect(s.model).toBe(before);
    expect(bad()).toHaveLength(1);
  });
});
