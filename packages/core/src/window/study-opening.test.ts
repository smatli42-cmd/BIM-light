// Pokyn uživatele 2026-12-11 (přes koordinátora): Studie kreslí v pohledu všechny značky otevírání jako
// Projekt; „jen hlavní směr“ je volba položky window.viewOpening ve stylu (STAV-okna-dvere 43).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';

const K = 'STAV-okna-dvere 43 (pokyn uživatele 2026-12-11)';

function setup() {
  const f = fixture();
  const w = f.line(vec(0, 0), vec(6000, 0));
  const [o] = f.run('window.place', { wallId: w, template: 'okno-1k', offset: 2000, openSide: 'ref' });
  const [s] = f.run('section.create', { start: vec(7000, 3000), end: vec(-1000, 3000) });
  const style = (n: string) => Object.values(f.model.display.styles).find((x) => x.name === n)!.id;
  const count = (styleName: string) => {
    f.run('section.update', { sectionId: s as string, styleId: style(styleName) });
    return drawSection(f.model, s as string).primitives.filter(
      (p) => p.source.elementId === o && p.kind === 'line' && p.source.role === 'otvírání',
    ).length;
  };
  return { f, count, style };
}

describe(`${K}: značky otevírání ve Studii`, () => {
  it(`${K}: otvíravě-sklopné okno ve Studii má otvíravou i sklopnou značku jako v Projektu`, () => {
    const { count } = setup();
    const project = count('Projekt');
    expect(project).toBeGreaterThan(0);
    expect(count('Studie')).toBe(project);
  });

  it(`${K}: volba „jen hlavní směr“ ve stylu nechá jen otvíravou značku`, () => {
    const { f, count, style } = setup();
    const all = count('Studie');
    f.run('display.setItems', {
      styleId: style('Studie'),
      items: { 'window.viewOpening': { options: { mainOnly: true } } },
    });
    expect(count('Studie')).toBe(all / 2);
  });
});
