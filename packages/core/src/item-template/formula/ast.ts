// Strom výrazu vzorce šablony (navrh-p2b-sablony 5.1–5.2). Vzorec se nikdy nespouští jako program (`eval`),
// jen se rozloží na tento strom a ten se projde (evaluate.ts).

/** Hodnota vzorce: číslo (ano/ne = 1/0) nebo text volby (`typ = "kulatý"`). */
export type FormulaValue = number | string;

/** Místo ve vzorci: index prvního znaku a za posledním (od 0). */
export interface Span {
  readonly start: number;
  readonly end: number;
}

export type BinaryOp = '+' | '-' | '*' | '/' | '^' | '<' | '<=' | '>' | '>=' | '=' | '<>' | 'and' | 'or';

export type FormulaNode = Span &
  (
    | { readonly kind: 'num'; readonly value: number }
    | { readonly kind: 'str'; readonly value: string }
    | { readonly kind: 'name'; readonly name: string }
    | { readonly kind: 'neg'; readonly arg: FormulaNode }
    | { readonly kind: 'not'; readonly arg: FormulaNode }
    | {
        readonly kind: 'bin';
        readonly op: BinaryOp;
        readonly left: FormulaNode;
        readonly right: FormulaNode;
      }
    | { readonly kind: 'call'; readonly fn: string; readonly args: readonly FormulaNode[] }
  );

/** Chyba vzorce s českou zprávou a místem; nikdy nepadá program, vrací se jako hodnota. */
export class FormulaError extends Error {
  constructor(
    message: string,
    readonly span: Span,
  ) {
    super(message);
    this.name = 'FormulaError';
  }
}

/** Chyba s cestou v šabloně (`parts[2].dx`, `derived.z_police`) – podoba pro AI i člověka. */
export interface FormulaIssue {
  readonly path: string;
  readonly message: string;
  /** Pořadí znaku ve vzorci od 1 (chybí u chyb celé šablony, např. kruh vztahů). */
  readonly at?: number;
}

/** `parts[2].dx: neznámá míra „šířkaa“ – myslel jste „šířka“? (znak 1)` */
export function formatIssue(issue: FormulaIssue): string {
  const at = issue.at === undefined ? '' : ` (znak ${issue.at})`;
  return `${issue.path}: ${issue.message}${at}`;
}

/** Převod chyby vzorce na chybu s cestou. */
export function issueOf(path: string, error: FormulaError): FormulaIssue {
  return { path, message: error.message, at: error.span.start + 1 };
}
