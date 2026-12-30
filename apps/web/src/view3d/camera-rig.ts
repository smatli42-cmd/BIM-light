// Kamery 3D okna: perspektiva a axonometrie (rovnoběžné promítání, Persp. / Axon. v Arditu). Obě mají
// osu Z nahoru; při přepnutí se zachová směr pohledu i velikost obrazu v cíli. Ovládání OrbitControls
// (levé tlačítko otáčí nebo posouvá podle nástroje, pravé posouvá, kolečko přibližuje ke kurzoru).
import { Box3, MOUSE, OrthographicCamera, PerspectiveCamera, Sphere, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { focalOf, fovOf, type Camera3d, type Point3, type Projection3d } from '@bim-light/core';

/** Směr pohledu při „Zobrazit vše“: od jihovýchodu shora (axonometrie jako výchozí 3D v Archicadu). */
const VIEW_DIR = new Vector3(1, -1.3, 0.9).normalize();

/** mm modelu → m scény. */
const M = 0.001;
const DEG = Math.PI / 180;

/** Směr ke kameře; přesně shora musí mít nepatrný sklon k jihu, jinak ovládání neví, kde je sever. */
function towards(d: Point3): Vector3 {
  const v = new Vector3(d.x, d.y, d.z).normalize();
  return Math.hypot(v.x, v.y) < 1e-6 ? v.setY(-1e-5).normalize() : v;
}

/** Nejbližší vzdálená rovina (m): po přiblížení na malý kus nesmí zmizet zbytek stavby. */
const REACH = 500;

export type DragTool = 'orbit' | 'pan';

export class CameraRig {
  readonly persp = new PerspectiveCamera(40, 1, 0.05, 5000);
  readonly ortho = new OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  readonly controls: OrbitControls;
  private aspect = 1;

  /** Dokument, na který OrbitControls při vzniku přihlásily klávesy. */
  private readonly page: Node;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    onChange: () => void,
  ) {
    this.page = canvas.getRootNode();
    for (const c of [this.persp, this.ortho]) c.up.set(0, 0, 1);
    this.persp.position.set(20, -26, 18);
    this.controls = new OrbitControls(this.persp, canvas);
    this.controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.PAN };
    this.controls.zoomToCursor = true;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('change', () => {
      this.fitNear();
      onChange();
    });
  }

  /**
   * OrbitControls hledají dokument podle plátna. Při zavření okna už plátno na stránce není, klávesy by zůstaly
   * přihlášené a držely by v paměti celé zavřené okno.
   */
  dispose() {
    this.canvas.getRootNode = () => this.page;
    this.controls.dispose();
  }

  /**
   * Blízká rovina perspektivy podle vzdálenosti k cíli (1/300): hloubka má pak dost přesnosti, aby se
   * blízké plochy (povrch 1 mm před lícem, vrstvy) nebily, a přiblížení k detailu ho neořízne.
   */
  private fitNear() {
    const c = this.persp;
    if (this.controls.object !== c) return;
    const near = Math.max(0.01, c.position.distanceTo(this.controls.target) / 300);
    if (Math.abs(near - c.near) / c.near < 0.2) return;
    c.near = near;
    c.updateProjectionMatrix();
  }

  get camera(): PerspectiveCamera | OrthographicCamera {
    return this.controls.object as PerspectiveCamera | OrthographicCamera;
  }

  get projection(): Projection3d {
    return this.camera === this.ortho ? 'axonometric' : 'perspective';
  }

  /** Levé tlačítko: otáčet, nebo posouvat (ruka). */
  setDragTool(t: DragTool) {
    this.controls.mouseButtons = {
      ...this.controls.mouseButtons,
      LEFT: t === 'pan' ? MOUSE.PAN : MOUSE.ROTATE,
    };
  }

  /** Výška obrazu v cíli (m) – stejná velikost po přepnutí projekce. */
  private viewHeight(): number {
    const c = this.camera;
    if (c instanceof OrthographicCamera) return (c.top - c.bottom) / c.zoom;
    const dist = c.position.distanceTo(this.controls.target);
    return 2 * dist * Math.tan((c.fov * Math.PI) / 360);
  }

  private frameOrtho(height: number) {
    const o = this.ortho;
    o.top = height / 2;
    o.bottom = -height / 2;
    o.left = (-height / 2) * this.aspect;
    o.right = (height / 2) * this.aspect;
    o.zoom = 1;
    o.updateProjectionMatrix();
  }

  setProjection(p: Projection3d) {
    if (p === this.projection) return;
    const h = this.viewHeight();
    const from = this.camera;
    const dir = from.position.clone().sub(this.controls.target).normalize();
    const to = p === 'axonometric' ? this.ortho : this.persp;
    if (to === this.ortho) {
      this.frameOrtho(h);
      // Rovnoběžná kamera stojí daleko, aby blízké a vzdálené roviny nic neořízly.
      to.position.copy(this.controls.target).addScaledVector(dir, Math.max(h * 4, 50));
    } else {
      const dist = h / (2 * Math.tan((this.persp.fov * Math.PI) / 360));
      to.position.copy(this.controls.target).addScaledVector(dir, dist);
      this.persp.near = Math.max(0.01, dist / 300);
      this.persp.far = Math.max(dist * 20, REACH);
      this.persp.updateProjectionMatrix();
    }
    this.controls.object = to;
    this.controls.update();
  }

  resize(width: number, height: number) {
    this.aspect = width / height;
    this.persp.aspect = this.aspect;
    this.persp.updateProjectionMatrix();
    const o = this.ortho;
    const h = o.top - o.bottom;
    o.left = (-h / 2) * this.aspect;
    o.right = (h / 2) * this.aspect;
    o.updateProjectionMatrix();
  }

  /** Přiblíží kameru na obsah `box` (m) ze směru `dir` (od obsahu ke kameře). */
  fit(box: Box3, dir = VIEW_DIR) {
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new Sphere());
    const fov = (this.persp.fov * Math.PI) / 180;
    const fovMin = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * this.aspect));
    const dist = (sphere.radius / Math.sin(fovMin / 2)) * 1.05;
    this.controls.target.copy(sphere.center);
    const c = this.camera;
    if (c instanceof OrthographicCamera) {
      const h = (sphere.radius * 2.1) / Math.min(1, this.aspect);
      this.frameOrtho(h);
      c.position.copy(sphere.center).addScaledVector(dir, Math.max(h * 4, 50));
      c.near = -Math.max(sphere.radius * 20, REACH);
      // Kamera stojí aspoň 50 m daleko, vzdálená rovina musí být až za obsahem.
      c.far = c.position.distanceTo(sphere.center) + Math.max(sphere.radius * 20, REACH);
    } else {
      c.position.copy(sphere.center).addScaledVector(dir, dist);
      c.near = Math.max(0.01, dist / 300);
      c.far = Math.max(dist * 20, REACH);
    }
    c.updateProjectionMatrix();
    this.controls.update();
  }

  /** Přiblíží na obsah z hotového směru (osy modelu). */
  fitFrom(box: Box3, from: Point3) {
    this.fit(box, towards(from));
  }

  /** Kamera okna v mm modelu, jak ji ukládá 3D pohled. */
  state(): Camera3d {
    const mm = (v: Vector3): Point3 => ({ x: v.x / M, y: v.y / M, z: v.z / M });
    return {
      position: mm(this.camera.position),
      target: mm(this.controls.target),
      focalLength: focalOf(this.persp.fov * DEG),
      height: this.viewHeight() / M,
      aspect: this.aspect,
    };
  }

  /** Nastaví uloženou kameru (poloha, cíl, ohnisko nebo přiblížení). */
  restore(c: Camera3d, p: Projection3d) {
    this.setProjection(p);
    const target = new Vector3(c.target.x, c.target.y, c.target.z).multiplyScalar(M);
    const back = new Vector3(c.position.x, c.position.y, c.position.z).multiplyScalar(M).sub(target);
    const dist = back.length();
    const dir = towards(back);
    this.controls.target.copy(target);
    this.persp.fov = fovOf(c.focalLength) / DEG;
    if (p === 'axonometric') {
      this.frameOrtho(c.height * M);
      this.ortho.position.copy(target).addScaledVector(dir, Math.max(dist, c.height * M * 4, 50));
    } else {
      this.persp.position.copy(target).addScaledVector(dir, dist);
      this.persp.near = Math.max(0.01, dist / 300);
      this.persp.far = Math.max(this.persp.far, dist * 20);
    }
    this.persp.updateProjectionMatrix();
    this.controls.update();
  }

  /**
   * Natočí kameru vodorovně do směru `dir` (cíl a vzdálenost zůstanou) – pohled kolmo na rovinu řezu
   * (Revit „Orient to View“).
   */
  lookAlong(dir: Vector3) {
    const d = dir.clone().setZ(0);
    if (d.lengthSq() < 1e-9) return;
    const c = this.camera;
    const dist = c.position.distanceTo(this.controls.target);
    c.position.copy(this.controls.target).addScaledVector(d.normalize(), -dist);
    this.controls.update();
  }

  /** Vodorovný směr pohledu (jednotkový, z = 0). */
  horizontalDir(): Vector3 {
    const d = this.controls.target.clone().sub(this.camera.position).setZ(0);
    return d.lengthSq() > 1e-9 ? d.normalize() : new Vector3(0, 1, 0);
  }
}
