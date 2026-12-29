// Uměle vyplněný projekt se všemi poli formátu (docs/postup-ci-prepinace.md 8). Vzorové soubory vydání mají data jen
// asi ve třetině polí; ztrátu v ostatních by nad nimi nikdo nepoznal. Hodnoty nedávají smysl jako stavba, proto se nad
// nimi zkouší jen kroky převodu, ne otevření v programu.
import { dataChanges } from './format-vzory.mjs';

/** Cesta nad `path`; klíč smí mít tečku v názvu (`labelTypes` → `door.tag`), proto se hledá nejbližší objekt nebo seznam. */
function parentOf(shape, path) {
  let up = path;
  do up = up.slice(0, Math.max(0, up.lastIndexOf('.')));
  while (up && !shape[up]?.some((t) => t === '{}' || t === '[]'));
  return up;
}

/** Hodnota listu podle zápisu typu; odkaz na nadřazený typ (^cesta) = prázdný objekt. */
function leaf(type, path) {
  if (type.startsWith('"')) return JSON.parse(type);
  if (type === 'true' || type === 'false') return type === 'true';
  if (type === 'null') return null;
  if (type === 'number') return 100 + path.length;
  if (/^-?[\d.]+$/.test(type)) return Number(type);
  return type.startsWith('^') ? {} : `text ${path}`;
}

/** Data se všemi poli tvaru `shape`; u pole s víc možnými hodnotami se bere `variant`-tá. */
export function filled(shape, variant = 0) {
  const kids = new Map();
  for (const p of Object.keys(shape).filter(Boolean)) {
    const up = parentOf(shape, p);
    kids.set(up, [...(kids.get(up) ?? []), up ? p.slice(up.length + 1) : p]);
  }
  const build = (path) => {
    const types = shape[path].filter((t) => t !== 'undefined');
    const own = kids.get(path) ?? [];
    const at = path ? `${path}.` : '';
    // Víc možností (objekt, seznam, hodnota) se střídá podle varianty.
    const forms = [
      ...(types.includes('{}') ? ['{}'] : []),
      ...(types.includes('[]') ? ['[]'] : []),
      ...types.filter((t) => t !== '{}' && t !== '[]'),
    ];
    const form = forms[variant % Math.max(1, forms.length)];
    if (form === '[]') return [build(`${at}*`)].filter((v) => v !== undefined);
    if (form !== '{}') return form === undefined ? undefined : leaf(form, path);
    const entries = own.map((key) => [key === '*' ? 'k1' : key, build(at + key)]);
    return Object.fromEntries(entries.filter(([, v]) => v !== undefined));
  };
  return build('');
}

/** Nejvíc možností, které má jedno pole. */
export const variantsOf = (shape) => Math.max(...Object.values(shape).map((types) => types.length));

/** Co kroky převodu od verze `from` do `to` ztratí nebo změní v projektu, který má vyplněná všechna pole. */
export function lostByMigration(shape, steps, from, to) {
  const out = new Map();
  for (let i = 0; i < variantsOf(shape); i++) {
    const before = { ...filled(shape, i), schemaVersion: from };
    let data = structuredClone(before);
    for (let v = from; v < to; v++) data = { ...steps[v](data), schemaVersion: v + 1 };
    for (const c of dataChanges(shape, before, data)) if (!out.has(c.path)) out.set(c.path, c);
  }
  return [...out.values()];
}
