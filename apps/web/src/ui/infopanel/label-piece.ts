// Prvek, ke kterému vložená popiska patří (info box popisky): nábytek, nebo základ v půdorysu základů.
import {
  furnitureFactsOf,
  isFootingLink,
  labelValues,
  type Id,
  type LabelLink,
  type Model,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { IconName } from '../icons/paths.ts';

export interface LabelPiece {
  readonly id: Id;
  readonly key: 'cabinetIds' | 'itemIds' | 'footingIds';
  readonly mark: string;
  readonly name: string;
  readonly size: string;
  readonly icon: IconName;
}

export function labelPiece(m: Model, link: LabelLink): LabelPiece | null {
  const id = link.elementId;
  if (isFootingLink(link)) {
    const v = labelValues(m, 'footing', id);
    const text = (key: string) => String(v?.[key] ?? '');
    return v
      ? {
          id,
          key: 'footingIds',
          mark: text('mark'),
          name: text('element'),
          size: text('size'),
          icon: 'footing',
        }
      : null;
  }
  const f = furnitureFactsOf(m, id);
  if (!f) return null;
  const size = [f.width, f.depth, f.height].map((v) => Math.round(v)).join(' × ');
  const item = f.kind === 'item';
  return {
    ...{ id, mark: f.mark, name: f.name, size },
    ...(item ? { key: 'itemIds', icon: 'item' } : { key: 'cabinetIds', icon: 'cabinet' }),
  } as LabelPiece;
}

/** Vybere v modelu prvky popisek. */
export function selectPieces(s: Session, all: readonly LabelPiece[]) {
  const ids = (key: LabelPiece['key']) => all.filter((x) => x.key === key).map((x) => x.id);
  s.selection.clear();
  s.selection.add({
    cabinetIds: ids('cabinetIds'),
    itemIds: ids('itemIds'),
    footingIds: ids('footingIds'),
  });
  s.changed();
}
