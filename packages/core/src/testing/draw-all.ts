// Revize 45-1: každá ukázka se nejen postaví, ale i vykreslí – všechny půdorysy, všechny ruční řezy a pohledy
// i automatické pohledy kolem budovy. Ukázky jsou to, na co uživatel po každém kroku kliká; pohled, který
// spadne při kreslení (47-1), musí chytit test jádra, ne až uživatel.
// Testy jsou po dílech v samples/samples-draw-<k>.test.ts.
import type { Drawing } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { SAMPLES } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawView } from '../view/draw-view.ts';
import { samplePart } from './sample-part.ts';

export const DRAW_PARTS = 4;
export const drawPart = (part: number) => samplePart(SAMPLES, part, DRAW_PARTS);

/** Vykreslí vše, co jde v ukázce otevřít z Obsahu; vrátí kresby, které spadly nebo něco vynechaly. */
export function drawAll(m: Model): { drawn: number; problems: string[] } {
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
