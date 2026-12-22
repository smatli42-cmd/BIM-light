// Rozložení entit na položky kresby: vnořené bloky (INSERT s posunem, natočením, měřítkem a zrcadlením, MINSERT
// jako pole), kóty přes jejich blok, vlastnosti „dle hladiny“ a „dle bloku“. Meze drží program živý u obřích
// a zacyklených souborů.
import type { DraftShape } from '../drafting/types.ts';
import type { LineType } from '../style/types.ts';
import { aciColor, lineTypeOf, penOfWeight, trueColor } from './aci.ts';
import { compose, FLIP, IDENTITY, mapAffine, rotate, scale, translate, type Affine } from './affine.ts';
import { entityShapes, isFlat, isFlipped, isTurnedText } from './entities.ts';
import { keyOf } from './read.ts';
import { DXF_LIMITS, type DxfBlock, type DxfFile, type DxfItem, type DxfLayer, type Rec } from './types.ts';
import { BadEntity, flag, numOf, pointOf, strOf } from './values.ts';

/** Zdroj má víc kresby, než program unese. */
export class TooMany extends Error {}

/** Společný rozpočet celého souboru. */
export interface Budget {
  items: number;
  visited: number;
}

/** Vlastnosti vkládajícího bloku pro „dle bloku“ a hladinu 0. */
interface Host {
  readonly layer: DxfLayer | null;
  readonly color: string;
  readonly pen: number | null;
  readonly lineType: LineType;
}

const TOP: Host = { layer: null, color: '#000000', pen: null, lineType: 'solid' };
const PLAIN: Omit<DxfLayer, 'name'> = { color: '#000000', lineType: 'solid', pen: null, hidden: false };

const pointCount = (s: DraftShape): number =>
  s.kind === 'polyline'
    ? s.path.points.length
    : s.kind === 'hatch'
      ? s.boundary.points.length + s.holes.reduce((n, h) => n + h.points.length, 0)
      : 1;

export class Flattener {
  readonly items: DxfItem[] = [];
  readonly skipped: Record<string, number> = {};
  private points = 0;
  private readonly stack: string[] = [];
  private readonly file: DxfFile;
  private readonly budget: Budget;

  constructor(file: DxfFile, budget: Budget) {
    this.file = file;
    this.budget = budget;
  }

  /** Kresba bloku kolem jeho základního bodu. */
  block(b: DxfBlock) {
    this.stack.push(keyOf(b.name));
    this.run(b.records, translate(-b.base.x, -b.base.y), TOP, true);
    this.stack.pop();
  }

  private visit() {
    if (++this.budget.visited > DXF_LIMITS.visited) throw new TooMany('moc vnořených bloků');
  }

  run(records: readonly Rec[], m: Affine, host: Host, top: boolean) {
    for (const r of records) {
      this.visit();
      try {
        this.entity(r, m, host, top);
      } catch (e) {
        if (!(e instanceof BadEntity)) throw e;
        this.skip(`${r.type} – poškozené`);
      }
    }
  }

  private skip(what: string) {
    this.skipped[what] = (this.skipped[what] ?? 0) + 1;
  }

  private layerOf(r: Rec, host: Host): DxfLayer {
    const name = (strOf(r, 8) ?? '0').trim();
    if (name === '0' && host.layer) return host.layer;
    return this.file.layers.get(keyOf(name)) ?? { name, ...PLAIN };
  }

  /** Vlastnosti entity: vlastní, dle bloku, jinak dle hladiny. */
  private look(r: Rec, host: Host): Host & { layer: DxfLayer } {
    const layer = this.layerOf(r, host);
    const aci = numOf(r, 62, 256);
    const rgb = numOf(r, 420, -1);
    const weight = numOf(r, 370, -1);
    const type = keyOf(strOf(r, 6) ?? 'BYLAYER');
    return {
      layer,
      color: rgb >= 0 ? trueColor(rgb) : aci === 0 ? host.color : aci === 256 ? layer.color : aciColor(aci),
      pen: weight === -1 ? layer.pen : weight === -2 ? host.pen : penOfWeight(weight),
      lineType: type === 'BYLAYER' ? layer.lineType : type === 'BYBLOCK' ? host.lineType : lineTypeOf(type),
    };
  }

  private entity(r: Rec, m: Affine, host: Host, top: boolean) {
    // 67 = výkresový prostor (listy), 60 = neviditelná entita, ATTRIB 70 & 1 = skrytý atribut.
    if (numOf(r, 67, 0) === 1) return this.skip('výkresový prostor');
    if (numOf(r, 60, 0) === 1) return;
    if (/^ATT/.test(r.type) && flag(r, 70, 1)) return;
    // Předloha atributu se ve vloženém bloku nekreslí (hodnotu nese ATTRIB); stálý atribut (2) ano.
    if (r.type === 'ATTDEF' && !top && !flag(r, 70, 2)) return;
    const look = this.look(r, host);
    if (look.layer.hidden && !(r.type === 'INSERT' && !this.isFrozen(look.layer)))
      return this.skip(`vypnutá hladina ${look.layer.name}`);
    if (r.type === 'INSERT') return this.insert(r, m, look);
    if (r.type === 'DIMENSION') return this.dimension(r, m, look);
    const shapes = entityShapes(r);
    if (!shapes) return this.skip(r.type);
    if (shapes.length && isTurnedText(r)) this.skip('natočení textu');
    for (const s of shapes) this.push(mapAffine(s, m), look);
  }

  /** Defpoints a zmrazená hladina skryjí i obsah bloku; vypnutá jen vlastní čáry (AutoCAD). */
  private isFrozen(l: DxfLayer) {
    return l.hidden && l.frozen === true;
  }

  private push(raw: DraftShape, look: Host & { layer: DxfLayer }) {
    this.points += pointCount(raw);
    if (this.items.length >= DXF_LIMITS.items || this.points > DXF_LIMITS.points)
      throw new TooMany(`víc než ${DXF_LIMITS.items.toLocaleString('cs')} čar`);
    if (++this.budget.items > DXF_LIMITS.total) throw new TooMany('soubor má moc kresby');
    const filled = raw.kind === 'hatch' && raw.fillColor !== null;
    // Bílá čára je na papíře neviditelná (AutoCAD ji tiskne černě); bílá výplň zůstane.
    const color = !filled && look.color === '#ffffff' ? '#000000' : look.color;
    const shape = filled ? { ...raw, fillColor: color } : raw;
    this.items.push({ shape, layer: look.layer.name, color, pen: look.pen, lineType: look.lineType });
  }

  /** Kóta: hotová kresba v anonymním bloku (kód 2) v souřadnicích výkresu. */
  private dimension(r: Rec, m: Affine, look: Host) {
    const b = this.file.blocks.get(keyOf(strOf(r, 2) ?? ''));
    if (!b) return this.skip('DIMENSION');
    this.nested(b, m, look);
  }

  private nested(b: DxfBlock, m: Affine, host: Host) {
    // I opakování prázdného bloku stojí čas.
    this.visit();
    const key = keyOf(b.name);
    if (this.stack.includes(key) || this.stack.length >= DXF_LIMITS.depth) return this.skip('zacyklený blok');
    this.stack.push(key);
    this.run(b.records, m, host, false);
    this.stack.pop();
  }

  private insert(r: Rec, m: Affine, look: Host & { layer: DxfLayer }) {
    const b = this.file.blocks.get(keyOf(strOf(r, 2) ?? ''));
    if (!b || !isFlat(r)) return this.skip('INSERT');
    const at = pointOf(r, 10);
    const world = isFlipped(r) ? compose(m, FLIP) : m;
    const place = compose(world, compose(translate(at.x, at.y), rotate(numOf(r, 50, 0))));
    const [sx, sy] = [numOf(r, 41, 1) || 1, numOf(r, 42, 1) || 1];
    const local = compose(scale(sx, sy), translate(-b.base.x, -b.base.y));
    const [cols, rows] = [Math.max(1, numOf(r, 70, 1)), Math.max(1, numOf(r, 71, 1))];
    if (cols * rows > DXF_LIMITS.items) throw new TooMany('moc opakování bloku');
    const [dx, dy] = [numOf(r, 44, 0), numOf(r, 45, 0)];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++)
        this.nested(b, compose(place, compose(translate(i * dx, j * dy), local)), look);
    // Hodnoty atributů leží rovnou v souřadnicích výkresu.
    this.run(r.children, m, look, true);
  }
}

/** Rozložená kresba entit výkresu (modelový prostor). */
export function flattenAll(f: Flattener, records: readonly Rec[]) {
  f.run(records, IDENTITY, TOP, true);
}
