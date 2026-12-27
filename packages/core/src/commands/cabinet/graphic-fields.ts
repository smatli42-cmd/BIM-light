// Pole grafiky na dílci v příkazech cabinet.addGraphic / updateGraphic (atyp A6): popis pro AI a složení uloženého tvaru.
import { missingChars, SYMBOL_KEYS, SYMBOLS, TEXT_MAX, type SymbolKey } from '../../asset/index.ts';
import {
  GRAPHIC_TECHNIQUES,
  TECHNIQUES,
  type CabinetGraphic,
  type GraphicAt,
  type GraphicSource,
  type GraphicTechnique,
} from '../../cabinet/graphic-types.ts';
import { boardFace, graphicRatio, graphicSides, type BoardFace } from '../../cabinet/graphic.ts';
import type { Board } from '../../cabinet/types.ts';
import { UPHOLSTERY_SIDES, type UpholsterySide } from '../../cabinet/upholstery-types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export interface GraphicInput {
  host?: string;
  side?: UpholsterySide;
  symbol?: SymbolKey;
  text?: string;
  assetId?: Id;
  technique?: GraphicTechnique;
  width?: number;
  height?: number;
  left?: number;
  right?: number;
  centerX?: number;
  top?: number;
  bottom?: number;
  centerY?: number;
  angle?: number;
  depth?: number | null;
  tool?: number | null;
  color?: string | null;
}

const orNull = (x: JsonSchema): JsonSchema => ({ oneOf: [x, { type: 'null' }] });
const mm = (what: string) => S.number(what, { minimum: -20000, maximum: 20000 });
const symbols = SYMBOL_KEYS.map((k) => `${k} = ${SYMBOLS[k].name}`).join(', ');
const techniques = GRAPHIC_TECHNIQUES.map((k) => `${k} = ${TECHNIQUES[k].name}`).join(', ');

export const GRAPHIC_SCHEMA: Record<string, JsonSchema> = {
  host: { type: 'string', description: 'id dílce, na kterém grafika je' },
  side: S.enumOf(
    UPHOLSTERY_SIDES,
    'plocha dílce: líc, rub i hrany (front / back / left / right / top / bottom)',
  ),
  symbol: S.enumOf(SYMBOL_KEYS, `piktogram z knihovny: ${symbols}`),
  text: { type: 'string', description: `text na jeden řádek, nejvýš ${TEXT_MAX} znaků`, maxLength: TEXT_MAX },
  assetId: { type: 'string', description: 'nahraný soubor (asset.add)' },
  technique: S.enumOf(GRAPHIC_TECHNIQUES, `provedení: ${techniques}`),
  width: S.number('šířka (mm); bez výšky se výška dopočte podle poměru stran', { minimum: 5, maximum: 6000 }),
  height: S.number('výška (mm), u textu výška velkých písmen; bez šířky se šířka dopočte', {
    minimum: 3,
    maximum: 6000,
  }),
  left: mm('mezera od levé hrany plochy při pohledu na ni (mm)'),
  right: mm('mezera od pravé hrany plochy (mm)'),
  centerX: mm('posun od svislé osy plochy doprava (mm); 0 = na střed'),
  top: mm('mezera od horní hrany plochy (mm)'),
  bottom: mm('mezera od spodní hrany plochy (mm)'),
  centerY: mm('posun od vodorovné osy plochy nahoru (mm); 0 = na střed'),
  angle: S.number('natočení proti směru hodin (°)', { minimum: -360, maximum: 360 }),
  depth: orNull(
    S.number('hloubka gravury a frézování, tloušťka nalepených písmen (mm); null = výchozí', {
      minimum: 0.1,
      maximum: 50,
    }),
  ),
  tool: orNull(S.number('frézování: průměr nástroje (mm); null = 3', { minimum: 0.5, maximum: 30 })),
  color: orNull({
    type: 'string',
    description: 'jedna barva #rrggbb (potisk, nálepka, písmena); null = barvy kresby',
    pattern: '^#[0-9a-fA-F]{6}$',
  }),
};

function sourceOf(p: GraphicInput, was?: GraphicSource): GraphicSource {
  const given = [p.symbol, p.text, p.assetId].filter((v) => v !== undefined);
  if (given.length > 1) fail('invalid-params', 'Zadejte jen jedno z polí symbol, text a assetId');
  if (p.symbol) return { kind: 'symbol', symbol: p.symbol };
  if (p.assetId !== undefined) return { kind: 'asset', assetId: p.assetId };
  if (p.text !== undefined) {
    const text = p.text.replace(/\s+/g, ' ').trim();
    if (!text) fail('invalid-params', 'Napište text grafiky.');
    const bad = missingChars(text);
    if (bad.length) fail('invalid-params', `Písmo nemá znaky: ${bad.join(' ')}`);
    return { kind: 'text', text };
  }
  return was ?? fail('invalid-params', 'Chybí, co má na dílci být: symbol, text nebo assetId');
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Velikost nové grafiky, když není zadaná: piktogram 120, text 80, logo 300 mm, nejvýš 60 % plochy. */
function firstSize(kind: GraphicSource['kind'], ratio: number, f: BoardFace) {
  const height = kind === 'text' ? 80 : kind === 'symbol' ? 120 : 300 * ratio;
  const k = Math.min(1, (f.w * 0.6 * ratio) / height, (f.h * 0.6) / height);
  return { width: r1((height * k) / ratio), height: r1(height * k) };
}

function sizeOf(p: GraphicInput, source: GraphicSource, ratio: number, f: BoardFace, was?: CabinetGraphic) {
  if (p.width && p.height) return { width: r1(p.width), height: r1(p.height) };
  if (p.width) return { width: r1(p.width), height: r1(p.width * ratio) };
  if (p.height) return { width: r1(p.height / ratio), height: r1(p.height) };
  if (!was) return firstSize(source.kind, ratio, f);
  const same = JSON.stringify(source) === JSON.stringify(was.source);
  // Jiný text nebo logo: výška zůstane, šířka se přepočte, aby se tvar nedeformoval.
  return { width: same ? was.width : r1(was.height / ratio), height: was.height };
}

function atOf(p: GraphicInput, was?: GraphicAt): GraphicAt {
  const one = <K extends string>(list: readonly (readonly [K, string, number | undefined])[]) => {
    const got = list.filter(([, , v]) => v !== undefined);
    if (got.length > 1)
      fail('invalid-params', `Zadejte jen jedno z polí ${list.map((x) => x[1]).join(', ')}`);
    return got[0] && { from: got[0][0], mm: r1(got[0][2] as number) + 0 };
  };
  const x = one([
    ['left', 'left', p.left],
    ['right', 'right', p.right],
    ['center', 'centerX', p.centerX],
  ]);
  const y = one([
    ['top', 'top', p.top],
    ['bottom', 'bottom', p.bottom],
    ['center', 'centerY', p.centerY],
  ]);
  return { x: x ?? was?.x ?? { from: 'center', mm: 0 }, y: y ?? was?.y ?? { from: 'center', mm: 0 } };
}

/** Pole jen pro provedení, které je má – jinak by se zadaná hodnota tiše ztratila. */
function checkTechnique(t: GraphicTechnique, p: GraphicInput): void {
  const rule = TECHNIQUES[t];
  if (p.depth && !rule.depth) fail('invalid-params', `depth: ${rule.name} hloubku nemá`);
  if (p.tool && t !== 'mill') fail('invalid-params', 'tool: průměr nástroje má jen frézování');
  if (p.color && !rule.color)
    fail('invalid-params', `color: ${rule.name} barvu nemá, je vidět materiál desky`);
}

/** Výchozí provedení: piktogram a text gravura, logo potisk. */
const firstTechnique = (s: GraphicSource): GraphicTechnique => (s.kind === 'asset' ? 'print' : 'engrave');

export function graphicFrom(
  m: Model,
  b: Board,
  side: UpholsterySide,
  p: GraphicInput,
  was?: CabinetGraphic,
): CabinetGraphic {
  if (!graphicSides(b).includes(side)) fail('invalid-params', `side: plocha ${side} na dílci ${b.name} není`);
  const source = sourceOf(p, was?.source);
  const technique = p.technique ?? was?.technique ?? firstTechnique(source);
  checkTechnique(technique, p);
  const rule = TECHNIQUES[technique];
  const ratio = graphicRatio(m, source) ?? (was ? was.height / was.width : null);
  if (!ratio) return fail('invalid', 'Soubor grafiky chybí nebo je poškozený. Nahrajte ho znovu.');
  const kept = technique === was?.technique;
  const pick = <T>(v: T | null | undefined, old: T | undefined) => (v === undefined ? old : (v ?? undefined));
  const depth = rule.depth ? pick(p.depth, kept ? was?.depth : undefined) : undefined;
  const tool = technique === 'mill' ? pick(p.tool, kept ? was?.tool : undefined) : undefined;
  const color = rule.color ? pick(p.color, was?.color) : undefined;
  const angle = (((p.angle ?? was?.angle ?? 0) % 360) + 360) % 360;
  return {
    ...{ source, technique, at: atOf(p, was?.at) },
    ...sizeOf(p, source, ratio, boardFace(b, side), was),
    ...(angle && { angle: angle > 180 ? angle - 360 : angle }),
    ...(depth !== undefined && { depth }),
    ...(tool !== undefined && { tool }),
    ...(color && { color: color.toLowerCase() }),
  };
}
