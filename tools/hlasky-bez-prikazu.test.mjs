// Hlídač: uživatel v programu nečte název příkazu („cabinet.setSpace“). Hlášky jádra ho pro AI mají, program je překládá
// v session/plain-text.ts (kontrola vydání 5, postřeh 2). Test projde všechny hlášky ze zdrojáků.
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { namesCommand, plainText } from '../apps/web/src/session/plain-text.ts';

const CORE = 'packages/core/src';
/** Texty jen pro AI: návody, popisy parametrů a zadání ke zkopírování do chatu. */
const FOR_AI = /\/(ai|ai-session|testing|samples)\/|item-template\/language\.ts|session\/part-brief\.ts/;

const sources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = `${dir}/${e.name}`;
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) && !FOR_AI.test(path) ? [path] : [];
  });

/** Text výrazu; proměnná je slovo, složený text se spojí. */
function textOf(n) {
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isTemplateExpression(n))
    return n.head.text + n.templateSpans.map((s) => `X${s.literal.text}`).join('');
  if (ts.isParenthesizedExpression(n)) return textOf(n.expression);
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken)
    return (textOf(n.left) ?? 'X') + (textOf(n.right) ?? 'X');
  return ts.isJsxText(n) ? n.text : null;
}

/** Popis příkazu nebo parametru čte jen AI; konstanta mimo funkci bývá jeho kus. */
const described = (n) =>
  (ts.isPropertyAssignment(n) && /^(description|examples|name)$/.test(n.name.getText())) ||
  (ts.isCallExpression(n) && /^S\./.test(n.expression.getText()));

function messages(path) {
  const out = [];
  const visit = (n, inside) => {
    if (described(n) || ts.isImportDeclaration(n)) return;
    const text = inside ? textOf(n) : null;
    if (text !== null) {
      if (/\s/.test(text.trim()) && namesCommand(text)) out.push(text);
      return;
    }
    ts.forEachChild(n, (c) => visit(c, inside || ts.isFunctionLike(n)));
  };
  visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true), false);
  return out;
}

const all = [...sources(CORE), ...sources('apps/web/src')].flatMap((p) =>
  messages(p).map((text) => ({ p, text })),
);

describe('kontrola vydání 5, postřeh 2: hláška pro uživatele nemá název příkazu', () => {
  it('všechny hlášky ze zdrojáků jdou přeložit a zbude z nich celá věta', () => {
    expect(all.length).toBeGreaterThan(50);
    if (process.env.VYPIS) for (const { text } of all) console.log(plainText(text));
    const bad = all.map(({ p, text }) => [p, text, plainText(text)]);
    expect(
      bad.filter(([, , shown]) => namesCommand(shown) || shown.length < 9 || /[(–;,:]$/.test(shown)),
    ).toEqual([]);
  });

  it('rada v závorce a za pomlčkou zmizí, věcný text a název souboru zůstanou', () => {
    expect(plainText('Prvky nemají popisku (label.add)')).toBe('Prvky nemají popisku');
    expect(plainText('Stůl T1 je stůl – rozměry mění cabinet.setTable')).toBe('Stůl T1 je stůl');
    expect(
      plainText('V tom místě není viditelná čára prvku (kóty, popisky a 2D kresbu skryje view.hideElements)'),
    ).toBe('V tom místě není viditelná čára prvku (kóty, popisky a 2D kresbu skryješ ve Vrstvách)');
    expect(plainText('Otevřeno: wall.bim (kopie)')).toBe('Otevřeno: wall.bim (kopie)');
  });
});
