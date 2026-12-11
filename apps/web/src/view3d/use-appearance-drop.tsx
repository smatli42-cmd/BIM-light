// Přetažení povrchu na plochu ve 3D (navrh-povrchove-srafy 4.7, Rozhodl Code 20–22; pokyn uživatele
// 2026-12-11): při tažení nad plátnem se plocha pod kurzorem zvýrazní a štítek řekne, co se přetře; puštění
// = příkaz surface.paint (stejný jako info box › Povrchy i AI, jeden krok Zpět). Shift = i ostatní plochy
// prvku se stejným povrchem. Plochu najde jádro (elementFaceAt) z bodu a normály zásahu.
import {
  elementFaces,
  elementFaceAt,
  findAppearance,
  type Element,
  type ElementFace,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import { faceLabel } from '../ui/infobox/SurfacesSection.tsx';
import {
  APPEARANCE_MIME,
  carriesAppearance,
  draggedAppearance,
  endAppearanceDrag,
} from '../ui/materials/appearance-drag.ts';
import { clearFaces, showFaces } from './face-highlight.ts';
import { pickHits } from './pick-hits.ts';
import { cssVar } from './use-viewer.ts';
import type { Viewer } from './viewer.ts';

export interface DropHint {
  readonly at: Vec2;
  readonly text: string;
  readonly ok: boolean;
  /** Kurzor v pravé půlce plátna – štítek vlevo od něj, ať se neusekne. */
  readonly left: boolean;
}

interface Target {
  readonly elementId: string;
  readonly face: ElementFace;
  /** Plochy, které se přetřou (se Shiftem i podobné). */
  readonly faces: readonly ElementFace[];
}

// Plochy prvků podle verze modelu (model je neměnný) – při tažení se počítají jednou na prvek.
const FACES = new WeakMap<Model, Map<string, ElementFace[]>>();

function facesOf(model: Model, el: Element): ElementFace[] {
  const byId = FACES.get(model) ?? new Map<string, ElementFace[]>();
  FACES.set(model, byId);
  const known = byId.get(el.id) ?? elementFaces(model, el);
  byId.set(el.id, known);
  return known;
}

/** Plocha prvku pod bodem plátna (px), nebo null. */
export function dropTarget(s: Session, v: Viewer, x: number, y: number, similar: boolean): Target | null {
  const hit = pickHits(v, x, y).find((h) => h.normal);
  const el = hit && s.model.elements[hit.id];
  const all = el ? facesOf(s.model, el) : [];
  const face = el && hit.normal ? elementFaceAt(s.model, el, hit.point, hit.normal, all) : null;
  if (!el || !face) return null;
  const faces = similar ? all.filter((f) => f.appearanceId === face.appearanceId) : [face];
  return { elementId: el.id, face, faces };
}

function hintText(s: Session, t: Target | null): string {
  const look = draggedAppearance();
  const name = (look && findAppearance(s.model.display, look)?.name) ?? 'Povrch';
  if (!t) return `${name}: sem ne – jen líc stěny, horní líc desky a rovina střechy`;
  const more = t.faces.length > 1 ? ` + podobné (${t.faces.length - 1})` : '';
  return `${name} → ${faceLabel(t.face.key)}${more}`;
}

const hintAt = (s: Session, e: DragEvent, t: Target | null): DropHint => ({
  at: { x: e.offsetX, y: e.offsetY },
  text: hintText(s, t),
  ok: !!t,
  left: e.offsetX > (e.currentTarget as HTMLElement).clientWidth / 2,
});

/** Puštění: stejný příkaz jako info box a AI (se Shiftem i podobné plochy). */
function paint(s: Session, t: Target | null, look: string | null) {
  if (!t || !look) return;
  const similar = t.faces.length > 1 ? { similar: true } : {};
  s.run('surface.paint', { elementId: t.elementId, face: t.face.key, appearanceId: look, ...similar });
}

/** Posluchače tažení nad plátnem; vrací štítek u kurzoru, nebo null. */
function useAppearanceDrop(s: Session, viewer: Viewer | null): DropHint | null {
  const [hint, setHint] = useState<DropHint | null>(null);
  useEffect(() => {
    if (!viewer || !flag('povrchove-srafy')) return;
    const c = viewer.canvas;
    let last = '';
    let at = '';
    let target: Target | null = null;
    const clear = () => {
      last = '';
      at = '';
      showFaces(viewer, [], '');
      setHint(null);
    };
    const onOver = (e: DragEvent) => {
      if (!carriesAppearance(e)) return;
      e.preventDefault();
      // dragover chodí i bez pohybu myši – počítá se jen po pohybu nebo změně Shiftu.
      const here = `${e.offsetX},${e.offsetY},${e.shiftKey}`;
      if (here !== at) target = dropTarget(s, viewer, e.offsetX, e.offsetY, e.shiftKey);
      if (e.dataTransfer) e.dataTransfer.dropEffect = target ? 'copy' : 'none';
      if (here === at) return;
      at = here;
      const t = target;
      const key = t ? `${t.elementId}|${t.faces.map((f) => f.key).join()}` : '-';
      if (key !== last) showFaces(viewer, t?.faces ?? [], cssVar('--accent') || '#1f6feb');
      last = key;
      setHint(hintAt(s, e, t));
    };
    const onDrop = (e: DragEvent) => {
      if (!carriesAppearance(e)) return;
      e.preventDefault();
      const look = e.dataTransfer?.getData(APPEARANCE_MIME) || draggedAppearance();
      endAppearanceDrag();
      const t = dropTarget(s, viewer, e.offsetX, e.offsetY, e.shiftKey);
      clear();
      paint(s, t, look);
    };
    c.addEventListener('dragover', onOver);
    c.addEventListener('dragleave', clear);
    c.addEventListener('drop', onDrop);
    return () => {
      // Při zavírání okna se už nekreslí (viewer se ruší) – jen uvolnit zvýraznění.
      clearFaces(viewer);
      c.removeEventListener('dragover', onOver);
      c.removeEventListener('dragleave', clear);
      c.removeEventListener('drop', onDrop);
    };
  }, [viewer]);
  return hint;
}

/** Přetažení povrchu do 3D okna: posluchače a štítek u kurzoru (co se přetře, nebo proč sem ne). */
export function AppearanceDrop({ s, viewer }: { s: Session; viewer: Viewer | null }) {
  const hint = useAppearanceDrop(s, viewer);
  if (!hint) return null;
  const x = hint.left ? { right: `calc(100% - ${hint.at.x - 12}px)` } : { left: `${hint.at.x + 16}px` };
  return (
    <div
      class={hint.ok ? 'drop-label-3d' : 'drop-label-3d no'}
      data-testid="view3d-drop-label"
      style={{ ...x, top: `${hint.at.y + 16}px` }}
    >
      {hint.text}
    </div>
  );
}
