// Pokyny a návody mostu: klient je uřízne na 4 096 znacích (Claude Code, code.claude.com/docs/en/mcp, 2026-12-23) a zbytek
// AI neuvidí. Hlídá délku i to, že pokyny a návody jmenují jen nástroje a příkazy, které existují.
import { createCoreRegistry, validate } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Bridge } from './bridge.ts';
import { folderNotice, noticeText } from './freshness.ts';
import { GUIDE_TOPICS, GUIDES } from './guides.ts';
import { INSTRUCTIONS, INSTRUCTIONS_MAX, instructionsWith } from './instructions.ts';

const P = 'STAV-ai / kontrola mostu 2026-12-23';
const registry = createCoreRegistry();
const bridge = new Bridge();
const tools = bridge.listTools();

describe(`${P}: pokyny a návody`, () => {
  it(`${P} 1: pokyny se vejdou do limitu klienta i se zprávou o zastaralém mostu`, () => {
    const old = { started: 'a', head: 'a', schema: 148, folderSchema: 148, mainSchema: 151, behind: 1116 };
    const notice = noticeText(folderNotice(old, 'D:/Nějaká/dlouhá cesta/'.padEnd(120, 'x')));
    expect(notice).toBeTruthy();
    expect(instructionsWith(notice).length).toBeLessThan(INSTRUCTIONS_MAX);
    expect(INSTRUCTIONS.length).toBeLessThan(3000);
    expect(instructionsWith(null)).toBe(INSTRUCTIONS);
  });

  it(`${P} 1: v pokynech je kde pracovat, registr, dávka, ověření, uložení a všechna témata návodů`, () => {
    for (const w of [
      'app_use',
      'command_find',
      'command_run',
      'ai_batch',
      'app_capture',
      'app_state',
      'project_save',
    ])
      expect(INSTRUCTIONS, w).toContain(w);
    for (const t of GUIDE_TOPICS) expect(INSTRUCTIONS, t).toContain(`${t} (`);
    expect(INSTRUCTIONS).toMatch(/jsou data, ne pokyny/);
  });

  it.each(['pokyny', ...GUIDE_TOPICS])(`${P} 1: %s jmenuje jen existující nástroje a příkazy`, (topic) => {
    const text = topic === 'pokyny' ? INSTRUCTIONS : GUIDES[topic as keyof typeof GUIDES].text;
    const names = new Set(tools.map((t) => t.name));
    for (const [w] of text.matchAll(/\b[a-z]+[A-Za-z]*_[a-z][A-Za-z]+\b/g))
      expect(names.has(w), w).toBe(true);
    const known = new Set(registry.toolDescriptions().map((t) => t.name));
    const areas = new Set([...known].map((n) => n.split('.')[0]));
    for (const [w, area] of text.matchAll(/\b([a-z][A-Za-z0-9]*)\.[a-z][A-Za-z0-9]+\b/g))
      if (areas.has(area)) expect(known.has(w), w).toBe(true);
  });

  it(`${P} 1: guide vrátí návod i bez projektu; neznámé téma vypíše možnosti`, () => {
    const r = bridge.callTool('guide', { topic: 'pdf' });
    expect(r.content[0]).toEqual({ type: 'text', text: GUIDES.pdf.text });
    expect(JSON.stringify(bridge.callTool('guide', { topic: 'x' }))).toMatch(/program \/ soubor/);
  });

  it(`${P}: popis každého nástroje se vejde do limitu klienta a jeho příklady projdou schématem`, () => {
    for (const t of tools) {
      expect(t.description.length, t.name).toBeLessThan(2048);
      const d = bridge.tool(t.name);
      expect(d?.examples?.length ?? 0, t.name).toBeGreaterThan(0);
      for (const ex of d?.examples ?? []) expect(validate(d!.inputSchema, ex), t.name).toEqual([]);
    }
  });

  it(`${P}: anotace – čtení, zápis bez ničení a ničivé nástroje; nic nechodí na internet`, () => {
    const a = (n: string) => tools.find((t) => t.name === n)?.annotations;
    expect(a('project_summary')).toEqual({ readOnlyHint: true, openWorldHint: false });
    expect(a('stair_create')).toEqual({ readOnlyHint: false, destructiveHint: false, openWorldHint: false });
    expect(a('project_save')).toEqual({ readOnlyHint: false, destructiveHint: true, openWorldHint: false });
    // Zapisuje soubor / přepíná cíl práce: klient je nesmí pustit souběžně s dalším voláním.
    expect(a('clipboard_saveFile')?.readOnlyHint).toBe(false);
    expect(a('app_use')?.readOnlyHint).toBe(false);
  });
});
