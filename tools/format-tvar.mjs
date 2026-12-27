// Tvar dat projektu z typů programu (Model v packages/core/src/model/types.ts): ke každé cestě v datech
// (`cabinets.*.sliding.system`, `*` = klíč záznamu nebo položka seznamu) množina hodnot, které na ní smějí být.
// Podle uloženého tvaru z vydání se pozná každé zahozené, přejmenované nebo zúžené pole, i takové, které žádný
// vzorový soubor nemá (docs/postup-ci-prepinace.md 8).
import ts from 'typescript';

export const MODEL_FILE = 'packages/core/src/model/types.ts';
const F = ts.TypeFlags;
const LEAF =
  F.StringLike | F.NumberLike | F.BooleanLike | F.Null | F.Unknown | F.Any | F.Never | F.TemplateLiteral;

/** Členy sjednocení (A | B), jinak typ sám. */
const members = (t) => (t.isUnion() ? t.types : [t]);

/** Tvar exportovaného typu `name` ze souboru `file`: { cesta: [hodnoty] }; kořen má cestu ''. */
export function shapeOf(file = MODEL_FILE, name = 'Model', host) {
  const { config } = ts.readConfigFile('packages/core/tsconfig.json', ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, 'packages/core');
  const program = ts.createProgram([file], { ...options, noEmit: true }, host);
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find((s) => s.name === name);
  if (!symbol) throw new Error(`Typ ${name} v ${file} není`);
  return walker(checker)(checker.getDeclaredTypeOfSymbol(symbol));
}

function walker(checker) {
  const out = new Map();
  const add = (path, value) => (out.get(path) ?? out.set(path, new Set()).get(path)).add(value);
  /** `above` = typy nad touto cestou; typ, který obsahuje sám sebe, odkáže zpátky („^cesta“). */
  function walk(types, path, above) {
    const objects = [];
    for (const t of types.flatMap(members)) {
      if (t.flags & (F.Undefined | F.Void)) add(path, 'undefined');
      else if (t.flags & LEAF) add(path, checker.typeToString(t, undefined, ts.TypeFormatFlags.NoTruncation));
      else if (above.has(t)) add(path, `^${above.get(t)}`);
      else objects.push(t);
    }
    if (objects.length) walkObjects(objects, path, new Map([...above, ...objects.map((t) => [t, path])]));
  }
  function walkObjects(objects, path, above) {
    const at = path ? `${path}.` : '';
    const lists = objects.filter((t) => checker.isArrayType(t) || checker.isTupleType(t));
    const records = objects.filter((t) => !lists.includes(t));
    if (lists.length) {
      add(path, '[]');
      walk(
        lists.flatMap((t) => checker.getTypeArguments(t)),
        `${at}*`,
        above,
      );
    }
    if (!records.length) return;
    add(path, '{}');
    const index = records.flatMap((t) => checker.getIndexInfosOfType(t)).map((i) => i.type);
    if (index.length) walk(index, `${at}*`, above);
    const props = new Map();
    for (const t of records)
      for (const p of checker.getPropertiesOfType(t))
        props.set(p.name, [...(props.get(p.name) ?? []), checker.getTypeOfSymbol(p)]);
    for (const [key, types] of props) {
      walk(types, at + key, above);
      // Pole, které má jen některý člen sjednocení, je pro kontrolu nepovinné.
      if (types.length < records.length) add(at + key, 'undefined');
    }
  }
  return (root) => {
    walk([root], '', new Map());
    const rows = [...out].map(([path, values]) => [path, [...values].sort()]);
    return Object.fromEntries(rows.sort(([a], [b]) => (a < b ? -1 : 1)));
  };
}

const parent = (path) => path.slice(0, Math.max(0, path.lastIndexOf('.')));
/** Je hodnota (i konkrétní „"door"“ nebo „12“) pokrytá množinou hodnot tvaru? */
function covered(value, allowed) {
  if (allowed.includes(value) || allowed.some((a) => a === 'unknown' || a === 'any')) return true;
  if (value.startsWith('"')) return allowed.includes('string') || allowed.some((a) => a.startsWith('`'));
  return /^-?\d/.test(value) && allowed.includes('number');
}

/**
 * Změny tvaru, po kterých by starší soubor ztratil data nebo byl neúplný: [{ path, what }]. Nová nepovinná pole
 * a nové hodnoty nevadí. Nové části modelu (sbírky v kořeni) hlídá kontrola celistvosti nad vzory.
 */
export function shapeChanges(before, now) {
  const out = [];
  for (const [path, values] of Object.entries(before)) {
    if (!now[path]) {
      if (now[parent(path)] || !path.includes('.')) out.push({ path, what: 'pole zaniklo' });
      continue;
    }
    const gone = values.filter((v) => v !== 'undefined' && !covered(v, now[path]));
    if (gone.length) out.push({ path, what: `nepřijme už ${gone.join(', ')}` });
    if (values.includes('undefined') && !now[path].includes('undefined'))
      out.push({ path, what: 'pole je nově povinné' });
  }
  for (const [path, values] of Object.entries(now))
    if (!before[path] && before[parent(path)] && path.includes('.') && !path.endsWith('.*'))
      if (!values.includes('undefined')) out.push({ path, what: 'nové povinné pole' });
  return out;
}

const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? '[]' : typeof v === 'object' ? '{}' : '');

/** Obecná cesta dítěte: pojmenované pole, jinak záznam `*`; null = tvar takové pole nezná. */
export function childPath(shape, path, key) {
  const at = path ? `${path}.` : '';
  for (const p of [at + key, `${at}*`]) if (shape[p]) return p;
  for (const v of shape[path] ?? [])
    if (v.startsWith('^')) {
      const p = childPath(shape, v.slice(1), key);
      if (p) return p;
    }
  return null;
}

/** Projde data podle tvaru; `visit(obecná cesta, hodnota)`, `bad(cesta, co)` = data neodpovídají tvaru. */
export function walkData(shape, data, { visit = () => {}, bad = () => {} }, path = '') {
  const allowed = shape[path] ?? [];
  if (allowed.includes('unknown') || allowed.includes('any')) return;
  const kind = kindOf(data);
  const known = allowed.flatMap((v) => (v.startsWith('^') ? ['{}', '[]'] : v));
  if (!covered(kind || JSON.stringify(data), known))
    bad(path, `má hodnotu ${JSON.stringify(data)?.slice(0, 60)}`);
  visit(path, data);
  if (kind !== '{}' && kind !== '[]') return;
  for (const [key, value] of Object.entries(data)) {
    const child = childPath(shape, path, key);
    if (child === null) bad(path ? `${path}.${key}` : key, 'program toto pole nezná');
    else walkData(shape, value, { visit, bad }, child);
  }
  if (kind !== '{}') return;
  const at = path ? `${path}.` : '';
  for (const key of requiredKeys(shape, path)) if (!(key in data)) bad(at + key, 'chybí povinné pole');
}

const required = new WeakMap();
/** Povinná pole objektu na cestě. */
function requiredKeys(shape, path) {
  if (!required.has(shape)) {
    const all = new Map();
    for (const [p, values] of Object.entries(shape)) {
      if (!p || p.endsWith('*') || values.includes('undefined')) continue;
      const up = parent(p);
      all.set(up, [...(all.get(up) ?? []), p.slice(up ? up.length + 1 : 0)]);
    }
    required.set(shape, all);
  }
  return required.get(shape).get(path) ?? [];
}
