// Graf importů, který vidí skrz rozcestníky (`index.ts`): `import { a } from '../index.ts'` vede jen k souboru, kde `a`
// opravdu je, ne ke všemu, co rozcestník vyváží. Importy typů se nepočítají, program je za běhu nečte. Podle grafu
// vybírá dotčené testy tools/dotcene-testy.mjs.
import { posix } from 'node:path';
import ts from 'typescript';

const CODE = /\.(tsx?|mjs)$/;
const ALL = '*';

const isTypeOnly = (s) =>
  ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) || ts.isEmptyStatement(s);

/** Jména z `import` / `export … from`: [jméno ve zdroji, jméno tady]; typy program za běhu nečte. */
const named = (elements) =>
  elements.filter((e) => !e.isTypeOnly).map((e) => [(e.propertyName ?? e.name).text, e.name.text]);

function importEdge(s) {
  const from = s.moduleSpecifier.text;
  const c = s.importClause;
  if (!c) return { from, names: ALL, effect: true };
  if (c.isTypeOnly) return null;
  const b = c.namedBindings;
  if (b && ts.isNamespaceImport(b)) return { from, names: ALL };
  const names = [...(c.name ? ['default'] : []), ...(b ? named(b.elements).map(([n]) => n) : [])];
  return names.length ? { from, names } : null;
}

function exportEdge(s) {
  if (!s.moduleSpecifier || s.isTypeOnly) return null;
  const from = s.moduleSpecifier.text;
  if (!s.exportClause) return { from, names: ALL, star: true };
  if (ts.isNamespaceExport(s.exportClause)) return { from, names: ALL, as: s.exportClause.name.text };
  const pairs = named(s.exportClause.elements);
  return pairs.length ? { from, names: pairs.map(([n]) => n), pairs } : null;
}

/** Dynamické `import('…')` a `vi.mock('…')` kdekoli v souboru. */
function calls(source) {
  const out = [];
  const visit = (n) => {
    if (ts.isCallExpression(n) && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) {
      const callee = n.expression;
      if (callee.kind === ts.SyntaxKind.ImportKeyword || /^vi\.\w+$/.test(callee.getText(source)))
        out.push({ from: n.arguments[0].text, names: ALL });
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
  return out;
}

/** Co soubor importuje, co vyváží dál, zda je jen rozcestník a zda při načtení něco provede. */
export function parse(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false);
  const edges = [];
  let barrel = true;
  let effect = false;
  for (const s of source.statements) {
    if (ts.isImportDeclaration(s)) {
      edges.push(importEdge(s));
      barrel = false;
    } else if (ts.isExportDeclaration(s) && s.moduleSpecifier) edges.push(exportEdge(s));
    else if (!isTypeOnly(s)) {
      barrel = false;
      if (ts.isExpressionStatement(s)) effect = true;
    }
  }
  if (/\bimport\(|\bvi\./.test(text)) edges.push(...calls(source));
  return { edges: edges.filter(Boolean), barrel, effect, text };
}

const PACKAGES = { '@bim-light/core': 'packages/core', '@bim-light/ifc': 'packages/ifc', '@bim-light/mcp': 'packages/mcp' }; // prettier-ignore

/** Soubor v repu, na který import ukazuje; null = knihovna z npm, undefined = cesta, která se nenašla. */
export function resolve(file, spec, has, exportsOf) {
  const path = spec.split('?')[0];
  if (path.startsWith('.')) {
    const at = posix.join(posix.dirname(file), path);
    return [at, `${at}.ts`, `${at}.tsx`, `${at}/index.ts`].find(has);
  }
  const name = path.split('/').slice(0, 2).join('/');
  if (!(name in PACKAGES)) return null;
  const target = exportsOf(PACKAGES[name])?.[`.${path.slice(name.length)}`];
  return typeof target === 'string' ? posix.join(PACKAGES[name], target) : undefined;
}

/** Graf: soubor → soubory, které opravdu používá, a rozcestníky, kterými k nim prošel. */
export function graph(files, read, exportsOf) {
  const set = new Set(files);
  const parsed = new Map(files.filter((f) => CODE.test(f)).map((f) => [f, parse(f, read(f))]));
  const to = (file, spec) => resolve(file, spec, (f) => set.has(f), exportsOf);
  const lost = [];
  const cache = new Map();
  let cycle = false;

  /** Soubory, kde jméno `name` rozcestníku `file` vzniká; prázdné = tady není. */
  function origin(file, name, seen = new Set()) {
    const p = parsed.get(file);
    if (!p?.barrel) return [file];
    const key = `${file}|${name}`;
    if (cache.has(key)) return cache.get(key);
    if (seen.has(key)) {
      cycle = true;
      return [];
    }
    seen.add(key);
    const out = new Set();
    for (const e of p.edges) {
      const next = to(file, e.from);
      if (!next) continue;
      if (name === ALL || (e.as && e.as === name)) for (const f of origin(next, ALL, seen)) out.add(f);
      else if (e.pairs) {
        const pair = e.pairs.find(([, here]) => here === name);
        if (pair) for (const f of origin(next, pair[0], seen)) out.add(f);
      } else if (e.star && provides(next, name, seen)) for (const f of origin(next, name, seen)) out.add(f);
    }
    if (out.size) out.add(file);
    const list = [...out];
    // V kruhu rozcestníků je výsledek uvnitř neúplný, do mezipaměti nesmí.
    if (!cycle) cache.set(key, list);
    if (seen.size && seen.values().next().value === key) cycle = false;
    return list;
  }

  const provided = new Map();
  /** Vyváží soubor to jméno? U obyčejného souboru stačí, že se slovo v textu vyskytuje za `export`. */
  function provides(file, name, seen) {
    const p = parsed.get(file);
    if (!p) return false;
    if (p.barrel) return origin(file, name, new Set(seen)).length > 0;
    if (!provided.has(file)) provided.set(file, exportedNames(p.text));
    const names = provided.get(file);
    return names.has(name) || p.edges.some((e) => e.star && provides(to(file, e.from), name, seen));
  }

  const uses = new Map();
  for (const [file, p] of parsed) {
    const out = new Set();
    if (!p.barrel)
      for (const e of p.edges) {
        const next = to(file, e.from);
        if (next === undefined) lost.push(`${file}: ${e.from}`);
        if (!next) continue;
        for (const name of e.names === ALL ? [ALL] : e.names) {
          const found = origin(next, name);
          // Jméno se v rozcestníku nenašlo (typ dovezený bez `type`, neobvyklý zápis): ber celý rozcestník.
          for (const f of found.length ? found : origin(next, ALL)) out.add(f);
        }
      }
    uses.set(file, out);
  }
  return { uses, parsed, lost };
}

const exportedNames = (text) => {
  const out = new Set();
  for (const m of text.matchAll(/^export (?:declare )?(?:async )?(?:abstract )?(?:const|let|var|function\*?|class|enum) +([\w$]+)/gm)) out.add(m[1]); // prettier-ignore
  for (const m of text.matchAll(/^export (?:const|let) [{[]([^=]*)[}\]]/gm)) for (const n of m[1].matchAll(/[\w$]+/g)) out.add(n[0]); // prettier-ignore
  for (const m of text.matchAll(/^export \{([^}]*)\}/gm)) for (const n of m[1].matchAll(/([\w$]+)\s*(?:,|$)/g)) out.add(n[1]); // prettier-ignore
  return out;
};

/** Všechno, co soubor používá, s nejkratší vzdáleností (přímý import = 1). */
export function distances(uses, file) {
  const out = new Map([[file, 0]]);
  const queue = [file];
  for (const f of queue)
    for (const n of uses.get(f) ?? [])
      if (!out.has(n)) {
        out.set(n, out.get(f) + 1);
        queue.push(n);
      }
  return out;
}

const OPTIONS = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve, verbatimModuleSyntax: true, removeComments: true }; // prettier-ignore
/** Číslo formátu se zvyšuje s každou změnou dat; převody a čtení souborů mění vlastní soubory. */
const running = (file, text) =>
  ts
    .transpileModule(text, { compilerOptions: OPTIONS, fileName: file })
    .outputText.replace(/(SCHEMA_VERSION = )\d+/, '$1');

const sources = (p) =>
  p.edges.flatMap((e) =>
    e.pairs ? e.pairs.map(([n, here]) => `${e.from}|${n}|${here}`) : [`${e.from}|*|${e.as ?? ''}`],
  );

/** Mění se tím, co program za běhu dělá? Typy a poznámky ne, ani jméno přidané do rozcestníku. */
export function changesRun(file, before, after) {
  if (before === undefined || after === undefined || !CODE.test(file)) return true;
  if (running(file, before) === running(file, after)) return false;
  const [a, b] = [parse(file, before), parse(file, after)];
  if (!a.barrel || !b.barrel) return true;
  const now = new Set(sources(b));
  return !sources(a).every((s) => now.has(s));
}
