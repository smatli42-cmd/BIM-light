// 3D okno (three.js): kamera s osou Z nahoru jako v modelu (perspektiva / axonometrie, view3d/camera-rig.ts),
// režim zobrazení, slunce a stíny, rovina řezu, mřížka, ořezový kvádr, procházka, výběr kliknutím
// a zvýraznění vybraných prvků. Kreslí jen na požádání (po změně kamery nebo scény), aby nebralo výkon půdorysu.
import {
  Box3,
  Color,
  type GridHelper,
  Group,
  MeshLambertMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Camera3d, CutPlane3d, Point3, Projection3d } from '@bim-light/core';
import { BoxGizmo, type HandleRef } from './box-gizmo.ts';
import { installHandles } from './handles.ts';
import { CameraRig } from './camera-rig.ts';
import { type Box3D, exactCut, type Sheet, type Solid } from '@bim-light/core/solids-3d';
import { clipPlaneOf, CutGizmo } from './cut-gizmo.ts';
import { makeGrid } from './grid.ts';
import { keepDrawOrder } from './draw-order.ts';
import { GpuScene } from './gpu-scene.ts';
import { DEFAULT_LOOK, type Look } from './mesh.ts';
import { SunLight } from './sun-light.ts';
import type { JointLines } from './joint-lines.ts';
import { Walk } from './walk.ts';
import { pickHits } from './pick-hits.ts';
import { type TerrainContent, TerrainLayer } from './terrain-layer.ts';

/** Vzhled scény z 3D pohledu (bez roviny řezu – ta má vlastní setCut). */
export type SceneLook = Omit<Look, 'clip'> & { readonly sunDir: Point3 };

/** Okolí stavby, na které dopadají stíny (m). */
const SUN_AROUND = 20;

export class Viewer {
  readonly renderer: WebGLRenderer;
  readonly rig: CameraRig;
  readonly walk: Walk;
  private readonly scene = new Scene();
  /** Sítě prvků, povrchů a spár; po změně se vymění jen ty, které se liší. */
  private readonly content: GpuScene;
  /** Dočasné kresby nad modelem (zvýraznění plochy při přetažení povrchu, face-highlight.ts). */
  readonly overlay = new Group();
  /** Terén (T1a); projekt bez terénu ho má prázdný. */
  readonly terrain = new TerrainLayer(() => this.render());
  private readonly selectedMat: MeshLambertMaterial;
  private frame = 0;
  /** Po dispose se nic nevykresluje (kontext je pryč). */
  private disposed = false;
  readonly gizmo: BoxGizmo;
  readonly cut: CutGizmo;
  private readonly offHandles: () => void;
  private readonly offContext: () => void;
  private readonly sun = new SunLight();
  private look: SceneLook = { ...DEFAULT_LOOK, sunDir: { x: -0.3, y: -0.6, z: 0.75 } };
  private grid: GridHelper | null = null;
  private gridKey = '';
  private liveCut = false;
  /** Které prvky jde kliknutím trefit (Zobrazit skryté prvky: jen skryté); null = všechny. */
  pickable: ((id: string) => boolean) | null = null;
  /** Po puštění úchytu ořezového kvádru: nový kvádr (mm). */
  onBoxChange: (box: Box3D) => void = () => {};
  /** Po puštění úchytu roviny řezu: nová rovina (mm). */
  onCutChange: (plane: CutPlane3d) => void = () => {};
  /** Procházka skončila (Esc). */
  onWalkEnd: () => void = () => {};
  /** Grafická karta zahodila obsah okna (`true`, uspání počítače, nový ovladač), nebo je zase k dispozici. */
  onLost: (lost: boolean) => void = () => {};

  constructor(
    readonly canvas: HTMLCanvasElement,
    colors: { background: string; selection: string },
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio || 1);
    this.renderer.localClippingEnabled = true;
    keepDrawOrder(this.renderer);
    this.scene.background = new Color(colors.background);
    this.selectedMat = new MeshLambertMaterial({ color: colors.selection });
    this.rig = new CameraRig(canvas, () => this.render());
    this.walk = new Walk(
      this.rig,
      canvas,
      () => this.render(),
      () => this.onWalkEnd(),
    );
    this.gizmo = new BoxGizmo(colors.selection);
    this.cut = new CutGizmo(colors.selection);
    // Až po pomůckách: ty se kreslí před obsahem scény.
    this.content = new GpuScene(this.selectedMat, () => this.render());
    this.scene.add(this.sun.group, this.root, this.overlay, this.gizmo.group, this.cut.group);
    this.scene.add(this.terrain.group);
    this.offHandles = installHandles(this);
    this.offContext = this.watchContext();
  }

  /** Po návratu grafické karty se okno samo překreslí – kreslí jen na požádání, jinak by zůstalo prázdné. */
  private watchContext(): () => void {
    const lost = () => this.onLost(true);
    const back = () => {
      this.onLost(false);
      this.render();
    };
    this.canvas.addEventListener('webglcontextlost', lost);
    this.canvas.addEventListener('webglcontextrestored', back);
    return () => {
      this.canvas.removeEventListener('webglcontextlost', lost);
      this.canvas.removeEventListener('webglcontextrestored', back);
    };
  }

  /** Skupiny prvků (`userData.elementId`), povrchů a spár. */
  get root(): Group {
    return this.content.root;
  }

  get camera() {
    return this.rig.camera;
  }

  /** Obsah scény (m), bez pomůcek. */
  bounds(): Box3 {
    return this.content.bounds().union(this.terrain.bounds());
  }

  /** Stavba bez okolního terénu (m); bez stavby celý obsah. */
  houseBounds(): Box3 {
    const house = this.content.bounds();
    return house.isEmpty() ? this.bounds() : house;
  }

  /** Terén pohledu; null = žádný. */
  setTerrain(terrain: TerrainContent | null) {
    if (!terrain && !this.terrain.shown) return;
    this.terrain.set(terrain);
    this.updateSun();
    this.render();
  }

  /** Stíny vrhá stavba: z terénu stačí okolí domu, stín pak zůstane ostrý. */
  private sunBounds(): Box3 {
    const house = this.content.bounds();
    if (!this.terrain.shown || house.isEmpty()) return this.bounds();
    return house.union(this.terrain.bounds().intersect(house.clone().expandByScalar(SUN_AROUND)));
  }

  /** Ořezový kvádr: obrys a úchyty (null = vypnutý). */
  setBox(box: Box3D | null) {
    this.gizmo.set(box);
    this.render();
  }

  /**
   * Rovina řezu (null = bez řezu): obdélník a úchyt. Svislou a vodorovnou rovinu ořízne přesně okno
   * (view3d/clip-plane.ts); obraz ji ořezává jen během tažení (`live`) a u šikmé roviny.
   */
  setCut(plane: CutPlane3d | null, live = false) {
    this.liveCut = live;
    const b = this.bounds();
    this.cut.set(plane, b.isEmpty() ? 20 : b.getSize(new Vector3()).length() * 0.8, live);
    this.applyLook();
  }

  /** Režim zobrazení, barvy motivu, stíny a směr ke slunci. */
  setLook(look: SceneLook) {
    this.look = look;
    this.scene.background = new Color(look.background);
    this.applyLook();
  }

  /** Vzhled do materiálů scény (tvary zůstanou), slunce podle obsahu. */
  private applyLook() {
    const c = this.cut.value;
    const clip = c && (this.liveCut || !exactCut(c)) ? [clipPlaneOf(c)] : [];
    this.selectedMat.clippingPlanes = clip;
    this.content.setLook({ ...this.look, clip });
    this.terrain.setLook({ ...this.look, clip });
    this.updateSun();
    this.render();
  }

  /** Mřížka v pracovní rovině ve výšce `z` mm; null = bez mřížky. Nová jen při jiné výšce, barvě nebo obsahu. */
  setGrid(z: number | null) {
    const bounds = this.bounds();
    const key = z === null ? '' : JSON.stringify([z, this.look.background, bounds]);
    if (key === this.gridKey) return;
    this.gridKey = key;
    this.dropGrid();
    if (z !== null) {
      this.grid = makeGrid(bounds, z * 0.001, this.look.background);
      this.scene.add(this.grid);
    }
    this.render();
  }

  private dropGrid() {
    if (!this.grid) return;
    this.scene.remove(this.grid);
    this.grid.dispose();
    this.grid = null;
  }

  get hasGrid(): boolean {
    return !!this.grid;
  }

  setProjection(p: Projection3d) {
    if (this.walk.active) return;
    this.rig.setProjection(p);
    this.render();
  }

  ray(x: number, y: number): Raycaster {
    const r = this.canvas.getBoundingClientRect();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), this.camera);
    return ray;
  }

  /** Úchyt kvádru pod bodem plátna (px), nebo null. */
  handleAt(x: number, y: number): HandleRef | null {
    const hit = this.ray(x, y).intersectObjects(this.gizmo.handles, false)[0];
    return (hit?.object.userData as HandleRef | undefined) ?? null;
  }

  /** Nahradí obsah scény tělesy modelu a povrchy místností; nezměněné prvky zůstanou v grafické kartě. */
  setSolids(solids: readonly Solid[], sheets: readonly Sheet[] = [], joints: readonly JointLines[] = []) {
    this.content.setContent(solids, sheets, joints);
    this.updateSun();
    this.render();
  }

  /** Počty objektů grafické karty, které drží obsah scény. */
  get counts() {
    return this.content.counts;
  }

  private updateSun() {
    this.sun.update(this.renderer, this.look.sunDir, this.look.shadows, this.sunBounds());
  }

  get elementIds(): string[] {
    return this.content.elementIds;
  }

  setSelection(ids: readonly string[]) {
    this.content.setSelection(ids);
    this.render();
  }

  /** Přiblíží kameru na všechna tělesa. */
  fit() {
    if (this.walk.active) return;
    this.rig.fit(this.bounds());
    this.render();
  }

  /** Otevřený pohled: uložená kamera, bez ní vše z výchozího směru. */
  open(camera: Camera3d | null, p: Projection3d) {
    if (!camera) this.rig.persp.fov = 40;
    this.fit();
    if (camera) this.restore(camera, p);
  }

  /** Uložená kamera pohledu. */
  restore(camera: Camera3d, p: Projection3d) {
    if (this.walk.active) return;
    this.rig.restore(camera, p);
    this.render();
  }

  /** Hotový směr na celý obsah. */
  lookFrom(from: Point3, p: Projection3d) {
    if (this.walk.active) return;
    this.rig.setProjection(p);
    this.rig.fitFrom(this.bounds(), from);
    this.render();
  }

  resize(width: number, height: number) {
    if (width <= 0 || height <= 0) return;
    // Okno přetažené na jiný monitor nebo jiné zvětšení stránky: ostrost podle nového rozlišení.
    this.renderer.setPixelRatio(window.devicePixelRatio || 1);
    this.renderer.setSize(width, height, false);
    this.rig.resize(width, height);
    this.render();
  }

  /** Prvky pod bodem od nejbližšího (Tab ve 3D – skupiny-rozbor 19). */
  pickAll(x: number, y: number): string[] {
    return [...new Set(pickHits(this, x, y).map((h) => h.id))];
  }

  /** Vykreslí hned; snímek pro AI (most M2) čte plátno ve stejném snímku – bez preserveDrawingBuffer. */
  renderNow() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.disposed) this.renderer.render(this.scene, this.camera);
  }

  render() {
    if (!this.frame && !this.disposed) this.frame = requestAnimationFrame(() => this.renderNow());
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.walk.stop();
    this.offHandles();
    this.offContext();
    this.dropGrid();
    this.gizmo.dispose();
    this.cut.dispose();
    this.sun.dispose();
    this.content.dispose();
    this.terrain.dispose();
    this.selectedMat.dispose();
    this.rig.controls.dispose();
    this.renderer.dispose();
    // Kontext WebGL uvolnit hned – prohlížeč jich drží jen ~16 a nejstarší zahodí (3D zčerná); editor
    // skříně vytváří nový prohlížeč při každém prohození malého a velkého 3D okna.
    this.renderer.forceContextLoss();
  }
}
