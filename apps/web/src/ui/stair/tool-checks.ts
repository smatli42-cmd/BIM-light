// Kontroly ČSN schodiště pro info box (katalog-schodiste 47): u vybraného schodiště z modelu, u nástroje
// pro výchozí nastavení – zkušební rovné schodiště v podlaží. Výpočet je z jádra (stairGeometry, stairChecks).
import { allStairs, stairChecks, stairGeometry, stepsLabel, type Model, type Stair } from '@bim-light/core';
import { stairPresetParams } from '../../session/stair-defaults.ts';
import type { Session } from '../../session/session.ts';

/** Výška, kterou má schodiště bez vlastní výšky: podlaží vybraného schodiště, u nového otevřené podlaží. */
export const storeyRise = (s: Pick<Session, 'model' | 'storeyId'>, st?: Stair): number =>
  s.model.storeys[st?.storeyId ?? s.storeyId]?.height ?? 3000;

/** Kontroly a popis schodiště v modelu (null = nejde spočítat). */
export function checksOf(m: Model, st: Stair | undefined) {
  const g = st && stairGeometry(m, st);
  if (!st || !g || typeof g === 'string') return { checks: null, label: typeof g === 'string' ? g : '' };
  return { checks: stairChecks(m, st, g), label: stepsLabel(g.steps.risers, g.steps.riser, g.steps.tread) };
}

/** Kontroly zkušebního schodiště podle zkušebního modelu (ten je pro stejné nastavení tentýž objekt). */
const TOOL_CHECKS = new WeakMap<Model, ReturnType<typeof checksOf>>();

/** Nálezy, které závisí na místě v domě: zkušební schodiště stojí v počátku, ne tam, kam ho uživatel nakreslí. */
const NEEDS_PLACE = new Set(['headroom', 'fit', 'railing', 'wall', 'support', 'clash', 'door', 'floors']);

/**
 * Kontrola pro výchozí nastavení: rovné schodiště v podlaží (bez podchodné výšky a délky čáry). Zkušební
 * příkaz i kontroly se počítají jen při změně nastavení nebo modelu (revize 65-2), ne při každém překreslení.
 */
export function toolChecks(s: Session) {
  const p = stairPresetParams(s, { x: 0, y: 0 }, 0);
  const m = s.editor.preview('stair.createPreset', { ...p, shape: 'straight' });
  if (!m) return { checks: null, label: '' };
  const hit = TOOL_CHECKS.get(m);
  if (hit) return hit;
  const st = allStairs(m).find((x) => !s.model.stairs[x.id]);
  const all = checksOf(m, st);
  const checks = all.checks?.filter((c) => !NEEDS_PLACE.has(c.key)) ?? null;
  const r = { ...all, checks };
  TOOL_CHECKS.set(m, r);
  return r;
}
