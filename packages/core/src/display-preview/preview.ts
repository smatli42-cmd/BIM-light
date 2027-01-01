// Náhled okna Nastavení zobrazení (návrh nastavení zobrazení 4, etapa NZ2): malý vzorek pro vybranou skupinu
// položek, nakreslený stejným jádrem jako výkres (drawView / drawSection), v jednom stylu nebo pohledu.
// Vzorek je ukázka z receptu (samples/) – postaví se jednou příkazy a pak se jen kreslí s nastavením
// zobrazení projektu, takže náhled ukáže přesně to, co uživatel v tabulce nastavil. Nic se neukládá.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { drawingToSvg } from '../drawing/svg.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import type { ItemDetail } from '../style/items/types.ts';
import type { DisplaySettings, Style } from '../style/types.ts';
import { drawView } from '../view/draw-view.ts';
import type { ViewLocalOverrides } from '../view/types.ts';

export type PreviewKind = 'plan' | 'section';

/** Vzorek skupin anotací; kreslí se se všemi skupinami anotací, jinak by ve stylu, který je skrývá, nebyl vidět. */
const ANNOTATION_SAMPLE = 'koty-styly';
const ANNOTATIONS = { plan: ANNOTATION_SAMPLE, section: ANNOTATION_SAMPLE } as const;

/** Ukázka (klíč ?ukazka=…) pro náhled skupiny v půdorysu a v řezu; chybí = skupina tam nic nemá. */
const PREVIEW_SAMPLES: Readonly<Record<string, Partial<Record<PreviewKind, string>>>> = {
  'Významy čar': { plan: 'cara-nad-rezem', section: 'rez-okno-dvere' },
  Stěny: { plan: 'cara-nad-rezem', section: 'povrchove-srafy' },
  Podhledy: { plan: 'podhledy-rovne', section: 'podhledy-rovne' },
  Desky: { plan: 'cara-nad-rezem', section: 'nz4-konstrukce' },
  Střechy: { plan: 'strechy', section: 'povrchove-srafy' },
  Šrafy: { plan: 'povrchove-srafy', section: 'povrchove-srafy' },
  'Úpravy povrchů': { plan: 'srafy', section: 'srafy' },
  Okna: { plan: 'okna-dvere', section: 'rez-okno-dvere' },
  Dveře: { plan: 'okna-dvere', section: 'rez-okno-dvere' },
  'Kóty oken a dveří': { plan: 'koty-oken', section: 'rez-okno-dvere' },
  Kóty: ANNOTATIONS,
  'Výškové kóty': ANNOTATIONS,
  Popisky: ANNOTATIONS,
  Texty: ANNOTATIONS,
  'Schodiště a zábradlí': { plan: 'nz5-schodiste-krov', section: 'nz5-schodiste-krov' },
  Krov: { plan: 'krov-pudorys', section: 'krov-rez' },
  Místnosti: { plan: 'mistnosti' },
  'Řezy a pohledy': { plan: 'rez-okno-dvere', section: 'rez-okno-dvere' },
  Nábytek: { plan: 'nabytek', section: 'nabytek' },
  Elektro: { plan: 'predmet-funkce' },
  Základy: { plan: 'zaklady', section: 'zaklady' },
  Situace: { plan: 'situace' },
  Terén: { plan: 'teren-vykresy', section: 'teren-vykresy' },
};

/** Zobrazení, ve kterých má skupina náhled (půdorys první). */
export const previewKinds = (group: string): PreviewKind[] =>
  (['plan', 'section'] as const).filter((k) => PREVIEW_SAMPLES[group]?.[k]);

/** Čí nastavení náhled kreslí: styl, pohled (styl + místní úprava), nebo tovární hodnoty podrobnosti. */
export type PreviewTarget =
  | { readonly styleId: string }
  | { readonly styleId: string; readonly local: ViewLocalOverrides }
  | { readonly detail: ItemDetail };

export interface Preview {
  readonly sample: string;
  readonly drawing: Drawing;
  readonly box: { readonly min: Vec2; readonly max: Vec2 };
}

const samples = new Map<string, Model>();
function sampleModel(key: string): Model {
  let m = samples.get(key);
  if (!m) {
    const sample = findSample(key);
    if (!sample) throw new Error(`Náhled: ukázka ${key} neexistuje`);
    samples.set(key, (m = buildSample(sample, sequentialIds())));
  }
  return m;
}

/** Tovární hodnoty: první styl projektu bez vlastních hodnot položek a významů čar, s danou podrobností. */
function detailDisplay(d: DisplaySettings, detail: ItemDetail): { display: DisplaySettings; style: Style } {
  const base = Object.values(d.styles)[0];
  if (!base) throw new Error('Náhled: projekt nemá žádnou sadu');
  const { items: _i, lineMeanings: _l, ...rest } = base;
  const style: Style = { ...rest, detail };
  return { display: { ...d, styles: { ...d.styles, [style.id]: style } }, style };
}

function points(p: Primitive): readonly Vec2[] {
  if (p.kind === 'line') return p.points;
  if (p.kind === 'text') return [p.at];
  return p.polygon;
}

/** Obdélník kolem kresby s okrajem 5 % (nejméně 300 mm). */
export function drawingBox(d: Drawing): Preview['box'] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of d.primitives)
    for (const q of points(p)) {
      x0 = Math.min(x0, q.x);
      y0 = Math.min(y0, q.y);
      x1 = Math.max(x1, q.x);
      y1 = Math.max(y1, q.y);
    }
  if (!Number.isFinite(x0)) return { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } };
  const pad = Math.max(300, 0.05 * Math.max(x1 - x0, y1 - y0));
  return { min: { x: x0 - pad, y: y0 - pad }, max: { x: x1 + pad, y: y1 + pad } };
}

const memo = new WeakMap<DisplaySettings, Map<string, Preview>>();

/** Náhled skupiny v cíli; null = skupina nemá vzorek v tomto zobrazení. */
export function displayPreview(
  display: DisplaySettings,
  group: string,
  kind: PreviewKind,
  target: PreviewTarget,
): Preview | null {
  const key = PREVIEW_SAMPLES[group]?.[kind];
  if (!key) return null;
  let byKey = memo.get(display);
  if (!byKey) memo.set(display, (byKey = new Map()));
  const id = `${key}|${kind}|${JSON.stringify(target)}`;
  let out = byKey.get(id);
  if (!out) byKey.set(id, (out = draw(display, key, kind, target)));
  return out;
}

/** Místní úprava se všemi skupinami anotací viditelnými. */
const withAnnotations = (d: DisplaySettings, local: ViewLocalOverrides): ViewLocalOverrides => ({
  ...local,
  layerStates: {
    ...local.layerStates,
    ...Object.fromEntries(
      Object.values(d.layers)
        .filter((l) => l.kind === 'annotation')
        .map((l) => [l.id, { visible: true, locked: false }]),
    ),
  },
});

function draw(d: DisplaySettings, key: string, kind: PreviewKind, target: PreviewTarget): Preview {
  const own = 'detail' in target ? detailDisplay(d, target.detail) : null;
  const display = own?.display ?? d;
  const styleId = own?.style.id ?? ('styleId' in target ? target.styleId : '');
  const asked = 'local' in target ? target.local : {};
  const local = key === ANNOTATION_SAMPLE ? withAnnotations(d, asked) : asked;
  const sample = sampleModel(key);
  const m: Model = { ...sample, display };
  let drawing: Drawing;
  if (kind === 'plan') {
    // Základy a situace mají vlastní pohled; jiné vzorky ho nemají a berou první.
    const views = Object.values(sample.views);
    const v = views.find((x) => x.kind) ?? views[0];
    if (!v) throw new Error(`Náhled: ukázka ${key} nemá půdorys`);
    drawing = drawView({ ...m, views: { ...m.views, [v.id]: { ...v, styleId, local } } }, v.id);
  } else {
    const s = Object.values(sample.sections ?? {}).find((x) => x.kind === 'section');
    if (!s) throw new Error(`Náhled: ukázka ${key} nemá řez`);
    drawing = drawSection({ ...m, sections: { ...m.sections, [s.id]: { ...s, styleId, local } } }, s.id);
  }
  return { sample: key, drawing, box: drawingBox(drawing) };
}

const svgs = new WeakMap<Preview, Map<number, ReturnType<typeof drawingToSvg>>>();

/**
 * Náhled jako SVG (okno Nastavení zobrazení i dotaz display.preview pro AI). Pamatuje se u náhledu a šířky:
 * okno se překresluje při každém kliknutí, SVG se skládá jen po změně nastavení (kontrola NZ2).
 */
export function previewSvg(display: DisplaySettings, p: Preview, widthPx: number) {
  let byWidth = svgs.get(p);
  if (!byWidth) svgs.set(p, (byWidth = new Map()));
  let out = byWidth.get(widthPx);
  if (!out)
    byWidth.set(widthPx, (out = drawingToSvg(p.drawing, { pens: display.penTable, box: p.box, widthPx })));
  return out;
}
