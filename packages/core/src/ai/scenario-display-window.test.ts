// AI scénář okna Nastavení zobrazení (návrh nastavení zobrazení 2026-12-08, etapa NZ2; základy 6, 11, 15):
// AI udělá totéž co uživatel v okně – porovná styly s továrními hodnotami podrobnosti, obarví položku ve
// stylu, ověří to na náhledu a u prvku („proč“ jako v info boxu) a vrátí řádek ve všech stylech jedním krokem.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Row {
  key: string;
  visible: boolean;
  color?: string | null;
  modified: boolean;
}
interface Table {
  items: Row[];
}
interface Preview {
  svg: string;
}

describe('AI scénář: okno Nastavení zobrazení (NZ2)', () => {
  it('návrh nastavení zobrazení 4 / 6: podrobnosti, barva položky, náhled, proč u prvku, obnovit řádek ve všech stylech', () => {
    const c = start();
    const { styles } = c.ai.call<{ styles: { id: string; name: string }[] }>('project.info');
    const id = (name: string) => must(styles.find((s) => s.name === name)).id;
    const row = (p: object, key: string) =>
      must(c.ai.call<Table>('display.items', p).items.find((r) => r.key === key));

    // 1. Tovární hodnoty: osa trámu je až v jemné podrobnosti.
    expect(row({ detail: 'medium' }, 'beam.axis').visible).toBe(false);
    expect(row({ detail: 'fine' }, 'beam.axis').visible).toBe(true);

    // 2. „Ve Studii i v Projektu kresli stěny nad řezem červeně“ – barva položky ve dvou stylech.
    for (const name of ['Studie', 'Projekt'])
      c.ai.call('display.setItems', { styleId: id(name), items: { 'wall.above': { color: '#cc0000' } } });
    expect(row({ styleId: id('Studie') }, 'wall.above')).toMatchObject({ color: '#cc0000', modified: true });

    // 3. Náhled skupiny ve stylu ukáže červenou čáru; v Elektru zůstane barva prvku.
    const svg = (styleId: string) =>
      c.ai.call<Preview>('display.preview', { group: 'Stěny', styleId }).svg.toLowerCase();
    expect(svg(id('Studie'))).toContain('#cc0000');
    expect(svg(id('Elektro'))).not.toContain('#cc0000');

    // 4. U konkrétního prvku řekne „proč“ totéž co info box: patro 2, styl.
    const [wallId] = c.ai.call<string[]>('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      points: [
        { x: 0, y: 0 },
        { x: 3000, y: 0 },
      ],
    });
    c.ai.call('wall.setHeight', {
      wallIds: [wallId],
      height: { baseOffset: 1500, top: { kind: 'height', value: 1000 } },
    });
    type G = { items: { key: string; color: string; why: { color: { level: number; source: string } } }[] };
    const g = c.ai.call<G>('element.graphics', { elementId: wallId, viewId: c.viewId });
    const above = must(g.items.find((i) => i.key === 'wall.above'));
    expect(above.color).toBe('#cc0000');
    expect(above.why.color.level).toBe(2);

    // 5. Obnovit řádek ve všech stylech = jeden příkaz (jeden krok Zpět).
    c.ai.call('display.resetItems', { keys: ['wall.above'], allStyles: true });
    for (const name of ['Studie', 'Projekt'])
      expect(row({ styleId: id(name) }, 'wall.above').modified).toBe(false);
    for (const target of [{ styleId: id('Studie') }, { viewId: c.viewId }])
      expect(c.ai.raw('display.resetItems', { ...target, allStyles: true }).ok).toBe(false);
    // allStyles + lineMeanings vrátí i významy čar ve všech stylech.
    c.ai.call('display.setLineMeanings', { styleId: id('Studie'), meanings: { above: { pen: 2 } } });
    c.ai.call('display.resetItems', { allStyles: true, lineMeanings: true });
    type M = { meanings: { key: string; modified: boolean }[] };
    const aboveMeaning = c.ai
      .call<M>('display.items', { styleId: id('Studie') })
      .meanings.find((x) => x.key === 'above');
    expect(aboveMeaning?.modified).toBe(false);
  });
});
