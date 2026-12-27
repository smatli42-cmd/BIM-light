// Převod těles (view3d/solids.ts) na geometrii three.js: každý pás vrstvy = vytažený obrys s dírami. Sítě prvku
// a obrysové hrany skládá element-node.ts, celou scénu gpu-scene.ts. Vzhled podle režimu zobrazení 3D pohledu
// (materiály, bílý model, čárový, skryté hrany, skica), oblouky hladce stínované (normals.ts), rovina řezu ořízne plochy i hrany, stíny volitelně.
// Jednotky: model v mm, scéna v metrech (přesnost GPU).
import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Path,
  type Plane,
  Shape,
  type Material,
  SRGBColorSpace,
  TextureLoader,
} from 'three';
import { mixColor, type RenderMode3d } from '@bim-light/core';
import type { MultiPolygon, Ring } from 'polygon-clipping';
import type { Slab } from '@bim-light/core/solids-3d';
import { addReadyNormals } from './ready-normals.ts';
import { hasCurve, smoothNormals } from './normals.ts';
import { asContour } from './silhouette-lines.ts';

export const MM = 0.001;

function toPath<T extends Path>(target: T, r: Ring): T {
  const pts = r.length > 1 && r[0]?.[0] === r.at(-1)?.[0] && r[0]?.[1] === r.at(-1)?.[1] ? r.slice(0, -1) : r;
  pts.forEach(([x, y], i) => (i ? target.lineTo(x * MM, y * MM) : target.moveTo(x * MM, y * MM)));
  target.closePath();
  return target;
}

function shapesOf(mp: MultiPolygon): Shape[] {
  return mp.flatMap(([outer, ...holes]) => {
    if (!outer) return [];
    const s = toPath(new Shape(), outer);
    s.holes = holes.map((h) => toPath(new Path(), h));
    return [s];
  });
}

/** Vzhled scény: režim zobrazení, barva pozadí a písma (motiv), rovina řezu, stíny. */
export interface Look {
  readonly mode: RenderMode3d;
  readonly background: string;
  readonly ink: string;
  readonly clip: readonly Plane[];
  readonly shadows: boolean;
}

export const DEFAULT_LOOK: Look = {
  mode: 'materials',
  background: '#ffffff',
  ink: '#1e1e1e',
  clip: [],
  shadows: false,
};

/** Posun čar spár v hloubce (NDC) ke kameře – aby vyhrály nad povrchem s polygon offsetem. */
export const JOINT_DEPTH_BIAS = 2e-5;

/** Barva bílého modelu a skici. */
const WHITE = '#f4f3ef';
/** Vlastní jas bílého modelu: plochy na slunci skoro bílé, ve stínu světle šedé (jako v Arditu). */
const GLOW = '#5c5c58';

/** Materiály podle barvy (sdílené mezi tělesy stejné barvy) a podle vzhledu scény. */
export class Materials {
  private readonly faces = new Map<string, MeshLambertMaterial | MeshBasicMaterial>();
  private readonly lines = new Map<string, LineBasicMaterial>();

  /** `redraw` = obrázek na desce se načetl, okno se má překreslit. */
  constructor(
    readonly look: Look = DEFAULT_LOOK,
    private readonly redraw: () => void = () => {},
  ) {}

  private makeFace(color: string, opacity: number, front: boolean) {
    const { mode, background } = this.look;
    const transparent = opacity < 1;
    const m =
      mode === 'hidden-lines' || mode === 'wireframe'
        ? new MeshBasicMaterial({ color: background, transparent, opacity })
        : mode === 'materials'
          ? new MeshLambertMaterial({ color, transparent, opacity })
          : new MeshLambertMaterial({ color: WHITE, emissive: GLOW, transparent, opacity });
    // Čárový režim: plochy se nekreslí, ale výběr kliknutím na ně dál funguje.
    m.visible = mode !== 'wireframe';
    m.depthWrite = !transparent;
    // Hrany se kreslí přes plochy bez „cik-cak“ (polygonOffset odsune plochy dozadu); povrchy místností
    // (`front`) naopak dopředu, aby vždy vyhrály nad lícem stěny i na dálku.
    m.polygonOffset = true;
    m.polygonOffsetFactor = front ? -2 : 1;
    m.polygonOffsetUnits = front ? -8 : 1;
    m.clippingPlanes = [...this.look.clip];
    // Odříznutá část nevrhá stín.
    m.clipShadows = true;
    return m;
  }

  face(color: string, opacity: number, front = false): MeshLambertMaterial | MeshBasicMaterial {
    const key = `${color}|${opacity}|${front}`;
    let m = this.faces.get(key);
    if (!m) this.faces.set(key, (m = this.makeFace(color, opacity, front)));
    return m;
  }

  /** Grafika na desce (atyp A6): vždy nad deskou; v režimech bez barev barvou čar, obrázek PNG zůstane obrázkem. */
  decal(color: string, opacity: number, image?: string): MeshLambertMaterial | MeshBasicMaterial {
    const key = `decal|${color}|${opacity}|${image ?? ''}`;
    const have = this.faces.get(key);
    if (have) return have;
    const plain = this.look.mode === 'materials' || this.look.mode === 'wireframe' || !!image;
    const m = plain
      ? this.makeFace(color, opacity, true)
      : new MeshBasicMaterial({ color: this.lineColor(color), clippingPlanes: [...this.look.clip] });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -4;
    if (image) {
      m.map = new TextureLoader().load(image, () => this.redraw());
      m.map.colorSpace = SRGBColorSpace;
      m.map.anisotropy = 8;
      m.transparent = true;
    }
    this.faces.set(key, m);
    return m;
  }

  private lineColor(color: string): string {
    const { mode, ink } = this.look;
    if (mode === 'materials' || mode === 'wireframe') return mixColor(color, 0, 0.6);
    const light = parseInt(ink.slice(1, 3), 16) > 128;
    return mode === 'white' ? mixColor(ink, light ? 0 : 255, 0.45) : ink;
  }

  line(color: string): LineBasicMaterial {
    const c = this.lineColor(color);
    let m = this.lines.get(c);
    if (!m) {
      m = new LineBasicMaterial({ color: c, clippingPlanes: [...this.look.clip] });
      this.lines.set(c, m);
    }
    return m;
  }

  /** Silueta oblého tělesa: stejná čára jako obrysové hrany, viditelná jen na obrysu z pohledu kamery. */
  contour(color: string): LineBasicMaterial {
    const c = this.lineColor(color);
    const key = `contour|${c}`;
    let m = this.lines.get(key);
    if (!m) {
      m = asContour(new LineBasicMaterial({ color: c, clippingPlanes: [...this.look.clip] }));
      this.lines.set(key, m);
    }
    return m;
  }

  /**
   * Čára spáry na povrchu místnosti: barva z funkce grafiky beze změny. Čáry nemají polygon offset, proto
   * se v shaderu posunou v hloubce mírně ke kameře (jako povrch, `front`), aby nad povrchem nezmizely.
   */
  joint(color: string): LineBasicMaterial {
    const key = `joint|${color}`;
    let m = this.lines.get(key);
    if (!m) {
      m = new LineBasicMaterial({ color, clippingPlanes: [...this.look.clip] });
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n\tgl_Position.z -= JOINT_BIAS * gl_Position.w;',
        );
        sh.vertexShader = `#define JOINT_BIAS ${JOINT_DEPTH_BIAS.toExponential()}\n${sh.vertexShader}`;
      };
      m.customProgramCacheKey = () => 'joint-line';
      this.lines.set(key, m);
    }
    return m;
  }

  /** Uvolní materiály, které už žádná síť nepoužívá (změněná barva, smazaný prvek). */
  sweep(used: ReadonlySet<Material>) {
    for (const map of [this.faces, this.lines])
      for (const [key, m] of map)
        if (!used.has(m)) {
          free(m);
          map.delete(key);
        }
  }

  get size(): number {
    return this.faces.size + this.lines.size;
  }

  dispose() {
    for (const m of [...this.faces.values(), ...this.lines.values()]) free(m);
    this.faces.clear();
    this.lines.clear();
  }
}

/** Uvolní materiál i jeho obrázek. */
function free(m: MeshLambertMaterial | MeshBasicMaterial | LineBasicMaterial) {
  m.map?.dispose();
  m.dispose();
}

/** Geometrie obecného tělesa z trojúhelníků (mm → m), oblouky hladce; síť předmětu má normály hotové. */
export function meshGeometry(mesh: readonly number[], uv?: readonly number[]): BufferGeometry {
  const geo = new BufferGeometry();
  geo.setAttribute(
    'position',
    new Float32BufferAttribute(
      mesh.map((v) => v * MM),
      3,
    ),
  );
  if (uv) geo.setAttribute('uv', new Float32BufferAttribute([...uv], 2));
  return addReadyNormals(geo, mesh) ? geo : smoothNormals(geo);
}

/** Geometrie pásu vrstvy: vytažený obrys s dírami (mm → m). */
export function slabGeometry(slab: Slab): BufferGeometry {
  const geo = new ExtrudeGeometry(shapesOf(slab.shape), {
    depth: (slab.z1 - slab.z0) * MM,
    bevelEnabled: false,
  });
  geo.translate(0, 0, slab.z0 * MM);
  return hasCurve(slab.shape) ? smoothNormals(geo) : geo;
}

/** Uvolní geometrie skupiny (materiály patří Materials). */
export function disposeGroup(g: Group) {
  g.traverse((o) => {
    const geo = (o as { geometry?: BufferGeometry }).geometry;
    geo?.dispose();
  });
}
