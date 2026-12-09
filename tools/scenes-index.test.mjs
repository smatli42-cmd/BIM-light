// Průzkum postupu 4.3 (méně kolizí): seznam souborů scén se generuje sám ze složky; hlídá, že je aktuální.
import { describe, expect, it } from 'vitest';
import { current, generate, sceneFiles } from './scenes-index.mjs';

describe('průzkum postupu 4.3: seznam scén se sestaví ze složky', () => {
  it('scenes-moduly.gen.ts odpovídá souborům scenes-*.ts (jinak spusť npm run scenes)', () => {
    expect(current(), 'Seznam souborů scén je zastaralý: spusť `npm run scenes`.').toBe(generate());
  });

  it('do seznamu nepatří testy ani generovaný soubor; řádek na soubor', () => {
    const files = sceneFiles();
    expect(files.some((f) => f.endsWith('.test.ts') || f.endsWith('.gen.ts'))).toBe(false);
    expect(generate(['scenes-a.ts', 'scenes-b-c.ts'])).toContain(
      "export * as scenes_b_c from './scenes-b-c.ts';",
    );
  });
});
