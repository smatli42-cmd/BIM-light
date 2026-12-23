// Zdroje souboru PDF společné všem stránkám: písma, obrysy písmen pro lemovku, vrstvy a průhlednosti. Stránka si
// pamatuje jen to, co použila; objekty se zapíšou jednou.
import { PDFHexString, PDFName, type PDFContext, type PDFRef } from 'pdf-lib';
import type { ContentResources } from './content.ts';
import { PdfFont } from './font/font.ts';
import { writeFont } from './font/write.ts';
import type { FontChoice, TextResources } from './text.ts';
import type { PdfFontFile } from './types.ts';

type Kind = 'Font' | 'XObject' | 'ExtGState' | 'Properties';

/** Výchozí písmo výkresu; bez nainstalovaného ISOCPEUR ho i na obrazovce zastupuje přiložený osifont. */
const DEFAULT_FAMILY = 'ISOCPEUR';

interface LoadedFont {
  readonly file: PdfFontFile;
  readonly font: PdfFont;
  readonly key: string;
  readonly ref: PDFRef;
}

/** Co použila jedna stránka. */
export class PageResources {
  private readonly used = new Map<Kind, Map<string, PDFRef>>();

  add(kind: Kind, name: string, ref: PDFRef): string {
    const own = this.used.get(kind) ?? new Map<string, PDFRef>();
    this.used.set(kind, own.set(name, ref));
    return name;
  }

  dict(): Record<string, Record<string, PDFRef>> {
    return Object.fromEntries([...this.used].map(([k, v]) => [k, Object.fromEntries(v)]));
  }
}

export class FileResources implements ContentResources, TextResources {
  page = new PageResources();
  readonly layerRefs = new Map<string, PDFRef>();
  readonly notes = new Set<string>();
  private readonly alphas = new Map<number, { name: string; ref: PDFRef }>();
  private readonly glyphs = new Map<string, { name: string; ref: PDFRef } | null>();
  private readonly fonts: LoadedFont[] = [];

  constructor(
    private readonly ctx: PDFContext,
    files: readonly PdfFontFile[],
  ) {
    for (const file of files) this.load(file);
    if (!this.fonts.length) throw new Error('Export do PDF nemá písmo výkresu');
  }

  private load(file: PdfFontFile): void {
    try {
      const font = new PdfFont(file.data);
      this.fonts.push({ file, font, key: `F${this.fonts.length + 1}`, ref: this.ctx.nextRef() });
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      this.notes.add(`Písmo „${file.family || 'osifont'}“ se nedá vložit (${why})`);
    }
  }

  layer(name: string): string {
    let ref = this.layerRefs.get(name);
    if (!ref) {
      ref = this.ctx.register(this.ctx.obj({ Type: 'OCG', Name: PDFHexString.fromText(name) }));
      this.layerRefs.set(name, ref);
    }
    return this.page.add('Properties', `L${[...this.layerRefs.keys()].indexOf(name) + 1}`, ref);
  }

  alpha(value: number): string {
    let own = this.alphas.get(value);
    if (!own) {
      const ref = this.ctx.register(this.ctx.obj({ Type: 'ExtGState', ca: value }));
      own = { name: `A${this.alphas.size + 1}`, ref };
      this.alphas.set(value, own);
    }
    return this.page.add('ExtGState', own.name, own.ref);
  }

  choose(family: string | undefined, bold: boolean, italic: boolean): FontChoice {
    const name = family?.trim() || DEFAULT_FAMILY;
    const same = this.fonts.filter((f) => f.file.family.toLowerCase() === name.toLowerCase());
    if (!same.length && name.toUpperCase() !== DEFAULT_FAMILY)
      this.notes.add(`Písmo „${name}“ nemá export k dispozici, texty jsou výchozím písmem výkresu`);
    const list = same.length ? same : this.fonts.filter((f) => !f.file.family);
    const miss = (f: LoadedFont) => Number(!!f.file.bold !== bold) + Number(!!f.file.italic !== italic);
    const own = (list.length ? list : this.fonts).reduce((a, b) => (miss(b) < miss(a) ? b : a));
    this.page.add('Font', own.key, own.ref);
    const { file, font, key } = own;
    return { font, key, synthBold: bold && !file.bold, synthItalic: italic && !file.italic };
  }

  glyph(f: FontChoice, glyph: number): string {
    const id = `${f.key}g${glyph}`;
    let own = this.glyphs.get(id);
    if (own === undefined) {
      const path = f.font.path(glyph);
      const em = f.font.type.unitsPerEm;
      const dict = { Type: 'XObject', Subtype: 'Form', BBox: [-em, -em, em * 5, em * 2], Resources: {} };
      own = path ? { name: id, ref: this.ctx.register(this.ctx.flateStream(`${path}\nS`, dict)) } : null;
      this.glyphs.set(id, own);
    }
    return own ? this.page.add('XObject', own.name, own.ref) : '';
  }

  /** Zapíše písma s použitými znaky; volá se po všech stránkách. */
  finish(): void {
    for (const f of this.fonts) {
      if (!f.font.used.size) continue;
      writeFont(this.ctx, f.ref, f.font, f.file.family || 'osifont');
      const missing = [...f.font.missing].join(' ');
      if (missing) this.notes.add(`Písmo výkresu nemá znaky ${missing} – v PDF je místo nich otazník`);
    }
  }

  /** Vrstvy v pořadí `order`; neznámá jména za nimi. */
  orderedLayers(order: readonly string[]): string[] {
    const known = order.filter((n) => this.layerRefs.has(n));
    return [...known, ...[...this.layerRefs.keys()].filter((n) => !order.includes(n))];
  }

  layerCatalog(names: readonly string[]) {
    const refs = names.map((n) => this.layerRefs.get(n) as PDFRef);
    const D = { Name: PDFHexString.fromText('Vrstvy'), BaseState: PDFName.of('ON'), ON: refs, Order: refs };
    return this.ctx.obj({ OCGs: refs, D });
  }
}
