// Dotaz drawing.render (navrh-schodiste-2 část 3, etapa K0): obrázek schodiště pro AI jako SVG – půdorys ve výřezu
// se všemi čísly stupňů nebo řez v ose prvního ramene, s hlavními kótami. Most k AI (packages/mcp) z SVG udělá
// PNG. Obrázek je druhá kontrola: čísla dává stair.check, tvar se pozná z obrázku.
// Rozšíření 2026-12-17: viewId = libovolný pohled projektu (půdorys, řez / pohled, výkres místnosti, výkaz /
// legenda), hlavně pohledy výkresu kusu nábytku (pieceDrawing.create).
import { renderStair, type RenderKind } from '../ai-render/stair-render.ts';
import { renderSource } from '../ai-render/view-render.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';

interface Params {
  stairId?: string;
  viewId?: string;
  path?: string;
  overwrite?: boolean;
  kind?: RenderKind;
  margin?: number;
  width?: number;
  scale?: number;
}

export const drawingRender = defineQuery<Params, unknown>({
  name: 'drawing.render',
  label: 'Obrázek pohledu nebo schodiště',
  description:
    'Obrázek pro kontrolu tvaru. viewId = libovolný pohled projektu: půdorys podlaží (views), řez / pohled ' +
    '(sections), výkres místnosti, výkaz / legenda (schedules), 3D pohled (view3d.list; čárová kresba z uložené ' +
    'kamery) – např. pohledy výkresu kusu ' +
    '(pieceDrawing.create, id vrátí pieceDrawing.list); kresba jako na výkresovém listu, výřez pohledu nebo celá kresba s okrajem margin ' +
    '(mm na papíře, výchozí 10); viewId má přednost před stairId, kind a scale platí jen pro schodiště. path = ' +
    'úplná cesta souboru .png nebo .svg, kam most MCP obrázek uloží (existující soubor, který nevznikl v tomto okně, jen s overwrite: true). ' +
    'Jinak schodiště stairId: kind plan = půdorys podlaží ve výřezu kolem schodiště se ' +
    'všemi čísly stupňů, délkou a šířkou (výchozí), section = řez v ose prvního ramene s výškou H. Kresba je ' +
    'stejná jako na webu (pera, typy čar, značka podle ČSN). margin = okraj výřezu (mm, výchozí 1000), width ' +
    '= šířka obrázku v px (výchozí 1200), scale = měřítko (výchozí 50). Vrací svg, width, height, caption ' +
    '(souhrn slovy). Počty a milimetry ber z stair.get / stair.check, obrázek slouží k poznání tvaru.',
  group: 'Schodiště',
  params: S.object(
    {
      stairId: S.id,
      viewId: {
        type: 'string',
        description: 'GlobalId pohledu, řezu, výkresu místnosti, výkazu nebo 3D pohledu',
      },
      path: { type: 'string', description: 'jen most MCP: úplná cesta .png / .svg pro uložení obrázku' },
      overwrite: { type: 'boolean', description: 'jen most MCP: přepsat existující cizí obrázek' },
      kind: S.enumOf(['plan', 'section'], 'plan = půdorys (výchozí), section = řez'),
      margin: S.number('okraj: u schodiště mm modelu (výchozí 1000), u viewId mm papíru (výchozí 10)', {
        minimum: 0,
        maximum: 10000,
      }),
      width: S.number('šířka obrázku v px, výchozí 1200', { minimum: 200, maximum: 4000 }),
      scale: S.number('měřítko (jmenovatel), výchozí 50', { minimum: 10, maximum: 500 }),
    },
    [],
  ),
  examples: [
    { viewId: 'VIEW_ID' },
    { viewId: 'SECTION_ID', width: 1600, path: 'D:/projekty/pult-pohled-A.png' },
    { stairId: 'STAIR_ID' },
    { stairId: 'STAIR_ID', kind: 'section' },
    { stairId: 'STAIR_ID', kind: 'plan', margin: 2500, width: 1600 },
  ],
  run(m, p) {
    if (p.viewId) {
      const v = renderSource(m, { viewId: p.viewId, marginMm: p.margin ?? 10, widthPx: p.width ?? 1200 });
      return 'code' in v ? fail(v.code, v.message) : v;
    }
    if (!p.stairId) return fail('invalid', 'Zadej viewId (pohled, řez, výkaz) nebo stairId (schodiště)');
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
