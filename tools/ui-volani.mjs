// Které příkazy jádra jdou spustit z rozhraní (docs/kontrola-menu.md): statický rozbor zdrojáků webu. Prochází
// deklarace dosažitelné z main.tsx – komponenta, kterou po předělání nikdo nevykreslí, se tedy nepočítá, i když
// její soubor zůstal. Jména se sbírají z textů ('wall.create') i ze skládaných jmen (`${kind}Type.delete`).
// Obnovit seznam: node tools/ui-prikazy.mjs --obnovit
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';

const WEB = 'apps/web/src';
const CORE = 'packages/core/src';
/** Části webu, které nejsou ovládání: AI, galerie, lekce, zkušební háčky. Příkaz jen odtud = v rozhraní není. */
const SKIP = [
  `${WEB}/ai/`,
  `${WEB}/gallery/`,
  `${WEB}/lessons/`,
  `${WEB}/testing/`,
  `${WEB}/app/test-hook`,
  `${CORE}/ai/`,
  `${CORE}/ai-session/`,
  `${CORE}/ai-render/`,
  `${CORE}/samples/`,
  `${CORE}/testing/`,
  `${CORE}/commands/`,
  `${CORE}/standards/fuzz`,
];
const NAME = /^[a-zA-Z][a-zA-Z0-9]*\.[a-zA-Z][a-zA-Z0-9]*$/;
const slash = (p) => p.replaceAll('\\', '/');

function sources(root, dir) {
  const out = [];
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...sources(root, path));
    else if (/\.tsx?$/.test(e.name) && !/\.test\./.test(e.name)) out.push(path);
  }
  return out;
}

/** Jména, která deklarace nejvyšší úrovně zavádí (i rozložená: const { a, b } = …). */
function declared(node) {
  if (ts.isVariableStatement(node)) {
    const names = [];
    const visit = (n) =>
      ts.isIdentifier(n) ? names.push(n.text) : n.elements?.forEach((e) => e.name && visit(e.name));
    for (const d of node.declarationList.declarations) visit(d.name);
    return names;
  }
  if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isEnumDeclaration(node))
    return [node.name?.text ?? 'default'];
  return [];
}

/** Porovnání a větvení podle jména (=== 'x.y', case 'x.y') a stavba ukázky v jádře příkaz nespouští. */
function isMention(node, core) {
  const p = node.parent;
  if (core && ts.isCallExpression(p)) return true;
  if (ts.isCaseClause(p)) return true;
  const op = ts.isBinaryExpression(p) && p.operatorToken.kind;
  return op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken;
}

const emptyUnit = () => ({
  refs: new Set(),
  texts: new Set(),
  names: new Set(),
  templates: new Set(),
  prefixes: new Set(),
  imports: [],
});

/** Kus deklarace: na která jména odkazuje, které texty, skládaná jména a dynamické importy v ní jsou. */
function scan(node, core) {
  const unit = emptyUnit();
  const visit = (n) => {
    if (ts.isExpressionWithTypeArguments(n)) return visit(n.expression);
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    if (ts.isIdentifier(n)) unit.refs.add(n.text);
    else if (ts.isStringLiteralLike(n)) {
      unit.texts.add(n.text);
      if (NAME.test(n.text) && !isMention(n, core)) unit.names.add(n.text);
    } else if (ts.isTemplateExpression(n)) {
      const raw = n.head.text + n.templateSpans.map((s) => '\0' + s.literal.text).join('');
      if (/^[\0a-zA-Z0-9]+\.[\0a-zA-Z0-9]+$/.test(raw)) unit.templates.add(raw);
    } else if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword)
      unit.imports.push(n.arguments[0]?.text);
    if (ts.isPropertyAssignment(n) && n.name.getText() === 'command' && ts.isStringLiteralLike(n.initializer))
      unit.prefixes.add(n.initializer.text);
    ts.forEachChild(n, visit);
  };
  visit(node);
  return unit;
}

/** Soubor rozebraný na deklarace, importy a vývozy. */
function parse(root, file) {
  const src = ts.createSourceFile(file, readFileSync(join(root, file), 'utf8'), ts.ScriptTarget.Latest, true);
  const m = { units: [], byName: new Map(), imports: new Map(), exports: new Map(), stars: [], effects: [] };
  for (const node of src.statements) {
    if (ts.isImportDeclaration(node)) readImport(m, node);
    else if (ts.isExportDeclaration(node)) readExport(m, node);
    else {
      const unit = { file, ...scan(node, file.startsWith(CORE)) };
      m.units.push(unit);
      const names = declared(node);
      for (const n of names) m.byName.set(n, unit);
      if (!names.length && !ts.isInterfaceDeclaration(node) && !ts.isTypeAliasDeclaration(node))
        m.effects.push(unit);
      if (node.modifiers?.some((x) => x.kind === ts.SyntaxKind.DefaultKeyword)) m.byName.set('default', unit);
    }
  }
  return m;
}

function readImport(m, node) {
  const from = node.moduleSpecifier.text;
  const c = node.importClause;
  m.effects.push({ ...emptyUnit(), imports: [from] });
  if (!c || c.isTypeOnly) return;
  if (c.name) m.imports.set(c.name.text, { from, name: 'default' });
  const b = c.namedBindings;
  if (b && ts.isNamespaceImport(b)) m.imports.set(b.name.text, { from, name: '*' });
  else
    for (const e of b?.elements ?? [])
      m.imports.set(e.name.text, { from, name: (e.propertyName ?? e.name).text });
}

function readExport(m, node) {
  const from = node.moduleSpecifier?.text;
  if (!node.exportClause) m.stars.push(from);
  else if (ts.isNamedExports(node.exportClause))
    for (const e of node.exportClause.elements) {
      const name = (e.propertyName ?? e.name).text;
      if (from) m.exports.set(e.name.text, { from, name });
      else if (name !== e.name.text) m.exports.set(e.name.text, { local: name });
    }
}

/** Graf souborů s hledáním jména přes vývozy (export * i přejmenované). */
class Graph {
  constructor(root) {
    this.root = root;
    this.modules = new Map();
    for (const f of [...sources(root, WEB), ...sources(root, CORE)])
      if (!SKIP.some((s) => f.startsWith(s))) this.modules.set(f, parse(root, f));
  }

  resolve(from, spec) {
    if (!spec) return null;
    if (spec === '@bim-light/core') return `${CORE}/index.ts`;
    if (spec.startsWith('@bim-light/core/')) {
      const base = `${CORE}/${spec.slice('@bim-light/core/'.length)}`;
      return [`${base}/index.ts`, `${base}.ts`].find((p) => this.modules.has(p)) ?? null;
    }
    if (!spec.startsWith('.')) return null;
    const p = slash(relative(this.root, resolve(this.root, dirname(from), spec.replace(/\?.*$/, ''))));
    return this.modules.has(p) ? p : null;
  }

  find(file, name, seen = new Set()) {
    const m = this.modules.get(file);
    if (!m || seen.has(file)) return null;
    seen.add(file);
    if (m.byName.has(name)) return { file, unit: m.byName.get(name) };
    const e = m.exports.get(name);
    if (e?.local) return this.local(file, e.local);
    if (e) return this.find(this.resolve(file, e.from), e.name);
    for (const s of m.stars) {
      const hit = this.find(this.resolve(file, s), name, seen);
      if (hit) return hit;
    }
    return null;
  }

  /** Jméno použité uvnitř souboru: vlastní deklarace, nebo import. */
  local(file, name) {
    const m = this.modules.get(file);
    if (m.byName.has(name)) return { file, unit: m.byName.get(name) };
    const i = m.imports.get(name);
    if (!i) return null;
    const to = this.resolve(file, i.from);
    if (!to) return null;
    return i.name === '*' ? { file: to, all: true } : this.find(to, i.name);
  }
}

/** Dosažitelné deklarace od vstupního souboru. Jádro se nespouští celé: jen to, na co web sáhne jménem. */
export function reachable(root, entry = `${WEB}/main.tsx`) {
  const g = new Graph(root);
  const seen = new Set();
  const files = new Set();
  const queue = [];
  const push = (file, unit) => !seen.has(unit) && (seen.add(unit), queue.push({ file, unit }));
  const open = (file) => {
    if (!file || files.has(file) || !g.modules.has(file)) return;
    files.add(file);
    if (file.startsWith(WEB)) for (const u of g.modules.get(file).effects) push(file, u);
  };
  open(entry);
  while (queue.length) {
    const { file, unit } = queue.pop();
    open(file);
    for (const spec of unit.imports) open(g.resolve(file, spec));
    for (const ref of unit.refs) {
      const hit = g.local(file, ref);
      if (hit?.all) for (const u of g.modules.get(hit.file).units) push(hit.file, u);
      else if (hit) push(hit.file, hit.unit);
    }
  }
  return { graph: g, units: [...seen], files };
}

const templateRe = (t) => new RegExp(`^${t.replaceAll('.', '\\.').replaceAll('\0', '([a-zA-Z0-9]+)')}$`);

/** Slova, kterými jde doplnit skládané jméno: texty složky a hodnoty `command: 'beamType'` odkudkoli. */
function wordsOf(units) {
  const byDir = new Map();
  const shared = new Set(units.flatMap((u) => [...u.prefixes]));
  for (const u of units) {
    const dir = dirname(u.file ?? '');
    if (!byDir.has(dir)) byDir.set(dir, new Set());
    for (const t of u.texts) byDir.get(dir).add(t);
  }
  return (file, word) => shared.has(word) || byDir.get(dirname(file)).has(word);
}

/**
 * Příkazy z `known`, které rozhraní umí spustit → soubory, odkud. Skládané jméno platí jen pro příkazy, jejichž
 * proměnná část je napsaná jako text v téže složce (`${kind}.delete` nezapočte „room.delete“ zadarmo).
 */
export function calledCommands(root, known) {
  const { units } = reachable(root);
  const hasWord = wordsOf(units);
  const calls = new Map();
  const add = (name, file) => calls.set(name, (calls.get(name) ?? new Set()).add(file));
  for (const u of units) {
    for (const n of u.names) if (known.has(n)) add(n, u.file);
    for (const t of u.templates) {
      const re = templateRe(t);
      for (const n of known) {
        const m = re.exec(n);
        if (m?.slice(1).every((word) => hasWord(u.file, word))) add(n, u.file);
      }
    }
  }
  return calls;
}
