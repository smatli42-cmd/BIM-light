// Kontrola výchozího nastavení nástroje Schodiště (revize 65-2): počítá se jen při změně nastavení nebo
// modelu, ne při každém překreslení info boxu; po změně musí odpovídat novému stavu.
import { allStairs, allWalls, workCounts, workSince } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { stairDefaults } from '../../session/stair-defaults.ts';
import { houseSession } from '../../testing/house-session.ts';
import { toolBench } from '../../testing/tool-bench.ts';
import { storeyRise, toolChecks } from './tool-checks.ts';

describe('revize 65-2: kontrola výchozího nastavení schodiště', { timeout: 60_000 }, () => {
  it('revize 65-2 / c: opakované vykreslení se stejným nastavením nic nepočítá', () => {
    const s = houseSession();
    const first = toolChecks(s);
    expect(first.checks?.length).toBeGreaterThan(0);
    const before = workCounts();
    for (let i = 0; i < 20; i++) expect(toolChecks(s)).toBe(first);
    expect(workSince(before).preview).toBe(0);
  });

  it('revize 65-2 / a, b: změna nastavení nástroje a změna modelu dají novou kontrolu', () => {
    const s = houseSession();
    const first = toolChecks(s);
    const d = stairDefaults(s);
    Object.assign(d, { width: d.width + 200 });
    const wider = toolChecks(s);
    expect(wider).not.toBe(first);
    Object.assign(d, { width: d.width - 200 });
    expect(toolChecks(s)).toBe(first);
    // Změna modelu (příkaz) = nový zkušební model i kontrola; Zpět vrátí původní.
    const wall = allWalls(s.model).find((w) => w.storeyId === s.storeyId)!.id;
    s.run('selection.delete', { wallIds: [wall] });
    const after = toolChecks(s);
    expect(after).not.toBe(first);
    expect(after.label).toBe(first.label);
    s.editor.undo();
    expect(toolChecks(s).label).toBe(first.label);
  });
});

it('revize 2026-12-24 (RS-30): prázdná celková výška ukazuje podlaží schodiště, ne otevřené podlaží', () => {
  const s = houseSession();
  const st = allStairs(s.model)[0]!;
  const other = Object.values(s.model.storeys).find((x) => x.id !== st.storeyId)!;
  const model = { ...s.model, storeys: { ...s.model.storeys, [other.id]: { ...other, height: 2222 } } };
  expect(storeyRise({ model, storeyId: other.id })).toBe(2222);
  expect(storeyRise({ model, storeyId: other.id }, st)).toBe(model.storeys[st.storeyId]?.height);
});

it('zkušební stavby 6-4: nenakreslené schodiště nehlásí střet se stěnou, která prochází počátkem', () => {
  const b = toolBench();
  b.wall({ x: -3000, y: 1000 }, { x: 3000, y: 1000 });
  b.wall({ x: 1000, y: -3000 }, { x: 1000, y: 3000 });
  const { checks } = toolChecks(b.s);
  expect(checks?.length).toBeGreaterThan(3);
  expect(checks?.filter((c) => ['clash', 'door', 'wall', 'floors'].includes(c.key))).toEqual([]);
});
