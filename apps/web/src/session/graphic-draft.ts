// Grafika v ruce (atyp A6): provedení, velikost, barva a text poslední grafiky, další je převezme. Jen stav rozhraní.
import {
  TECHNIQUES,
  type GraphicFitting,
  type GraphicInput,
  type GraphicJob,
  type GraphicTechnique,
  type Id,
  type SymbolKey,
} from '@bim-light/core';
import type { Session } from './session.ts';

export type GraphicKind = 'symbol' | 'text' | 'asset';
export type GraphicWhat = { symbol: SymbolKey } | { text: string } | { assetId: Id };

export interface GraphicDraft {
  readonly technique: GraphicTechnique;
  /** Výška piktogramu a textu, šířka loga; null = podle plochy. */
  readonly size: number | null;
  readonly color: string | null;
}
type Drafts = Readonly<Record<GraphicKind, GraphicDraft>> & { readonly words: string };

const FIRST: Drafts = {
  symbol: { technique: 'engrave', size: null, color: null },
  text: { technique: 'engrave', size: null, color: null },
  asset: { technique: 'print', size: null, color: null },
  words: 'TEXT',
};
const drafts = new WeakMap<Session, Drafts>();
const all = (s: Session) => drafts.get(s) ?? FIRST;

export const kindOfGraphic = (g: GraphicInput): GraphicKind =>
  g.symbol ? 'symbol' : g.assetId !== undefined ? 'asset' : 'text';
export const graphicDraft = (s: Session, k: GraphicKind): GraphicDraft => all(s)[k];
export const draftWords = (s: Session) => all(s).words;

/** Z obrázku PNG jde jen potisk a nálepka. */
export const techniqueFits = (s: Session, assetId: Id | undefined, t: GraphicTechnique) =>
  (assetId !== undefined && s.model.assets[assetId]?.kind !== 'png') || assetId === undefined
    ? true
    : TECHNIQUES[t].picture;

/** Úkon s mírami poslední grafiky téhož druhu; `angle` = natočení mezerníkem. */
export function graphicJob(s: Session, what: GraphicWhat, angle = 0): GraphicJob {
  const d = graphicDraft(s, kindOfGraphic(what));
  const id = 'assetId' in what ? what.assetId : undefined;
  const technique = techniqueFits(s, id, d.technique) ? d.technique : 'print';
  return {
    kind: 'graphic',
    graphic: {
      ...{ ...what, technique },
      ...(d.size && (id === undefined ? { height: d.size } : { width: d.size })),
      ...(d.color && TECHNIQUES[technique].color && { color: d.color }),
      ...(angle && { angle }),
    },
  };
}

/** Změní míry pro další grafiku a vrátí tentýž úkon s nimi. */
export function redraftGraphic(s: Session, j: GraphicJob, p: Partial<GraphicDraft> & { words?: string }) {
  const k = kindOfGraphic(j.graphic);
  const { words = all(s).words, ...own } = p;
  drafts.set(s, { ...all(s), words, [k]: { ...all(s)[k], ...own } });
  const { symbol, assetId, angle } = j.graphic;
  return graphicJob(s, symbol ? { symbol } : assetId !== undefined ? { assetId } : { text: words }, angle);
}

/** Hotová grafika zpátky do ruky. */
export const movingGraphic = (f: GraphicFitting): GraphicJob => ({
  ...{ kind: 'graphic', graphic: { angle: f.graphic.angle ?? 0 } },
  moving: f.id,
});

/** Mezerník: další čtvrtotočka. */
export const turnedGraphic = (j: GraphicJob): GraphicJob => ({
  ...j,
  graphic: { ...j.graphic, angle: ((j.graphic.angle ?? 0) + 90) % 360 },
});
