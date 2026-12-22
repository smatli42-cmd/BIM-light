// Malý obrázek typu popisky na bílém papíře (seznam typů, výběr typu v informačním panelu a při smazání).
import type { LabelType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { labelThumb } from './scene.ts';
import '../../styles/label-editor.css';

export function LabelThumb({ s, type }: { s: Session; type: LabelType }) {
  // SVG je z jádra (texty escapované), proto se vkládá jako HTML.
  return (
    <span
      class="le-thumb"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: labelThumb(s.model, type) }}
    />
  );
}
