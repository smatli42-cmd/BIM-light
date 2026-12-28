// Věty nástroje Zařizovací předmět podle makety: stavový řádek a pole s mírou na osu v panelu.
import { axisValue, formatLength, stopName, type Model, type Wall } from '@bim-light/core';
import type { FixtureNow } from '../interaction/tools/fixture-tool.ts';
import type { FrontNow } from '../interaction/tools/front-place.ts';
import { fixtureName } from './fixtures.ts';

const TURNED: Readonly<Record<string, string>> = {
  washbasin: 'Umyvadlo se samo otočilo',
  wc: 'WC se samo otočilo',
  wcWall: 'WC se samo otočilo',
  washbasinDouble: 'Umyvadlo se samo otočilo',
  bidetWall: 'Bidet se sám otočil',
  bidet: 'Bidet se sám otočil',
  bathtub: 'Vana se sama otočila',
  bathtubFree: 'Vana se sama otočila',
  bathtubCorner: 'Vana se sama otočila',
  radiator: 'Radiátor se sám otočil',
  towelRadiator: 'Žebřík se sám otočil',
  washer: 'Pračka se sama otočila',
  dryer: 'Sušička se sama otočila',
  slopSink: 'Výlevka se sama otočila',
  shower: 'Sprcha se sama otočila',
  showerTray: 'Sprcha se sama otočila',
  showerScreen: 'Zástěna se sama otočila',
  tapWall: 'Baterie se sama otočila',
  tapConcealed: 'Baterie se sama otočila',
};

export function fixtureHint(m: Model, template: string | null, now: FixtureNow | null): string {
  if (!template) return 'Vyberte druh předmětu vlevo.';
  const name = fixtureName(m, template);
  if (!now) return `${name}: najeďte ke stěně, napište míru na osu a Enter. Esc zpět na druhy.`;
  const { spot } = now.placed;
  if (!spot) return `${name} stojí volně. Najeďte ke stěně, nebo klikněte. Mezerník otočí.`;
  if (spot.turn) return `${name}: pootočeno Mezerníkem. Napište míru na osu a Enter.`;
  return `${TURNED[template] ?? 'Předmět se sám otočil'} zády ke stěně. Napište míru na osu a Enter.`;
}

export function frontHint(now: FrontNow | null): string {
  if (!now) return 'Předstěna: najeďte ke stěně, vyplní volnou mezeru. Esc zpět na druhy.';
  if (!now.gap) return 'Na této stěně není pro předstěnu volné místo.';
  return `Předstěna vyplní mezeru ${formatLength(now.gap.hi - now.gap.lo)}. Klikněte, nebo Enter.`;
}

/** Výška předstěny nad podlahou; null = ke stropu. */
export const frontHeight = (w: Wall): number | null =>
  w.height.top.kind === 'height' ? w.height.baseOffset + w.height.top.value : null;

/** „předstěna 1 200“ v řádku Stěna u předmětu. */
export function frontName(w: Wall): string {
  const h = frontHeight(w);
  return h === null ? 'předstěna ke stropu' : `předstěna ${formatLength(h)}`;
}

/** „Osa od rohu vlevo: 450“; null = předmět není u stěny. */
export function axisText(m: Model, now: FixtureNow | null, typed: string): string | null {
  const spot = now?.placed.spot;
  if (!now?.stop || !spot) return null;
  return `Osa od ${stopName(m, now.stop)}: ${typed || formatLength(axisValue(now.stop, spot.t))}`;
}
