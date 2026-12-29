// Kontrola výstupů (revize 2026-12-29): vlastní kontrola souboru IFC proti schématu IFC4. Schéma se čte z typů knihovny
// web-ifc (`ifc-schema.d.ts`, jen text): povinný / nepovinný atribut, druh hodnoty, výčet, výběr a třída odkazu.

/** Hodnota ze zápisu STEP. */
export type StepValue =
  | { readonly k: 'null' | 'derived' | 'str' }
  | { readonly k: 'ref'; readonly id: string }
  | { readonly k: 'num'; readonly v: number; readonly int: boolean }
  | { readonly k: 'enum'; readonly v: string }
  | { readonly k: 'list'; readonly v: readonly StepValue[] }
  | { readonly k: 'typed'; readonly type: string; readonly v: StepValue };

export interface StepEntity {
  readonly id: string;
  readonly name: string;
  readonly args: readonly StepValue[];
}

/** Řádek `#1=IFCWALL(…);` jako hodnoty. */
class Parser {
  private i = 0;
  private readonly s: string;
  constructor(s: string) {
    this.s = s;
  }
  list(): StepValue[] {
    const out: StepValue[] = [];
    this.i++;
    while (this.s[this.i] !== ')') {
      if (this.i >= this.s.length) throw new Error('neukončený seznam');
      if (this.s[this.i] === ',') this.i++;
      else out.push(this.value());
    }
    this.i++;
    return out;
  }
  private take(re: RegExp): string {
    re.lastIndex = this.i;
    const hit = re.exec(this.s)?.[0];
    if (!hit) throw new Error(`nečitelný zápis: ${this.s.slice(this.i, this.i + 30)}`);
    this.i += hit.length;
    return hit;
  }
  private value(): StepValue {
    const ch = this.s[this.i];
    if (ch === '(') return { k: 'list', v: this.list() };
    if (ch === '$' || ch === '*') {
      this.i++;
      return { k: ch === '$' ? 'null' : 'derived' };
    }
    if (ch === "'") {
      this.take(/'(?:[^']|'')*'/y);
      return { k: 'str' };
    }
    if (ch === '#') return { k: 'ref', id: this.take(/#\d+/y).slice(1) };
    if (ch === '.') return { k: 'enum', v: this.take(/\.\w+\./y).slice(1, -1) };
    if (/[A-Z]/.test(ch ?? '')) {
      const type = this.take(/\w+/y);
      return { k: 'typed', type, v: this.list()[0] ?? { k: 'null' } };
    }
    const n = this.take(/[-+]?\d+(?:\.\d*(?:E[-+]?\d+)?)?/y);
    return { k: 'num', v: Number(n), int: !n.includes('.') };
  }
}

export function parseStep(text: string): StepEntity[] {
  const lines = [...text.matchAll(/^#(\d+)=(\w+)(\(.*\));$/gm)];
  return lines.map(([, id = '', name = '', args = '']) => ({ id, name, args: new Parser(args).list() }));
}

interface Schema {
  readonly parent: ReadonlyMap<string, string>;
  readonly attributes: ReadonlyMap<string, readonly { readonly name: string; readonly type: string }[]>;
  readonly enums: ReadonlyMap<string, ReadonlySet<string>>;
  readonly selects: ReadonlyMap<string, string>;
  readonly simple: ReadonlyMap<string, 'num' | 'int' | 'str' | 'bool' | 'list'>;
}

/** Rozdělí podle oddělovače jen na nejvyšší úrovni závorek. */
function split(s: string, sep: string): string[] {
  const out = [''];
  let depth = 0;
  for (const ch of s) {
    if ('(<['.includes(ch)) depth++;
    if (')>]'.includes(ch)) depth--;
    if (ch === sep && !depth) out.push('');
    else out[out.length - 1] += ch;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

const simpleKind = (name: string, base: string | undefined, body: string) => {
  if (base === 'NumberHandle') return /Integer|Count|DimensionCount/.test(name) ? 'int' : 'num';
  if (/value: Array</.test(body)) return 'list';
  if (/value: string/.test(body)) return 'str';
  return /value: (boolean|logical)/.test(body) ? 'bool' : null;
};

/** Schéma IFC4 z textu `web-ifc/ifc-schema.d.ts`. */
export function readSchema(dts: string): Schema {
  const from = dts.indexOf('declare namespace IFC4 {');
  const text = dts.slice(from, dts.indexOf('declare namespace IFC4X3 {'));
  const [parent, attributes] = [
    new Map<string, string>(),
    new Map<string, { name: string; type: string }[]>(),
  ];
  const [enums, selects] = [new Map<string, Set<string>>(), new Map<string, string>()];
  const simple = new Map<string, 'num' | 'int' | 'str' | 'bool' | 'list'>();
  for (const [, name = '', base, body = ''] of text.matchAll(
    /^ {4}class (\w+)(?: extends ([\w.]+))? \{\r?\n([\s\S]*?)^ {4}\}/gm,
  )) {
    const values = [...body.matchAll(/static (\w+): any/g)].map((m) => m[1] ?? '');
    const kind = simpleKind(name, base, body);
    if (values.length) enums.set(name, new Set(values));
    else if (kind) simple.set(name, kind);
    else {
      if (base) parent.set(name, base);
      const args = /constructor\((.*)\);/.exec(body)?.[1] ?? '';
      const list = split(args, ',').map((a) => {
        const at = a.indexOf(':');
        return { name: a.slice(0, at).trim(), type: a.slice(at + 1).trim() };
      });
      attributes.set(name, list);
    }
  }
  for (const [, name = '', type = ''] of text.matchAll(/^ {4}type (\w+) = (.*);$/gm)) selects.set(name, type);
  return { parent, attributes, enums, selects, simple };
}

/** Atributy, které podtyp odvozuje (`*`): (třída, atribut). */
const DERIVED = new Set([
  'IfcSIUnit.Dimensions',
  'IfcGeometricRepresentationSubContext.CoordinateSpaceDimension',
  'IfcGeometricRepresentationSubContext.Precision',
  'IfcGeometricRepresentationSubContext.WorldCoordinateSystem',
  'IfcGeometricRepresentationSubContext.TrueNorth',
]);

export class SchemaCheck {
  private readonly byUpper: ReadonlyMap<string, string>;
  private readonly schema: Schema;
  constructor(schema: Schema) {
    this.schema = schema;
    const names = [...schema.attributes.keys(), ...schema.simple.keys()];
    this.byUpper = new Map(names.map((n) => [n.toUpperCase(), n]));
  }

  private isA(name: string | undefined, want: string): boolean {
    for (let n = name; n; n = this.schema.parent.get(n)) if (n === want) return true;
    return false;
  }

  private fits(v: StepValue, type: string, kinds: ReadonlyMap<string, string>, bare = true): boolean {
    const options = split(type, '|');
    if (options.length > 1) return options.some((o) => this.fits(v, o, kinds, bare));
    if (type.startsWith('(') && type.endsWith(')')) return this.fits(v, type.slice(1, -1), kinds, bare);
    if (type === 'null') return v.k === 'null';
    if (type.endsWith('[]')) {
      const inner = type.slice(0, -2);
      return v.k === 'list' && v.v.length > 0 && v.v.every((x) => this.fits(x, inner, kinds, bare));
    }
    const handle = /^Handle<(\w+)>$/.exec(type)?.[1];
    if (handle) return v.k === 'ref' && this.isA(kinds.get(v.id), handle);
    const select = this.schema.selects.get(type);
    if (select) return this.fits(v, select, kinds, false);
    const values = this.schema.enums.get(type);
    if (values) return v.k === 'enum' && values.has(v.v);
    return this.fitsSimple(v, type, bare);
  }

  /** Míra, text, logická hodnota; ve výběru musí být s typem (`IFCLABEL('…')`). */
  private fitsSimple(v: StepValue, type: string, bare: boolean): boolean {
    const kind = this.schema.simple.get(type);
    if (!kind) return false;
    if (!bare)
      return v.k === 'typed' && this.byUpper.get(v.type) === type && this.fitsSimple(v.v, type, true);
    if (kind === 'num') return v.k === 'num' && !v.int && (!type.includes('Positive') || v.v > 0);
    if (kind === 'int') return v.k === 'num' && v.int && (!type.includes('Positive') || v.v > 0);
    if (kind === 'bool') return v.k === 'enum' && ['T', 'F', 'U'].includes(v.v);
    return v.k === kind;
  }

  /** Neshody souboru se schématem („IfcDoor.OverallHeight: …“), každý druh jednou s počtem. */
  problems(entities: readonly StepEntity[]): string[] {
    const kinds = new Map(entities.map((e) => [e.id, this.byUpper.get(e.name) ?? e.name]));
    const out = new Map<string, number>();
    const add = (s: string) => out.set(s, (out.get(s) ?? 0) + 1);
    for (const e of entities) {
      const name = kinds.get(e.id) ?? e.name;
      const list = this.schema.attributes.get(name);
      if (!list) add(`${e.name}: IFC4 ji nezná`);
      // Atributy, které knihovna nemá (odvozené), stojí v zápisu jako `*`.
      const args = e.args.filter((a) => a.k !== 'derived');
      const own = (list ?? []).filter((a) => !DERIVED.has(`${name}.${a.name}`));
      if (list && args.length !== own.length) add(`${name}: ${args.length} atributů místo ${own.length}`);
      else
        own.forEach((a, i) => {
          const v = args[i];
          if (v && !this.fits(v, a.type, kinds))
            add(`${name}.${a.name}: ${show(v)} není ${a.type.slice(0, 80)}`);
        });
    }
    return [...out].map(([s, n]) => (n > 1 ? `${s} (${n}×)` : s));
  }
}

const show = (v: StepValue): string =>
  v.k === 'num' || v.k === 'enum' ? String(v.v) : v.k === 'typed' ? `${v.type}(…)` : v.k;
