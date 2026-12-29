// Jeden prvek ve scéně 3D okna (nález 55-1): skupina jeho sítí a obrysových hran, která se po změně modelu upraví
// místo vytvoření znovu. Síť se vymění, jen když se liší tvar tělesa; barva a vzhled jen přepnou materiál. Hrany
// závisí i na tělesech jiných prvků, která se prvku dotýkají (uvnitř nich se hrany skrývají).
import { BufferGeometry, Float32BufferAttribute, Group, LineSegments, type Material, Mesh } from 'three';
import { boxed, elementEdges, maskSegments, type Boxed } from './element-edges.ts';
import type { Segments } from './edges.ts';
import { geometryMemo } from './geometry-memo.ts';
import { sameData, sameList, sameMesh, sameSolid, type Slab, type Solid } from '@bim-light/core/solids-3d';
import { meshGeometry, MM, slabGeometry, type Materials } from './mesh.ts';
import { contourGeometry, type Contour } from './silhouette-lines.ts';
import { sketchSegments } from './sketch.ts';

/** Z čeho je síť: pás vrstvy, nebo trojúhelníky obecného tělesa. */
type Source = Slab | readonly number[];
type EdgeMask = NonNullable<Solid['edgeMask']>;

interface Part {
  readonly source: Source;
  readonly mesh: Mesh<BufferGeometry, Material>;
}

const shapes = geometryMemo();
const contours = geometryMemo();

/** Hrany prvku podle prvního tělesa – po novém otevření 3D okna se nepočítají znovu. */
const edgeSegments = new WeakMap<Solid, { readonly key: readonly unknown[]; readonly segs: Segments }>();

const boxes = new WeakMap<Slab, Boxed>();

/** Pás s obálkou (pamatuje se – pás se nemění). */
function boxOf(s: Slab): Boxed {
  let b = boxes.get(s);
  if (!b) boxes.set(s, (b = boxed(s)));
  return b;
}

/** Vůle při hledání dotýkajících se těles (mm); přesnou kontrolu dělá výpočet hran. */
const NEAR = 1;

const touches = (a: Boxed['box'], b: Boxed['box']) =>
  [0, 1, 2].every(
    (k) => (a[k] as number) <= (b[k + 3] as number) + NEAR && (a[k + 3] as number) >= (b[k] as number) - NEAR,
  );

const join = (list: readonly Boxed[]): Boxed['box'] | null => {
  if (!list.length) return null;
  const at = (k: number, f: (...n: number[]) => number) =>
    list.reduce((v, x) => f(v, x.box[k] as number), (list[0] as Boxed).box[k] as number);
  return [
    at(0, Math.min),
    at(1, Math.min),
    at(2, Math.min),
    at(3, Math.max),
    at(4, Math.max),
    at(5, Math.max),
  ];
};

const isMesh = (s: Source): s is readonly number[] => Array.isArray(s);

const sameSource = (a: Source, b: Source) => (isMesh(a) && isMesh(b) ? sameMesh(a, b) : sameData(a, b));

const faceOf = (s: Solid, mats: Materials) =>
  s.decal ? mats.decal(s.color, s.opacity, s.image?.data) : mats.face(s.color, s.opacity);

export class ElementNode {
  readonly group = new Group();
  private parts: Part[] = [];
  private lines: LineSegments | null = null;
  /** Silueta oblých těles; mění se jen s jejich sítí, ne s pohledem. */
  private contour: LineSegments | null = null;
  private round: readonly Contour[] = [];
  private edgeKey: readonly unknown[] = [];
  private edgeData: readonly number[] = [];
  private edgeSketch = false;
  private solids: readonly Solid[] = [];
  /** Pásy prvku s obálkami a obálka celku (hledání dotýkajících se prvků). */
  slabs: readonly Boxed[] = [];
  box: Boxed['box'] | null = null;

  constructor(readonly id: string) {}

  /** Převezme tělesa prvku: stejné sítě nechá, změněné vymění, přebytečné uvolní. */
  setSolids(solids: readonly Solid[], mats: Materials) {
    const same =
      this.solids.length === solids.length && solids.every((s, i) => sameSolid(this.solids[i] as Solid, s));
    if (!same) {
      this.solids = solids;
      this.group.userData = { elementId: this.id, color: solids[0]?.color };
      this.setParts(mats);
      this.slabs = solids.flatMap((s) => s.slabs.map(boxOf));
      this.box = join(this.slabs);
    }
    this.dress(mats);
  }

  /** Sítě ploch v pořadí těles (pořadí kreslení). */
  get faces(): readonly Mesh[] {
    return this.parts.map((p) => p.mesh);
  }

  /** Čáry prvku: obrysové hrany a silueta oblých těles. */
  get edges(): readonly LineSegments[] {
    return [this.lines, this.contour].filter((x) => x !== null);
  }

  private setParts(mats: Materials) {
    const wanted = this.solids.flatMap((solid) =>
      [...(solid.mesh?.length ? [solid.mesh] : []), ...solid.slabs].map((source) => ({ solid, source })),
    );
    const free = new Set(this.parts);
    const take = (source: Source, i: number): Part | undefined => {
      const old = this.parts[i];
      const hit =
        old && free.has(old) && sameSource(old.source, source)
          ? old
          : [...free].find((p) => sameSource(p.source, source));
      if (hit) free.delete(hit);
      return hit;
    };
    this.parts = wanted.map(({ solid, source }, i) => {
      const hit = take(source, i);
      if (hit) {
        hit.mesh.userData = { elementId: this.id, solid };
        return hit;
      }
      const uv = solid.image?.uv;
      const geo = shapes(source, [uv], () =>
        isMesh(source) ? meshGeometry(source, uv) : slabGeometry(source),
      );
      const mesh = new Mesh<BufferGeometry, Material>(geo, faceOf(solid, mats));
      mesh.userData = { elementId: this.id, solid };
      return { source, mesh };
    });
    for (const p of free) p.mesh.geometry.dispose();
    this.group.clear();
    for (const p of this.parts) this.group.add(p.mesh);
    for (const l of this.edges) this.group.add(l);
  }

  /** Vlastní materiály a stíny podle vzhledu scény; na síť je dá až `highlight`. */
  private dress(mats: Materials) {
    for (const { mesh } of this.parts) {
      const s = mesh.userData.solid as Solid;
      mesh.userData.base = faceOf(s, mats);
      mesh.castShadow = mats.look.shadows && s.opacity >= 1 && !s.decal;
      mesh.receiveShadow = mats.look.shadows;
    }
  }

  /** Pásy ostatních prvků, které se prvku dotýkají. */
  private touching(all: Iterable<ElementNode>): Boxed[] {
    const own = this.box;
    if (!own) return [];
    const out: Boxed[] = [];
    for (const n of all)
      if (n !== this && n.box && touches(own, n.box))
        for (const s of n.slabs) if (touches(own, s.box)) out.push(s);
    return out;
  }

  /** Obrysové hrany: přepočtou se, jen když se liší prvek, jeho okolí nebo režim Skica. */
  setEdges(all: Iterable<ElementNode>, mats: Materials) {
    this.setContour(mats);
    const sketch = mats.look.mode === 'sketch';
    const near = this.touching(all);
    const own = this.solids.flatMap((s) => (s.edges ? [s.edges] : []));
    const masks = this.solids.flatMap((s) => (s.edgeMask ? [s.edgeMask] : []));
    const key = [sketch, this.slabs, own, masks, near];
    const material = mats.line(this.group.userData.color as string);
    if (this.lines && sameList(this.edgeKey, key)) {
      this.lines.material = material;
      return;
    }
    this.edgeKey = key;
    const segs = this.segments(near, own, masks);
    // Soused se změnil, ale hrany vyšly stejně: na kartě zůstanou.
    if (this.lines && sameList(this.edgeData, segs) && this.edgeSketch === sketch) {
      this.lines.material = material;
      return;
    }
    this.edgeData = segs;
    this.edgeSketch = sketch;
    const geo = new BufferGeometry();
    const pos = (sketch ? sketchSegments(segs) : segs).map((v) => v * MM);
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    this.lines?.geometry.dispose();
    if (this.lines) this.group.remove(this.lines);
    this.lines = new LineSegments(geo, material);
    this.group.add(this.lines);
  }

  private segments(near: readonly Boxed[], own: readonly (readonly number[])[], masks: readonly EdgeMask[]) {
    const first = this.solids[0];
    const key = [this.slabs, own, masks, near];
    const kept = first && edgeSegments.get(first);
    if (kept && sameList(kept.key, key)) return kept.segs;
    const slabs = this.slabs.map((b) => b.slab);
    const segs = [...maskSegments(elementEdges(slabs, near), masks), ...own.flat()];
    if (first) edgeSegments.set(first, { key, segs });
    return segs;
  }

  /** Silueta oblých těles; stejná síť si nechá geometrii a jen přepne materiál. */
  private setContour(mats: Materials) {
    const round = this.solids.flatMap((s) =>
      s.round && s.mesh?.length ? [{ mesh: s.mesh, buried: s.buried, rounded: s.rounded }] : [],
    );
    if (!sameList(this.round, round)) {
      this.contour?.geometry.dispose();
      this.contour?.removeFromParent();
      const inputs = round.flatMap((c) => [c.mesh, c.buried, c.rounded]);
      const [first] = round;
      this.contour = first
        ? new LineSegments(contours(first.mesh, inputs, () => contourGeometry(round, MM)))
        : null;
      // Klik vybírá plochou; neviditelné hrany by paprsek jen zdržely.
      if (this.contour) this.group.add(Object.assign(this.contour, { raycast: () => {} }));
    }
    this.round = round;
    if (this.contour) this.contour.material = mats.contour(this.group.userData.color as string);
  }

  /** Zvýraznění výběru: plochy dostanou materiál výběru, jinak svůj. */
  highlight(selected: Material | null) {
    for (const { mesh } of this.parts) mesh.material = selected ?? (mesh.userData.base as Material);
  }

  dispose() {
    for (const p of this.parts) p.mesh.geometry.dispose();
    for (const l of this.edges) l.geometry.dispose();
  }
}
