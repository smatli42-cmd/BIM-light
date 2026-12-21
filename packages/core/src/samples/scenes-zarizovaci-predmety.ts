// Testovací scéna „zařizovací předměty“ (docs/navrh-znacky-2d.md kap. 13, etapa Z3): koupelna s umyvadlem,
// WC a vanou, řez přes umyvadlo a WC s čerchovanou osou odpadu, vlastní značka typu WC. Vymyšlené rozměry.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const SANITARY_SCENE: Sample = {
  key: 'zarizovaci-predmety',
  title: 'Zařizovací předměty – umyvadlo, WC a vana, osa odpadu v řezu, značka typu v Editoru 2D',
  kind: 'scena',
  date: '2026-12-21',
  description:
    'Koupelna 3000 × 2400 s umyvadlem, WC a vanou. Zkus: Řez přes umyvadlo a WC kreslí čerchovanou osu ' +
    'odpadu ve výšce z parametru Odpad (změň ho v info boxu – osa se posune); nástroj Předmět má šablony ' +
    've skupinách Nábytek / Zařizovací předměty / Doplňky a spotřebiče; klikni na WC › Upravit v Editoru 2D ' +
    '(typ WC má vlastní značku, Obnovit generovanou ji vrátí); Výkazy › Zařizovací předměty.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(3000, 0), vec(3000, 2400), vec(0, 2400)],
      closed: true,
    });
    // Body = střed zadní hrany na líci stěny (Zdivo 300 ⇒ vnitřní líc 300 od osy obrysu).
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });
    c.run('item.place', { template: 'washbasin', ...at(700, 2100) });
    const [wc] = c.run('item.place', { template: 'wc', ...at(1700, 2100) });
    c.run('item.place', { template: 'bathtub', ...at(2700, 1200), rotation: 270 });
    const typeId = c.model.items?.[wc ?? '']?.typeId;
    if (typeId) {
      const [blockId] = c.run('itemType.editSymbol', { typeId, detail: 'medium' });
      c.run('draft.create', {
        blockId,
        shape: { kind: 'circle', center: vec(0, -400), radius: 120 },
      });
      c.run('itemType.applySymbol', { typeId, detail: 'medium' });
    }
    c.run('section.create', {
      start: vec(200, 1800),
      end: vec(2200, 1800),
      direction: 'left',
      kind: 'section',
      name: 'Řez přes umyvadlo a WC',
    });
  },
};
