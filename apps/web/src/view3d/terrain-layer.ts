// Terén ve 3D scéně (navrh-teren T1a): povrch, zemina na boku, vrstevnice a hranice parcel z jádra
// (terrain/surface-3d.ts). Je mimo sítě prvků – projekt bez terénu nemá ve scéně nic navíc. Scéna v metrech.
import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import {
  toJtsk,
  type Georeference,
  type SiteImage,
  type TerrainColors,
  type TerrainShape,
} from '@bim-light/core';
import { DEFAULT_LOOK, Materials, MM, type Look } from './mesh.ts';

export interface TerrainContent {
  readonly shape: TerrainShape;
  readonly colors: TerrainColors;
  readonly georef: Georeference;
  /** Letecký snímek na povrchu, nebo null = barva. */
  readonly photo: Omit<SiteImage, 'id'> | null;
  readonly contours: boolean;
  readonly parcels: boolean;
}

/** Tloušťky čar na terénu v px obrazovky (vrstevnice, každá pátá, hranice parcel). */
const PX = { contour: 1.3, main: 2.8, parcel: 1.4 } as const;
/** Čáry leží kousek nad povrchem, aby je na svahu nepřekryl (m). */
const LIFT = 0.03;

const scaled = (mm: readonly number[], lift = 0) => mm.map((v, i) => v * MM + (i % 3 === 2 ? lift : 0));

export class TerrainLayer {
  readonly group = new Group();
  /** Plochy pro výběr klikem. */
  surfaces: Mesh[] = [];
  private mats = new Materials(DEFAULT_LOOK);
  private own: Material[] = [];
  private lookKey = '';
  private clip: Look['clip'] = [];
  private content: TerrainContent | null = null;
  private texture: { data: string; map: Texture } | null = null;

  /** `redraw` = snímek se načetl, okno se má překreslit. */
  constructor(private readonly redraw: () => void) {}

  set(content: TerrainContent | null) {
    if (content === this.content) return;
    this.content = content;
    this.build();
  }

  setLook(look: Look) {
    // Tažení roviny řezu mění jen ořez: ten se přepíše hotovým materiálům, terén se znovu nestaví.
    this.clip = look.clip;
    const key = JSON.stringify([look.mode, look.background, look.ink]);
    if (key === this.lookKey) return this.applyClip();
    this.lookKey = key;
    this.mats.dispose();
    this.mats = new Materials(look);
    if (this.content) this.build();
  }

  get shown(): boolean {
    return this.surfaces.length > 0;
  }

  /** Obálka terénu (m); bez terénu prázdná. */
  bounds(): Box3 {
    const box = new Box3();
    for (const m of this.surfaces) box.expandByObject(m);
    return box;
  }

  private build() {
    this.clear();
    const c = this.content;
    if (!c || (!c.shape.top.length && !c.shape.soil.length)) return;
    this.surfaces = [this.top(c), this.soil(c)];
    this.group.add(...this.surfaces);
    if (c.contours) {
      this.lines(c.shape.contours, c.colors.contour, PX.contour);
      this.lines(c.shape.mainContours, c.colors.contour, PX.main);
    }
    if (c.parcels) this.lines(c.shape.parcels, c.colors.parcel, PX.parcel);
    this.applyClip();
  }

  private applyClip() {
    for (const o of this.group.children as (Object3D & { material: Material })[])
      o.material.clippingPlanes = [...this.clip];
  }

  private top(c: TerrainContent): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(scaled(c.shape.top), 3));
    g.setAttribute('normal', new Float32BufferAttribute(c.shape.normals, 3));
    const base = this.mats.face(c.colors.surface, c.colors.opacity);
    const mesh = new Mesh<BufferGeometry, Material>(g, base);
    mesh.receiveShadow = true;
    if (c.photo && this.mats.look.mode === 'materials') {
      g.setAttribute('uv', new Float32BufferAttribute(photoUv(c, c.photo), 2));
      const m = base.clone() as MeshLambertMaterial;
      m.color.set('#ffffff');
      m.map = this.photo(c.photo.data);
      this.own.push(m);
      mesh.material = m;
    }
    return mesh;
  }

  private soil(c: TerrainContent): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(scaled(c.shape.soil), 3));
    g.computeVertexNormals();
    return new Mesh(g, this.mats.face(c.colors.soil, c.colors.opacity));
  }

  private photo(data: string): Texture {
    if (this.texture?.data === data) return this.texture.map;
    this.texture?.map.dispose();
    const map = new TextureLoader().load(data, () => this.redraw());
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    this.texture = { data, map };
    return map;
  }

  private lines(mm: readonly number[], color: string, width: number) {
    if (!mm.length) return;
    const { mode } = this.mats.look;
    // V režimech bez barev má terén čáry stejné jako stavba.
    const ink = mode === 'materials' ? color : `#${this.mats.line(color).color.getHexString()}`;
    const m = new LineMaterial({ color: ink, linewidth: width });
    const g = new LineSegmentsGeometry();
    g.setPositions(scaled(mm, LIFT));
    this.own.push(m);
    this.group.add(new LineSegments2(g, m));
  }

  private clear() {
    for (const o of this.group.children as (Object3D & { geometry: BufferGeometry })[]) o.geometry.dispose();
    this.group.clear();
    for (const m of this.own) m.dispose();
    this.own = [];
    this.surfaces = [];
  }

  dispose() {
    this.clear();
    this.texture?.map.dispose();
    this.mats.dispose();
  }
}

/** Poloha bodů povrchu na snímku (snímek leží severem nahoru v S-JTSK). */
function photoUv({ shape, georef }: TerrainContent, { box }: Pick<SiteImage, 'box'>): number[] {
  const uv: number[] = [];
  for (let i = 0; i < shape.top.length; i += 3) {
    const [e, n] = toJtsk(georef, { x: shape.top[i] as number, y: shape.top[i + 1] as number });
    uv.push((e - box.x0) / (box.x1 - box.x0), (n - box.y0) / (box.y1 - box.y0));
  }
  return uv;
}
