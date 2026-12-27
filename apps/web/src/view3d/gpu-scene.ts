// Přírůstková scéna v grafické kartě (nález 55-1): drží sítě prvků, povrchů a spár a po změně modelu vytvoří,
// vymění nebo uvolní jen ty, které se liší. Výsledek je stejný jako scéna postavená od nuly, i pořadím kreslení
// (draw-order.ts). Vzhled (režim, motiv, stíny, rovina řezu) mění jen materiály, tvary zůstanou.
import { Box3, Group, Material, type Object3D } from 'three';
import { numberFrom } from './draw-order.ts';
import { ElementNode } from './element-node.ts';
import type { JointLines } from './joint-lines.ts';
import { Materials, type Look } from './mesh.ts';
import { sameData, type Sheet, type Solid } from '@bim-light/core/solids-3d';
import { JointLayer, SheetLayer } from './sheets-mesh.ts';

/** Tělesa po prvcích v pořadí prvního výskytu. */
function byElement(solids: readonly Solid[]): Map<string, Solid[]> {
  const out = new Map<string, Solid[]>();
  for (const s of solids) {
    const own = out.get(s.elementId);
    if (own) own.push(s);
    else out.set(s.elementId, [s]);
  }
  return out;
}

export class GpuScene {
  /** Obsah scény: skupina každého prvku (`userData.elementId`), pak povrchy a spáry. */
  readonly root = new Group();
  private mats: Materials;
  private nodes = new Map<string, ElementNode>();
  private readonly sheetLayer = new SheetLayer();
  private readonly jointLayer = new JointLayer();
  private solids: readonly Solid[] = [];
  private sheets: readonly Sheet[] = [];
  private joints: readonly JointLines[] = [];
  private selected: ReadonlySet<string> = new Set();
  private box: Box3 | null = null;
  /** Čísla, od kterých se řadí sítě a materiály scény (pomůcky vzniklé dřív jsou před nimi). */
  private readonly base = { object: this.root.id, material: new Material().id };

  /** `redraw` = obrázek na desce se načetl. */
  constructor(
    private readonly selectedMat: Material,
    private readonly redraw: () => void = () => {},
  ) {
    this.mats = new Materials(undefined, redraw);
  }

  get elementIds(): string[] {
    return [...this.nodes.keys()];
  }

  /** Obálka obsahu (m), pamatuje se do další změny; volající dostane kopii. */
  bounds(): Box3 {
    return (this.box ??= new Box3().setFromObject(this.root)).clone();
  }

  /** Nahradí obsah; co se neliší, zůstane i s objekty grafické karty. */
  setContent(solids: readonly Solid[], sheets: readonly Sheet[], joints: readonly JointLines[]) {
    this.solids = solids;
    this.sheets = sheets;
    this.joints = joints;
    this.update();
  }

  /** Vzhled scény; stejný vzhled nic nedělá. */
  setLook(look: Look) {
    if (sameLook(this.mats.look, look)) return;
    const old = this.mats;
    this.mats = new Materials(look, this.redraw);
    this.update();
    // Až po výměně: programy grafické karty, které používá i nový vzhled, se nesestavují znovu.
    old.dispose();
  }

  setSelection(ids: readonly string[]) {
    this.selected = new Set(ids);
    this.applySelection();
  }

  private applySelection() {
    for (const n of this.nodes.values()) n.highlight(this.selected.has(n.id) ? this.selectedMat : null);
  }

  private update() {
    const next = new Map<string, ElementNode>();
    for (const [id, own] of byElement(this.solids)) {
      const node = this.nodes.get(id) ?? new ElementNode(id);
      node.setSolids(own, this.mats);
      next.set(id, node);
    }
    for (const [id, node] of this.nodes) if (!next.has(id)) node.dispose();
    this.nodes = next;
    const all = [...next.values()];
    for (const n of all) n.setEdges(all, this.mats);
    this.sheetLayer.update(this.sheets, this.mats);
    this.jointLayer.update(this.joints, this.mats);
    this.root.clear();
    for (const n of all) this.root.add(n.group);
    this.root.add(this.sheetLayer.group, this.jointLayer.group);
    this.applySelection();
    this.order(all);
    this.box = null;
  }

  /** Pořadí kreslení podle obsahu (ne podle vzniku) a úklid nepoužitých materiálů. */
  private order(all: readonly ElementNode[]) {
    const faces = all.flatMap((n) => n.faces);
    const lines = all.flatMap((n) => n.edges);
    const placed = [...this.sheetLayer.objects, ...this.jointLayer.objects];
    const objects: (Object3D & { material: Material | Material[] })[] = [...faces, ...lines, ...placed];
    numberFrom(this.base.object, objects);
    const used = new Set<Material>();
    for (const o of objects) used.add((o.userData.base ?? o.material) as Material);
    numberFrom(this.base.material, used);
    this.mats.sweep(used);
  }

  /** Počty objektů grafické karty, které scéna drží (hlídání úniků). */
  get counts() {
    const edges = [...this.nodes.values()].reduce((n, x) => n + x.edges.length, 0);
    const faces = [...this.nodes.values()].reduce((n, x) => n + x.faces.length, 0);
    const placed = this.sheetLayer.objects.length + this.jointLayer.objects.length;
    return { geometries: faces + edges + placed, materials: this.mats.size };
  }

  dispose() {
    this.setContent([], [], []);
    this.mats.dispose();
  }
}

const planeKey = (l: Look) => l.clip.map((p) => [...p.normal.toArray(), p.constant]);

const sameLook = (a: Look, b: Look): boolean =>
  a.mode === b.mode &&
  a.background === b.background &&
  a.ink === b.ink &&
  a.shadows === b.shadows &&
  sameData(planeKey(a), planeKey(b));
