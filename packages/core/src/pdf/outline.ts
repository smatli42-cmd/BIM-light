// Záložky PDF: složky výkresů a v nich výkresy, výkresy bez složky na nejvyšší úrovni.
import { PDFHexString, type PDFContext, type PDFRef } from 'pdf-lib';
import type { Model } from '../model/types.ts';
import { folderLabel, sheetLabel } from '../sheet/export-plan.ts';
import type { Sheet } from '../sheet/types.ts';

interface Node {
  readonly title: string;
  readonly page: PDFRef;
  readonly children: Node[];
}

function tree(m: Model, pages: readonly { sheet: Sheet; page: PDFRef }[]): Node[] {
  const roots: Node[] = [];
  const folders = new Map<string, Node>();
  for (const { sheet, page } of pages) {
    const node: Node = { title: sheetLabel(m, sheet), page, children: [] };
    const f = sheet.folderId ? m.sheetFolders[sheet.folderId] : undefined;
    if (!f) {
      roots.push(node);
      continue;
    }
    let home = folders.get(f.id);
    if (!home) {
      home = { title: folderLabel(f), page, children: [] };
      folders.set(f.id, home);
      roots.push(home);
    }
    home.children.push(node);
  }
  return roots;
}

/** Zapíše uzly pod rodiče; vrátí první, poslední a počet viditelných záložek. */
function level(ctx: PDFContext, nodes: readonly Node[], parent: PDFRef) {
  const refs = nodes.map(() => ctx.nextRef());
  let count = nodes.length;
  nodes.forEach((n, i) => {
    const own = refs[i] as PDFRef;
    const kids = n.children.length ? level(ctx, n.children, own) : null;
    count += kids?.Count ?? 0;
    ctx.assign(
      own,
      ctx.obj({
        Title: PDFHexString.fromText(n.title),
        Parent: parent,
        Dest: [n.page, 'Fit'],
        ...(refs[i - 1] && { Prev: refs[i - 1] as PDFRef }),
        ...(refs[i + 1] && { Next: refs[i + 1] as PDFRef }),
        ...kids,
      }),
    );
  });
  return { First: refs[0] as PDFRef, Last: refs[refs.length - 1] as PDFRef, Count: count };
}

export function writeOutline(
  ctx: PDFContext,
  m: Model,
  pages: readonly { sheet: Sheet; page: PDFRef }[],
): PDFRef {
  const root = ctx.nextRef();
  ctx.assign(root, ctx.obj({ Type: 'Outlines', ...level(ctx, tree(m, pages), root) }));
  return root;
}
