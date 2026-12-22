// Obrázky info panelu okna (docs/maketa-editor-typu.md, pravidlo 7): stejné kresby jako Editor typů (window-picture)
// ve velikosti náhledu panelu.
import type { WindowType } from '@bim-light/core';
import type { Layer } from '../field-picture/Preview.tsx';
import { axonometry } from '../window-picture/axo.ts';
import { elevation, miniature, type ViewSize } from '../window-picture/elev.ts';
import { plan } from '../window-picture/plan.ts';
import { roofSection } from '../window-picture/roof-section.ts';
import { section } from '../window-picture/section.ts';

const SIZE: ViewSize = { w: 279, h: 168 };

export function panelLayers(t: WindowType): Layer[] {
  const el: Layer = { id: 'el', tab: 'Pohled', svg: () => elevation(t, SIZE) };
  const d3: Layer = { id: 'd3', tab: '3D', svg: () => axonometry(t, SIZE) };
  if (t.roof) return [el, { id: 'sc', tab: 'Řez', svg: () => roofSection(t, SIZE) }, d3];
  return [
    el,
    { id: 'pl', tab: 'Půdorys', svg: () => plan(t, SIZE) },
    { id: 'sc', tab: 'Řez', svg: () => section(t, SIZE) },
    d3,
  ];
}

const known = new WeakMap<WindowType, Map<string, string>>();

/** Miniatura typu; u stejného typu a velikosti se kreslí jednou. */
export function thumb(t: WindowType, w: number, h: number): string {
  const sizes = known.get(t) ?? new Map<string, string>();
  known.set(t, sizes);
  const key = `${w}x${h}`;
  const svg = sizes.get(key) ?? miniature(t, w, h);
  sizes.set(key, svg);
  return svg;
}
