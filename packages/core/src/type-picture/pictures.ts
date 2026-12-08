// Obrázek volby typu schodiště a zábradlí (požadavek uživatele 2026-12-09): podle klíče volby najde výřez
// a zvýraznění (stair-options.ts, railing-options.ts), vloží typ do vzoru (sample.ts) a nakreslí ho jádrem
// (render.ts). Stejný mechanismus jako náhled okna Nastavení zobrazení (display-preview/): ukázka z receptu
// + kresba jádra → SVG. Obrázky se pamatují u typu (typ je neměnný – změna typu = nový objekt).
import type { Model } from '../model/types.ts';
import type { RailingType } from '../railing/types.ts';
import type { StairPart } from '../stair/parts/types.ts';
import type { StairType } from '../stair/types.ts';
import { RAILING_TYPE_PICTURES } from './railing-options.ts';
import { renderedSvg, renderRegion, type PictureHighlight } from './render.ts';
import { PICTURE_SAMPLE, PICTURE_SAMPLE_SPIRAL, pictureStyleId, sampleWith } from './sample.ts';
import { STAIR_PART_PICTURES, STAIR_TYPE_PICTURES, type OptionPicture } from './stair-options.ts';

export interface TypePicture {
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  /** Jedna věta: co volba dělá (bublina). */
  readonly hint: string;
}

/** Výchozí šířka obrázku v px (zobrazuje se v polovině – ostré čáry). */
export const TYPE_PICTURE_WIDTH = 560;

interface Memo {
  /** Části projektu, které kresba bere do vzoru (sample.ts) – jiná = kreslit znovu. */
  readonly deps: readonly unknown[];
  readonly byKey: Map<string, TypePicture | string>;
}

const depsOf = (p: Model): unknown[] => [p.display, p.materials, p.stairRules, p.railingRules, p.beamTypes];
const memo = new WeakMap<object, Memo>();

/** Pamatuje obrázek u typu; jiné zobrazení, materiály, pravidla nebo nosníky projektu = kreslit znovu. */
function remember(project: Model, type: object, key: string, make: () => TypePicture | string) {
  let m = memo.get(type);
  const deps = depsOf(project);
  if (!m || m.deps.some((d, i) => d !== deps[i])) {
    m = { deps, byKey: new Map() };
    memo.set(type, m);
  }
  const byKey = m.byKey;
  let out = byKey.get(key);
  if (out === undefined) {
    try {
      out = make();
    } catch (e) {
      out = e instanceof Error ? e.message : String(e);
    }
    byKey.set(key, out);
  }
  return out;
}

function draw(
  project: Model,
  t: { stair?: StairType; railing?: RailingType },
  spec: OptionPicture,
  hl: PictureHighlight | null,
  widthPx: number,
): TypePicture | string {
  const sample = sampleWith(spec.spiral ? PICTURE_SAMPLE_SPIRAL : PICTURE_SAMPLE, project, t);
  const look = { display: project.display, styleId: pictureStyleId(project) };
  const r = renderRegion(sample, spec.region, look, widthPx, hl);
  if (typeof r === 'string') return r;
  return { ...renderedSvg(project.display, r, widthPx), hint: spec.hint };
}

/** Obrázek volby typu schodiště (klíč z STAIR_TYPE_PICTURES); chyba = text. */
export function stairTypePicture(
  project: Model,
  type: StairType,
  option: string,
  widthPx = TYPE_PICTURE_WIDTH,
): TypePicture | string {
  const spec = STAIR_TYPE_PICTURES[option];
  if (!spec) return `Volba ${option} nemá obrázek`;
  const hl = spec.highlight === 'part' ? null : spec.highlight;
  return remember(project, type, `${option}|${widthPx}`, () =>
    draw(project, { stair: type }, spec, hl, widthPx),
  );
}

/** Obrázek pole dílu skladby (klíč pole jako v PART_KIND_FIELDS, zakončení foot.shape…); chyba = text. */
export function stairPartPicture(
  project: Model,
  type: StairType,
  partId: string,
  field: string,
  widthPx = TYPE_PICTURE_WIDTH,
): TypePicture | string {
  const part: StairPart | undefined = type.assembly?.parts.find((p) => p.id === partId);
  if (!part) return `Díl ${partId} ve skladbě není`;
  const spec = STAIR_PART_PICTURES[part.kind][field];
  if (!spec) return `Pole ${part.kind}.${field} nemá obrázek`;
  const hl: PictureHighlight | null = spec.highlight === 'part' ? { kind: 'part', partId } : spec.highlight;
  return remember(project, type, `part:${partId}:${field}|${widthPx}`, () =>
    draw(project, { stair: type }, spec, hl, widthPx),
  );
}

/** Obrázek volby typu zábradlí (klíč z RAILING_TYPE_PICTURES); chyba = text. */
export function railingTypePicture(
  project: Model,
  type: RailingType,
  option: string,
  widthPx = TYPE_PICTURE_WIDTH,
): TypePicture | string {
  const spec = RAILING_TYPE_PICTURES[option];
  if (!spec) return `Volba ${option} nemá obrázek`;
  const hl = spec.highlight === 'part' ? null : spec.highlight;
  return remember(project, type, `${option}|${widthPx}`, () =>
    draw(project, { railing: type }, spec, hl, widthPx),
  );
}
