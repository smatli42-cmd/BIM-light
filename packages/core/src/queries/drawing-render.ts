// Dotaz drawing.render (navrh-schodiste-2 část 3, etapa K0): obrázek schodiště pro AI jako SVG – půdorys ve výřezu
// se všemi čísly stupňů nebo řez v ose prvního ramene, s hlavními kótami. Most k AI (packages/mcp) z SVG udělá
// PNG. Obrázek je druhá kontrola: čísla dává stair.check, tvar se pozná z obrázku.
import { renderStair, type RenderKind } from '../ai-render/stair-render.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';

interface Params {
  stairId: string;
  kind?: RenderKind;
  margin?: number;
  width?: number;
  scale?: number;
}

export const drawingRender = defineQuery<Params, unknown>({
  name: 'drawing.render',
  label: 'Obrázek schodiště',
  description:
    'Obrázek schodiště stairId pro kontrolu tvaru: kind plan = půdorys podlaží ve výřezu kolem schodiště se ' +
    'všemi čísly stupňů, délkou a šířkou (výchozí), section = řez v ose prvního ramene s výškou H. Kresba je ' +
    'stejná jako na webu (pera, typy čar, značka podle ČSN). margin = okraj výřezu (mm, výchozí 1000), width ' +
    '= šířka obrázku v px (výchozí 1200), scale = měřítko (výchozí 50). Vrací svg, width, height, caption ' +
    '(souhrn slovy). Počty a milimetry ber z stair.get / stair.check, obrázek slouží k poznání tvaru.',
  group: 'Schodiště',
  params: S.object(
    {
      stairId: S.id,
      kind: S.enumOf(['plan', 'section'], 'plan = půdorys (výchozí), section = řez'),
      margin: S.number('okraj výřezu kolem schodiště (mm), výchozí 1000', { minimum: 0, maximum: 10000 }),
      width: S.number('šířka obrázku v px, výchozí 1200', { minimum: 200, maximum: 4000 }),
      scale: S.number('měřítko (jmenovatel), výchozí 50', { minimum: 10, maximum: 500 }),
    },
    ['stairId'],
  ),
  examples: [
    { stairId: 'STAIR_ID' },
    { stairId: 'STAIR_ID', kind: 'section' },
    { stairId: 'STAIR_ID', kind: 'plan', margin: 2500, width: 1600 },
  ],
  run(m, p) {
    const r = renderStair(m, {
      stairId: p.stairId,
      kind: p.kind ?? 'plan',
      margin: p.margin ?? 1000,
      widthPx: p.width ?? 1200,
      scale: p.scale ?? 50,
    });
    return typeof r === 'string' ? fail(m.stairs?.[p.stairId] ? 'invalid' : 'not-found', r) : r;
  },
});
