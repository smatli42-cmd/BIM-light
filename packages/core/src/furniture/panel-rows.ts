// Výpis čalouněných panelů pro čalouníka a truhláře (STAV-nabytek-atyp / panel 7): stejné panely na jednom řádku –
// kusy, rozměr, plocha potahu, pěna, deska. Řádky dělá tentýž výpočet jako čalounění dílců skříně; panel mezi skříněmi
// má navíc podpěry na bocích.
import { upholsteryRows, type UpholsteryRow } from '../cabinet/upholstery-rows.ts';
import type { Id } from '../ids/index.ts';
import { betweenState } from '../item/between.ts';
import { itemTemplateOf, ownShape } from '../item/frame.ts';
import { betweenOf, faceHostIds, faceOf } from '../item/mount-types.ts';
import { fieldCount, gridOf } from '../item/panel-grid.ts';
import { cushionField, onOneBoard } from '../item/templates/cushion-panel.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';

/** Podpěry panelů mezi skříněmi: lišta na každém boku. */
export interface SupportRow {
  readonly name: string;
  readonly kind: 'bracket';
  readonly length: number;
  readonly count: number;
}

/** Čalouněné panely projektu (bez bouraných). */
export const allPanels = (m: Model): Item[] =>
  Object.values(m.items ?? {}).filter((it) => it.status !== 'demolished' && !!itemTemplateOf(m, it)?.panel);

/** Skříň, v jejímž výpisu panel je: hostitel (i panelu na stěně za ním), u panelu mezi skříněmi první z nich. */
function ownerOf(it: Item): Id | null {
  const host = faceOf(it)?.host;
  return (host ? faceHostIds(host).cabinet : betweenOf(it)?.cabinets.find((id) => !!id)) ?? null;
}

export const panelsOnCabinet = (m: Model, cabinetId: Id): Item[] =>
  allPanels(m).filter((it) => ownerOf(it) === cabinetId);

/** Řádky čalounění panelů: stejný typ, míry a vzor dohromady. */
export function panelRows(m: Model, panels: readonly Item[]): UpholsteryRow[] {
  const parts = panels.flatMap((it) => {
    const [t, type] = [itemTemplateOf(m, it), m.itemTypes[it.typeId]];
    const n = fieldCount(gridOf(t, it.params));
    // Panel z víc polí: řádek je jedno pole, kusy jejich počet.
    const shape = ownShape(m, n > 1 ? { ...it, params: cushionField(it.params) } : it);
    return type && shape
      ? Array.from({ length: n }, () => ({ mount: 'upholstery' as const, type, shape }))
      : [];
  });
  return [...upholsteryRows(m, parts).values()];
}

/** Společné desky pod poli panelů. */
function boardRows(m: Model, panels: readonly Item[]): SupportRow[] {
  const by = new Map<string, SupportRow>();
  for (const it of panels) {
    const s = onOneBoard(it.params) && gridOf(itemTemplateOf(m, it), it.params) ? ownShape(m, it) : null;
    if (!s) continue;
    const size = [s.width, s.height, Number(it.params['board'])].map((v) => Math.round(v)).join(' × ');
    by.set(size, {
      ...{ name: `Společná deska čalouněného panelu ${size}`, kind: 'bracket', length: Math.round(s.width) },
      count: (by.get(size)?.count ?? 0) + 1,
    });
  }
  return [...by.values()];
}

/** Podpěry panelů, které drží na bocích dvou skříní, a společné desky pod poli. */
export function supportRows(m: Model, panels: readonly Item[]): SupportRow[] {
  const by = new Map<number, number>();
  for (const it of panels) {
    const mount = betweenOf(it);
    const length = mount && betweenState(m, it, mount).support;
    if (length) by.set(Math.round(length), (by.get(Math.round(length)) ?? 0) + 2);
  }
  const strips = [...by].map(([length, count]) => ({
    ...{ kind: 'bracket' as const, length, count },
    name: `Podpěra panelu na boku skříně (lišta), délka ${length} mm`,
  }));
  return [...strips, ...boardRows(m, panels)];
}
