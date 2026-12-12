// Přepisy ploch prvku (navrh-povrchove-srafy 4.4, 6.2, 6.3, 8; P5): přetření vnější plochy povrchem z knihovny
// a ruční ukotvení povrchové šrafy. Přepis se zámkem (základ 16) vztažený k automatickému bodu plochy;
// „Automaticky“ (surface.reset) ho smaže. Plochy v místnosti mají dál úpravy povrchu (covering.*).
import type { Id } from '../../ids/index.ts';
import type { Element, Model } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { elementFaces, type ElementFace } from '../../surface-pattern/faces.ts';
import { withSurfaces, type SurfaceOverride } from '../../surface-pattern/override.ts';
import { findAppearance, withAppearance } from '../../appearance/project.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const FACE = {
  type: 'string',
  description: 'klíč plochy: stěna ref / opp, deska top, střecha plane:<i>',
} as const;

/** Prvek s plochami (stěna, deska, střecha). */
function surfaceElementOf(model: Model, id: Id): Element {
  const el = model.elements[id] ?? fail('not-found', `Prvek ${id} neexistuje`);
  if (!elementFaces(model, el).length)
    fail('invalid', 'Prvek nemá plochy s povrchem (jen stěna, deska, střecha)');
  return el;
}

function faceOf(model: Model, el: Element, key: string): ElementFace {
  const faces = elementFaces(model, el);
  return (
    faces.find((f) => f.key === key) ??
    fail('not-found', `Plocha ${key} neexistuje (prvek má ${faces.map((f) => f.key).join(', ')})`)
  );
}

/** Prvek se změněným přepisem jedné plochy. */
function patch(el: Element, key: string, next: SurfaceOverride): Element {
  return withSurfaces(el, { ...el.surfaces, [key]: next });
}

export const surfacePaint = defineCommand<{
  elementId: Id;
  face: string;
  appearanceId: string | null;
  similar?: boolean;
}>({
  name: 'surface.paint',
  label: 'Přetřít plochu',
  description:
    'Přetře vnější plochu prvku (líc stěny ref / opp, horní líc desky top, rovinu střechy plane:<i>) ' +
    'povrchem z knihovny povrchů (appearance.list): kreslí se jeho povrchová šrafa a barva. Jen grafika – ' +
    'nemění tloušťku, skladbu ani materiál. appearanceId null = zrušit přetření (výchozí povrch materiálu ' +
    'krajní vrstvy). similar = i ostatní plochy prvku se stejným povrchem jako tato (Archicad All Similar ' +
    'Faces; přetažení se Shiftem). Plochy v místnosti mají úpravy povrchu (covering.setZone).',
  group: 'Povrchy',
  params: S.object(
    {
      elementId: S.id,
      face: FACE,
      appearanceId: {
        oneOf: [{ type: 'string' }, { type: 'null' }],
        description: 'povrch z appearance.list, null = zrušit přetření',
      },
      similar: { type: 'boolean', description: 'i ostatní plochy prvku se stejným povrchem' },
    },
    ['elementId', 'face', 'appearanceId'],
  ),
  run(model, p) {
    const el = surfaceElementOf(model, p.elementId);
    const face = faceOf(model, el, p.face);
    const look = p.appearanceId;
    const display = look ? withAppearance(model.display, look) : model.display;
    if (!display) fail('not-found', `Povrch ${look} neexistuje`);
    const keys = p.similar
      ? elementFaces(model, el).flatMap((f) => (f.appearanceId === face.appearanceId ? [f.key] : []))
      : [p.face];
    const painted = keys.reduce((e, key) => {
      const { appearanceId: _old, ...rest } = e.surfaces?.[key] ?? {};
      return patch(e, key, look ? { ...rest, appearanceId: look } : rest);
    }, el);
    return { model: putElements({ ...model, display }, [painted]) };
  },
});

/** Natočení (°) hrany `i` obrysu plochy v (u, v). */
function edgeAngle(face: ElementFace, i: number): { angle: number; at: { x: number; y: number } } {
  const ring = face.region[0]?.outer ?? [];
  const a = ring[i];
  const b = ring[(i + 1) % ring.length];
  if (!a || !b || ring.length < 3) fail('invalid', `Hrana ${i} plochy neexistuje (hran je ${ring.length})`);
  return { angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI, at: a };
}

export const surfaceSetPattern = defineCommand<{
  elementId: Id;
  face: string;
  origin?: { x: number; y: number };
  angle?: number;
  alignEdge?: number;
}>({
  name: 'surface.setPattern',
  label: 'Ukotvit vzor plochy',
  description:
    'Ruční ukotvení povrchové šrafy na ploše prvku (přepis se zámkem): origin = posun počátku vzoru vůči ' +
    'automatickému bodu v mm (x po ploše vodorovně / podél okapu, y nahoru / po spádu), angle = natočení ' +
    'navíc k natočení materiálu (°), alignEdge = index hrany obrysu plochy (surface.faces › edges): vzor ' +
    'se natočí podle ní a počátek se dá na její začátek (Podle hrany). Automaticky vrátí surface.reset.',
  group: 'Povrchy',
  params: S.object(
    {
      elementId: S.id,
      face: FACE,
      origin: S.point,
      angle: S.number('natočení navíc (°)'),
      alignEdge: S.number('index hrany obrysu plochy', { minimum: 0 }),
    },
    ['elementId', 'face'],
  ),
  run(model, p) {
    const el = surfaceElementOf(model, p.elementId);
    const face = faceOf(model, el, p.face);
    if (p.origin === undefined && p.angle === undefined && p.alignEdge === undefined)
      fail('invalid', 'Zadej origin, angle nebo alignEdge');
    const edge = p.alignEdge === undefined ? null : edgeAngle(face, p.alignEdge);
    // Uložené natočení je navíc k natočení povrchu: Podle hrany ho odečte (kontrola P5).
    const own = face.appearanceId ? (findAppearance(model.display, face.appearanceId)?.angle ?? 0) : 0;
    const cur = el.surfaces?.[p.face] ?? {};
    const origin = p.origin ?? edge?.at ?? cur.origin;
    const angle = p.angle ?? (edge ? edge.angle - own : cur.angle);
    const next: SurfaceOverride = {
      ...(cur.appearanceId && { appearanceId: cur.appearanceId }),
      ...(origin && { origin: { x: origin.x, y: origin.y } }),
      ...(angle !== undefined && angle !== 0 && { angle }),
    };
    return { model: putElements(model, [patch(el, p.face, next)]) };
  },
});

const WHAT = ['paint', 'pattern', 'all'] as const;

export const surfaceReset = defineCommand<{ elementId: Id; face?: string; what: (typeof WHAT)[number] }>({
  name: 'surface.reset',
  label: 'Plocha automaticky',
  description:
    'Automaticky: smaže přepis plochy prvku – what paint = přetření, pattern = ukotvení vzoru (počátek, ' +
    'natočení), all = obojí. Bez face platí pro všechny plochy prvku.',
  group: 'Povrchy',
  params: S.object({ elementId: S.id, face: FACE, what: S.enumOf(WHAT, 'paint | pattern | all') }, [
    'elementId',
    'what',
  ]),
  run(model, p) {
    const el = surfaceElementOf(model, p.elementId);
    if (p.face) faceOf(model, el, p.face);
    const keys = p.face ? [p.face] : Object.keys(el.surfaces ?? {});
    const surfaces = { ...el.surfaces };
    for (const k of keys) {
      const { appearanceId, origin, angle } = surfaces[k] ?? {};
      surfaces[k] = {
        ...(p.what === 'pattern' && appearanceId && { appearanceId }),
        ...(p.what === 'paint' && origin && { origin }),
        ...(p.what === 'paint' && angle !== undefined && { angle }),
      };
    }
    return { model: putElements(model, [withSurfaces(el, surfaces)]) };
  },
});

export const SURFACE_COMMANDS = [surfacePaint, surfaceSetPattern, surfaceReset];
