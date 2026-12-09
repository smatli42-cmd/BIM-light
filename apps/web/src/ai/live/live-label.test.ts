// Výběr mostu při víc oknech Claude Code (navrh-most-nazivo část 2; připomínka uživatele 2026-12-09: „jak poznám,
// který mám připojit“): tlačítko ukáže složku okna, čas spuštění a nejnovější most.
import { describe, expect, it } from 'vitest';
import { bridgeLabel, callingFirst, newestPort, onlyCaller, startedLabel } from './live-label.ts';

const P = 'navrh-most-nazivo';
const now = new Date(2026, 11, 9, 11, 0);
const at = (h: number, m: number, day = 9) => new Date(2026, 11, day, h, m).toISOString();

describe(`${P} / část 2: výběr mostu`, () => {
  it(`${P} / část 2: tlačítko mostu ukáže složku, čas spuštění, nejnovější a port`, () => {
    const f = { port: 17323, client: 'claude-code', folder: 'BIM-light', startedAt: at(10, 42) };
    expect(bridgeLabel(f, true, now)).toBe('Claude Code · BIM-light · od 10:42 · nejnovější · port 17323');
    expect(bridgeLabel(f, false, now)).toBe('Claude Code · BIM-light · od 10:42 · port 17323');
    // Starší most složku a čas neposílá – zůstane jen port.
    expect(bridgeLabel({ port: 17321, client: 'claude-code' }, false, now)).toBe('Claude Code · port 17321');
  });

  it(`${P} / část 2: čas jiného dne s datem; nejnovější jen když čas znají všechny (aspoň dva) mosty`, () => {
    expect(startedLabel(at(9, 5), now)).toBe('9:05');
    expect(startedLabel(at(18, 30, 8), now)).toBe('8. 12. 18:30');
    expect(startedLabel('nesmysl', now)).toBe('');
    const a = { port: 17321, client: 'claude-code', startedAt: at(8, 0) };
    const b = { port: 17322, client: 'claude-code', startedAt: at(10, 30) };
    const old = { port: 17323, client: 'claude-code' };
    expect(newestPort([a, b])).toBe(17322);
    // Starší most bez času mohl běžet později – „nejnovější“ se pak neukáže vůbec.
    expect(newestPort([a, b, old])).toBeNull();
    expect(newestPort([a])).toBeNull();
  });

  it(`${P} / výběr mostu: volající most („volá vás“) je první; jediný volající = připojit rovnou`, () => {
    const a = { port: 17321, client: 'claude-code' };
    const b = { port: 17322, client: 'claude-code', folder: 'BIM-light', calling: true };
    const c = { port: 17323, client: 'claude-code', folder: 'BIM-light' };
    expect(bridgeLabel(b, false, now)).toBe('Claude Code · BIM-light · port 17322 · volá vás');
    expect(callingFirst([a, b, c]).map((f) => f.port)).toEqual([17322, 17321, 17323]);
    expect(onlyCaller([a, b, c])).toBe(17322);
    expect(onlyCaller([a, c])).toBeNull();
    expect(onlyCaller([a, b, { ...c, calling: true }])).toBeNull();
  });
});
