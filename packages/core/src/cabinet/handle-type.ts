// Úchytka čela jako typ předmětu (navrh-jednotny-predmet J5): pravidlo pole čel nese `typeId` typu šablony
// madlo / knoflík / úchytková lišta (item/templates/handles.ts) a polohu; bez typu = tlačný otvírač.
// Druh úchytky (bar / knob / edge / push) se neukládá – odvodí se ze šablony typu pro polohu a kresbu.
// Vlastní šablona s uložením na čelo (KOV, Rozhodl Code KOV 1–4) je druh madlo s tvarem z těles šablony.
import type { Id } from '../ids/index.ts';
import { typeTemplate, type TemplateHolder } from '../item/template-for.ts';
import type { ItemType } from '../item/types.ts';
import type { Model } from '../model/types.ts';

/** Model, ze kterého se čte typ úchytky (typy a vlastní šablony). */
export type HandleModel = Pick<Model, 'itemTypes'> & TemplateHolder;

/** Odvozený druh úchytky: madlo (rozteč), knoflík, úchytková lišta po hraně, bez úchytky (tlačný otvírač). */
export type CabinetHandleKind = 'bar' | 'knob' | 'edge' | 'push';
export const CABINET_HANDLE_KINDS: readonly CabinetHandleKind[] = ['bar', 'knob', 'edge', 'push'];
export const CABINET_HANDLE_NAMES: Record<CabinetHandleKind, string> = {
  bar: 'madlo',
  knob: 'knoflík',
  edge: 'úchytková lišta',
  push: 'tlačný otvírač',
};
/** Řada roztečí madel (mm) – opakovaný klik vybere další. */
export const BAR_LENGTHS = [96, 128, 160, 192, 256, 320] as const;

/** Šablony úchytek a jejich druh. */
export const HANDLE_TEMPLATES = ['handleBar', 'handleKnob', 'handleEdge'] as const;
export type HandleTemplateId = (typeof HANDLE_TEMPLATES)[number];
const KIND_OF: Record<HandleTemplateId, Exclude<CabinetHandleKind, 'push'>> = {
  handleBar: 'bar',
  handleKnob: 'knob',
  handleEdge: 'edge',
};
/** Šablona úchytky podle druhu (tlačný otvírač žádnou nemá). */
export const HANDLE_TEMPLATE_OF: Record<Exclude<CabinetHandleKind, 'push'>, HandleTemplateId> = {
  bar: 'handleBar',
  knob: 'handleKnob',
  edge: 'handleEdge',
};
/** Hlavní rozměr šablony: rozteč madla, průměr knoflíku, délka lišty (0 = celá hrana). */
export const HANDLE_SIZE_KEY: Record<HandleTemplateId, string> = {
  handleBar: 'length',
  handleKnob: 'diameter',
  handleEdge: 'length',
};

/** Natočení madla: svisle / vodorovně. */
export type HandleOrient = 'vertical' | 'horizontal';
export const HANDLE_ORIENTS: readonly HandleOrient[] = ['vertical', 'horizontal'];
/** Výška úchytky na čele: nahoře / uprostřed / dole. */
export type HandlePlace = 'top' | 'middle' | 'bottom';
export const HANDLE_PLACES: readonly HandlePlace[] = ['top', 'middle', 'bottom'];

/** Pravidlo úchytky pole čel (přihrádka i pole nezávislých čel). */
export interface CabinetHandleSpec {
  /** Typ předmětu úchytky (`model.itemTypes`, šablona madlo / knoflík / lišta); chybí = tlačný otvírač. */
  readonly typeId?: Id;
  /** Madlo: svisle / vodorovně; chybí = dvířka svisle, zásuvka vodorovně. */
  readonly orient?: HandleOrient;
  /** Výška na čele; chybí = podle polohy skříňky (dvířka) / uprostřed (zásuvka). */
  readonly place?: HandlePlace;
  /** Odsazení osy svislé úchytky od hrany dvířek na straně úchytky (mm); chybí = 40. */
  readonly side?: number;
  /** Odsazení úchytky od horní / dolní hrany čela u polohy nahoře / dole (mm); chybí = 60. */
  readonly edge?: number;
}

/** Úchytka pravidla: druh, typ a hlavní rozměr (rozteč, průměr, délka lišty – 0 = celá hrana). */
export interface HandleTypeInfo {
  readonly kind: CabinetHandleKind;
  readonly type: ItemType | null;
  readonly size: number;
  /** Vlastní šablona s uložením na čelo (KOV): poloha jako madlo, tvar z těles šablony. */
  readonly custom?: boolean;
}

/** Šablona úchytky typu, nebo null (vlastní šablona, jiný předmět). */
export function handleTemplateOf(t: ItemType | undefined): HandleTemplateId | null {
  const key = t && 'template' in t.source ? t.source.template : null;
  return key && key in KIND_OF ? (key as HandleTemplateId) : null;
}

/** Typ je vlastní úchytka čela: vlastní šablona s uložením na čelo (KOV). */
export const isCustomHandle = (model: TemplateHolder | undefined, t: ItemType | undefined): boolean =>
  !!model && !!t && 'custom' in t.source && !!typeTemplate(model, t).front;

/** Typ jde použít jako úchytku čela (vestavěná šablona J5 nebo vlastní na čelo). */
export const isHandleType = (model: TemplateHolder | undefined, t: ItemType | undefined): boolean =>
  !!handleTemplateOf(t) || isCustomHandle(model, t);

/** Druh a typ úchytky pravidla; chybějící typ (poškozený soubor) = null, úchytka se nekreslí. */
export function handleInfo(model: HandleModel | undefined, spec: CabinetHandleSpec): HandleTypeInfo | null {
  if (!spec.typeId) return { kind: 'push', type: null, size: 0 };
  const type = model?.itemTypes[spec.typeId];
  if (type && isCustomHandle(model, type)) return { kind: 'bar', type, size: 0, custom: true };
  const tpl = handleTemplateOf(type);
  if (!type || !tpl) return null;
  const v = type.params[HANDLE_SIZE_KEY[tpl]];
  return { kind: KIND_OF[tpl], type, size: typeof v === 'number' ? v : 0 };
}

/** Odvozený druh úchytky pravidla (null = bez úchytky nebo chybějící typ). */
export const handleKindOf = (
  model: HandleModel | undefined,
  spec: CabinetHandleSpec | undefined,
): CabinetHandleKind | null => (spec ? (handleInfo(model, spec)?.kind ?? null) : null);

/** Typy úchytek použité v poli (přihrádky / pole čel) – pro mazání typu a schránku. */
export function handleTypeIds(root: unknown): Id[] {
  const out: Id[] = [];
  const walk = (n: unknown): void => {
    const x = n as { kind?: string; handle?: CabinetHandleSpec; children?: readonly unknown[] };
    if (x.kind === 'panel' && x.handle?.typeId) out.push(x.handle.typeId);
    x.children?.forEach(walk);
  };
  if (root) walk(root);
  return out;
}

/** Parametr `handle` příkazů cabinet.setSpace / setFront pro druh a hlavní rozměr (najde nebo založí typ). */
export function handleRequest(kind: CabinetHandleKind, size?: number) {
  if (kind === 'push') return { template: 'push' as const };
  const template = HANDLE_TEMPLATE_OF[kind];
  return size ? { template, params: { [HANDLE_SIZE_KEY[template]]: size } } : { template };
}
