// AI scénář volby Skryté hrany (katalog-pohledy-styly-zobrazeni, Otevřené: režim „skryté hrany“; základy 6, 15):
// AI zjistí stav, vypne zakryté hrany ve všech stylech, jeden řez vrátí místně na čárkovaně a vše vrátí
// na výchozí – stejným příkazem, jaký pošle přepínač okna Nastavení zobrazení.
import { describe, expect, it } from 'vitest';
import { start } from './scenario-helpers.ts';

interface Summary {
  all: string;
  styles: { id: string; name: string; state: string }[];
  keys: string[];
}

const K = 'katalog-pohledy-styly-zobrazeni / skryté hrany (AI)';

describe(K, () => {
  it(`${K}: dotaz, nekreslit všude, místně čárkovaně v řezu, návrat na výchozí`, () => {
    const c = start();
    const summary = () => c.ai.call<Summary>('display.hiddenEdges', {});
    expect(summary().all).toBe('dashed');
    expect(summary().keys).toContain('cabinet.viewHidden');

    c.ai.call('display.setHiddenEdges', { allStyles: true, mode: 'off' });
    expect(summary().all).toBe('off');
    expect(summary().styles.every((s) => s.state === 'off')).toBe(true);

    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 0, y: -1000 },
      end: { x: 2000, y: -1000 },
      direction: 'left',
      kind: 'elevation',
    });
    c.ai.call('display.setHiddenEdges', { viewId: sectionId, mode: 'dashed' });
    expect(c.ai.call<{ state: string }>('display.hiddenEdges', { viewId: sectionId }).state).toBe('dashed');

    c.ai.call('display.setHiddenEdges', { allStyles: true, mode: null });
    expect(summary().all).toBe('dashed');
  });
});
