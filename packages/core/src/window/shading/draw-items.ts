// Položky kresby venkovního stínění (návrh venkovních žaluzií, Kresba): kastlík, žaluzie a vodicí lišty zvlášť, aby
// je styl pohledu uměl skrýt nebo přepsat. V hrubé podrobnosti se nekreslí nic.
import { FROM } from '../../style/items/types.ts';
import type { FillPrefix } from '../fill-items.ts';

export function shadingItems<P extends FillPrefix>(p: P, group: string, noun: string) {
  const common = { kind: 'opening', group, line: 'projection', defaults: FROM.medium } as const;
  return [
    {
      ...common,
      key: `${p}.shadingPlan` as const,
      label: 'Kastlík stínění v půdorysu',
      description:
        `Půdorys: obrys kastlíku venkovní žaluzie ${noun} nad rovinou řezu a zkratka VŽ (žaluzie), ` +
        'VR (roleta), VS (screen).',
      views: ['plan'],
      line: 'above',
      options: {
        mark: { label: 'Zkratka', description: 'Zkratka druhu stínění u kastlíku.', type: 'boolean' },
      },
      defaults: {
        coarse: { visible: false, options: { mark: true } },
        // Kastlík je úzký: silná čára „nad rovinou řezu“ by ho v půdorysu slila.
        medium: { visible: true, pen: 3, options: { mark: true } },
        fine: { visible: true, pen: 3, options: { mark: true } },
      },
    },
    {
      ...common,
      key: `${p}.shadingBox` as const,
      label: 'Kastlík stínění',
      description:
        `Řez: desky kastlíku venkovní žaluzie ${noun}; pohled a fasáda: jen přiznaný kastlík. Skrytý kastlík ` +
        'se jen nekreslí, výřez v izolaci zůstane (patří stavbě).',
      views: ['section', 'elevation'],
      quick: true,
    },
    {
      ...common,
      key: `${p}.shadingBlind` as const,
      label: 'Venkovní žaluzie',
      description:
        `Řez: svazek lamel, nosič a spuštěné lamely žaluzie ${noun}; půdorys, pohled a fasáda: žaluzie ` +
        'spuštěná podle nastaveného stažení.',
      views: ['plan', 'section', 'elevation'],
      quick: true,
    },
    {
      ...common,
      key: `${p}.shadingRails` as const,
      label: 'Vodicí lišty stínění',
      description: `Vodicí lišty nebo lanka žaluzie ${noun} na ostění v půdorysu, řezu a pohledu.`,
      views: ['plan', 'section', 'elevation'],
    },
  ] as const;
}
