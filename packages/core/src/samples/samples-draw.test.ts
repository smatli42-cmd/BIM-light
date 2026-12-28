// Revize 45-1: každá ukázka se nejen postaví, ale i vykreslí – všechny půdorysy, všechny ruční řezy a pohledy
// i automatické pohledy kolem budovy. Ukázky jsou to, na co uživatel po každém kroku kliká; pohled, který
// spadne při kreslení (47-1), musí chytit test jádra, ne až uživatel.
import { describe, expect, it } from 'vitest';
import type { Drawing } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { buildSample, SAMPLES } from './index.ts';

/** Vykreslí vše, co jde v ukázce otevřít z Obsahu; vrátí kresby, které spadly nebo něco vynechaly. */
function drawAll(m: Model): { drawn: number; problems: string[] } {
  const problems: string[] = [];
  let drawn = 0;
  const attempt = (what: string, draw: () => Drawing) => {
    drawn++;
    try {
      // Revize 34-1: vadný prvek kresbu neshodí, jen se přeskočí – v ukázce nesmí být ani ten.
      const skipped = draw().skipped ?? [];
      if (skipped.length) problems.push(`${what}: nevykreslené prvky ${JSON.stringify(skipped)}`);
    } catch (e) {
      problems.push(`${what}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  for (const v of Object.values(m.views)) attempt(`půdorys „${v.name}“`, () => drawView(m, v.id));
  for (const s of Object.values(m.sections ?? {}))
    attempt(`${s.kind === 'section' ? 'řez' : 'pohled'} „${s.name}“`, () => drawSection(m, s.id));
  return { drawn, problems };
}

describe('revize 45-1: každá ukázka se vykreslí (půdorysy, řezy, pohledy)', () => {
  for (const s of SAMPLES)
    it(
      `revize 45-1: ukázka „${s.key}“ se vykreslí bez chyby a bez vynechaných prvků`,
      () => {
        const r = drawAll(buildSample(s, sequentialIds()));
        expect(r.drawn).toBeGreaterThan(0);
        expect(r.problems).toEqual([]);
      },
      // Ukázkové domy: stavba ~2,5 s + kresba 7 půdorysů a 13 řezů / pohledů ~1,9 s (bez zátěže 4,4 s); při
      // souběžných bězích přes 20 s – vlastní limit, ať nepadá pod zátěží. Dům staví i ukázky jiných názvů
      // (export-pdf, 3d-na-vykrese), proto platí pro všechny.
      60_000,
    );
});
