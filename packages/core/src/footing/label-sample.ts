// Základ jako předloha náhledu typu popisky v Editoru typů: vybraný základ projektu, nebo vzorový pas.
import type { LabelSubject } from '../furniture/label-sample.ts';
import type { Id } from '../ids/index.ts';
import { labelValues } from '../label/fields.ts';
import type { FootingSpot } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { rect } from '../covering/polygon.ts';
import { footingLabelOutline } from './label-place.ts';

/** Vzorový pas pro projekt bez základů (vymyšlené údaje podle makety V1). */
const SAMPLE_FOOTING: LabelSubject = {
  elementId: null,
  values: {
    ...{ mark: 'Z1', type: 'Základový pas 600', element: 'základový pas', size: '600 × 500' },
    ...{ width: 600, height: 500, length: 11.73, formwork: 'ztracené bednění 300, 2 × 250' },
    ...{ top: '-0,300', bottom: '-1,300', concreteClass: 'C16/20 – XC2', strength: 'C16/20', concrete: 3.52 },
    ...{ earth: 'zemnicí pásek FeZn 30 × 4', earthOutlets: 'vývody u svodů', storey: '1.NP' },
  },
  piece: { outline: rect(-1500, -300, 1500, 300), center: { x: 0, y: 0 } },
};

/** Základ (null = vzorový) s hodnotami polí a místem, kde popiska daného druhu začíná. */
export function footingLabelSubject(m: Model, id: Id | null, spot: FootingSpot): LabelSubject {
  const values = id && labelValues(m, 'footing', id);
  const piece = id && footingLabelOutline(m, { elementId: id, spot });
  return values && piece ? { elementId: id, values, piece } : SAMPLE_FOOTING;
}
