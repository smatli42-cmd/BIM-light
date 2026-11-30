import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '@bim-light/core';
import { EDITS, PALETTE } from '../ui/layout/tool-defs.ts';
import { KEY_TABLE, keyLabel, SHIFT_TOOL_KEYS, TOOL_KEYS, toolShortcut } from './key-table.ts';

const T = 'návrh-nápovědy N1';
const r = createCoreRegistry();

describe(`${T}: jedna tabulka kláves`, () => {
  it(`${T}: žádná klávesa dvakrát ve stejném kontextu; „Celá aplikace“ nekoliduje s ničím`, () => {
    const seen = new Map<string, string>();
    const global = new Set(KEY_TABLE.filter((e) => e.context === 'Celá aplikace').map((e) => e.keys));
    for (const e of KEY_TABLE) {
      const id = `${e.context}|${e.keys}`;
      expect(
        seen.get(id),
        `${e.keys} v kontextu ${e.context}: ${seen.get(id)} × ${e.action}`,
      ).toBeUndefined();
      seen.set(id, e.action);
      if (e.context !== 'Celá aplikace')
        expect(global.has(e.keys), `${e.keys} koliduje s celou aplikací`).toBe(false);
    }
  });

  it(`${T}: každá zkratka z registru příkazů je v tabulce`, () => {
    const keys = new Set(KEY_TABLE.map((e) => e.keys));
    for (const c of r.list())
      if (c.shortcut) expect(keys.has(c.shortcut), `${c.name}: ${c.shortcut}`).toBe(true);
  });

  it(`${T}: klávesa u příkazu v tabulce = zkratka v registru`, () => {
    for (const e of KEY_TABLE) {
      if (!e.command) continue;
      const def = r.get(e.command);
      expect(def, `${e.command} v registru`).toBeDefined();
      if (def?.shortcut) expect(e.keys, e.command).toBe(def.shortcut);
    }
  });

  it(`${T}: zkratky nástrojů se odvozují z tabulky (W stěna, Shift+O okno, Esc výběr)`, () => {
    expect(TOOL_KEYS['w']).toBe('wall');
    expect(TOOL_KEYS['o']).toBe('opening');
    expect(SHIFT_TOOL_KEYS['o']).toBe('window');
    expect(SHIFT_TOOL_KEYS['e']).toBe('extend');
    expect(Object.keys(TOOL_KEYS).length).toBeGreaterThanOrEqual(20);
    expect(keyLabel(toolShortcut('select') ?? '')).toBe('Esc');
  });

  it(`${T}: nástroj s klávesou v tabulce je v paletě nebo liště příkazů (nebo je to metoda stěny)`, () => {
    const tools = new Set([...PALETTE, ...EDITS].flat().flatMap((d) => [d.tool, ...(d.also ?? [])]));
    for (const e of KEY_TABLE) if (e.tool) expect(tools.has(e.tool), e.tool).toBe(true);
  });

  it(`${T}: zobrazení kláves česky`, () => {
    expect(keyLabel('Space')).toBe('Mezerník');
    expect(keyLabel('Ctrl+Shift+G')).toBe('Ctrl+Shift+G');
    expect(keyLabel('Ctrl++')).toBe('Ctrl++');
    expect(keyLabel('Delete')).toBe('Del');
  });
});
