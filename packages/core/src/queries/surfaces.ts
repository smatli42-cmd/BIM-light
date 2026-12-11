// Dotazy na plochy prvku s povrchovou šrafou (navrh-povrchove-srafy 8; P5): AI z nich pozná, kterou plochu
// přetřít nebo ukotvit (surface.paint / setPattern), zkontroluje počet prken a najde body k přichycení počátku.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { findAppearance } from '../appearance/project.ts';
import { findHatch } from '../hatch/project.ts';
import type { Model } from '../model/types.ts';
import { elementFaces, faceArea, facePlace, type ElementFace } from '../surface-pattern/faces.ts';
import { patternSegments } from '../surface-pattern/lines.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: Vec2) => ({ x: r1(p.x), y: r1(p.y) });
const FACE = { type: 'string', description: 'klíč plochy (surface.faces)' } as const;

function facesOf(m: Model, elementId: string): ElementFace[] {
  const el = m.elements[elementId] ?? fail('not-found', `Prvek ${elementId} neexistuje`);
  return elementFaces(m, el);
}

function oneFace(m: Model, elementId: string, key: string): ElementFace {
  const faces = facesOf(m, elementId);
  return faces.find((f) => f.key === key) ?? fail('not-found', `Plocha ${key} neexistuje`);
}

/** Povrchová šrafa platného povrchu plochy (bez ohledu na styl a měřítko), nebo null. */
function facePattern(m: Model, f: ElementFace) {
  const look = f.appearanceId ? findAppearance(m.display, f.appearanceId) : undefined;
  const hatch = look?.hatchId ? findHatch(m.display, look.hatchId) : undefined;
  if (!look || hatch?.units !== 'model') return null;
  return { hatch, angle: look.angle };
}

export const surfaceFaces = defineQuery<{ elementId: string }, unknown>({
  name: 'surface.faces',
  label: 'Plochy prvku',
  description:
    'Vnější plochy prvku s povrchem: key (stěna ref / opp, deska top, střecha plane:<i> = index okapové ' +
    'hrany), area m² (bez otvorů), materialId / materialName = materiál krajní vrstvy, appearanceId / ' +
    'appearanceName = platný povrch a source (layer = výchozí povrch materiálu, paint = přetřeno ' +
    'surface.paint), hatchId povrchové šrafy (null = povrch ji nemá), angle (natočení povrchu + ' +
    'ruční), origin = ruční posun počátku vůči automatickému bodu (null = automaticky; bod je levý dolní ' +
    'roh líce, začátek nejdelší hrany desky, začátek okapu), normal = normála ven, edges = hrany obrysu ' +
    'plochy v (u, v) mm (index pro surface.setPattern › alignEdge).',
  group: 'Povrchy',
  params: S.object({ elementId: S.id }, ['elementId']),
  run: (m, p) =>
    facesOf(m, p.elementId).map((f) => {
      const mat = f.layerMaterialId ? m.materials[f.layerMaterialId] : undefined;
      const look = f.appearanceId ? findAppearance(m.display, f.appearanceId) : undefined;
      const pattern = facePattern(m, f);
      return {
        key: f.key,
        area: Math.round(faceArea(f) * 100) / 100,
        materialId: f.layerMaterialId,
        materialName: mat?.name ?? null,
        appearanceId: f.appearanceId,
        appearanceName: look?.name ?? null,
        source: f.painted ? 'paint' : 'layer',
        hatchId: pattern ? pattern.hatch.id : null,
        angle: r1((pattern?.angle ?? 0) + (f.override?.angle ?? 0)),
        origin: f.override?.origin ? pt(f.override.origin) : null,
        normal: { x: r1(f.n.x * 1000) / 1000, y: r1(f.n.y * 1000) / 1000, z: r1(f.n.z * 1000) / 1000 },
        edges: (f.region[0]?.outer ?? []).map(pt),
      };
    }),
});

export const surfacePatternLines = defineQuery<{ elementId: string; face: string }, unknown>({
  name: 'surface.patternLines',
  label: 'Čáry vzoru plochy',
  description:
    'Úsečky povrchové šrafy jedné plochy prvku v souřadnicích plochy (u, v) mm – jako covering.joints: ' +
    'count = počet úseček, lines = [{a, b}] (nejvýš 200), bez ohledu na styl a měřítko. Kontrola po ' +
    'surface.paint / setPattern (např. počet prken = délka / šířka dílce).',
  group: 'Povrchy',
  params: S.object({ elementId: S.id, face: FACE }, ['elementId', 'face']),
  run(m, p) {
    const f = oneFace(m, p.elementId, p.face);
    const pattern = facePattern(m, f);
    if (!pattern) return { count: 0, lines: [] };
    const segs = patternSegments([...f.region], pattern.hatch, facePlace(f, pattern));
    return { count: segs.length, lines: segs.slice(0, 200).map((s) => ({ a: pt(s.a), b: pt(s.b) })) };
  },
});

export const surfaceOriginPoints = defineQuery<{ elementId: string; face: string }, unknown>({
  name: 'surface.originPoints',
  label: 'Body počátku vzoru plochy',
  description:
    'Body k přichycení počátku povrchové šrafy plochy prvku (jako covering.originPoints): origin = ' +
    'počátek (automatický bod + ruční posun), box = rozsah plochy v (u, v), snaps.u / snaps.v = hodnoty ' +
    'po osách (hrana plochy, střed, hrana otvoru – parapet, nadpraží, ostění). Posun: surface.setPattern ' +
    's origin = {x: hodnota u, y: hodnota v}.',
  group: 'Povrchy',
  params: S.object({ elementId: S.id, face: FACE }, ['elementId', 'face']),
  run(m, p) {
    const f = oneFace(m, p.elementId, p.face);
    const outer = f.region.flatMap((g) => g.outer);
    const holes = f.region.flatMap((g) => g.holes.flat());
    const box = {
      u0: Math.min(...outer.map((q) => q.x)),
      v0: Math.min(...outer.map((q) => q.y)),
      u1: Math.max(...outer.map((q) => q.x)),
      v1: Math.max(...outer.map((q) => q.y)),
    };
    const axis = (lo: number, hi: number, inner: number[]) => {
      const out = [
        { value: lo, label: 'hrana plochy' },
        { value: (lo + hi) / 2, label: 'střed plochy' },
        { value: hi, label: 'hrana plochy' },
        ...inner.map((value) => ({ value, label: 'hrana otvoru' })),
      ];
      return out
        .filter((s, i) => out.findIndex((x) => Math.abs(x.value - s.value) < 0.5) === i)
        .map((s) => ({ value: r1(s.value), label: s.label }));
    };
    return {
      origin: pt(f.override?.origin ?? { x: 0, y: 0 }),
      box: { u0: r1(box.u0), v0: r1(box.v0), u1: r1(box.u1), v1: r1(box.v1) },
      snaps: {
        u: axis(
          box.u0,
          box.u1,
          holes.map((q) => q.x),
        ),
        v: axis(
          box.v0,
          box.v1,
          holes.map((q) => q.y),
        ),
      },
    };
  },
});

export const SURFACE_QUERIES = [surfaceFaces, surfacePatternLines, surfaceOriginPoints];
