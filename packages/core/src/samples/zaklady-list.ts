// List výkresu základů A2 (docs/maketa-zaklady.md V1): půdorys 1 : 50, detail paty 1 : 20, výkaz, legenda a poznámky.
// Legenda a poznámky jsou 2D kresba listu. Vymyšlená data, jen příkazy.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { boxCenter } from '../sheet/layout.ts';
import { sourceBox, sourceInfo } from '../sheet/source.ts';
import type { SheetSource } from '../sheet/types.ts';
import type { SampleContext } from './types.ts';

const HEIGHT = 420;
/** Bod listu podle makety: x zleva, y shora (mm). */
const at = (x: number, y: number): Vec2 => ({ x, y: HEIGHT - y });

class Sheet {
  constructor(
    private readonly c: SampleContext,
    private readonly sheetId: Id,
  ) {}

  /** Kresba tak, aby její počátek (0, 0) ležel v bodě papíru; s titulkem nad ní. */
  place(source: SheetSource, origin: Vec2, title: string, titleAt: Vec2): Id {
    const { model } = this.c;
    const [box, scale] = [sourceBox(model, source), sourceInfo(model, source)?.scale ?? 50];
    const mid = boxCenter(box);
    const point = { x: origin.x + mid.x / scale, y: origin.y + mid.y / scale };
    this.c.run('sheet.place', { sheetId: this.sheetId, source, at: point });
    const drawing = this.c.model.sheets[this.sheetId]?.drawings.at(-1);
    this.c.run('sheet.setDrawingTitle', { sheetId: this.sheetId, drawingId: drawing?.id, showTitle: false });
    this.text(titleAt, title, 5);
    return drawing?.id ?? '';
  }

  draw(shape: Record<string, unknown>, props: Record<string, unknown> = {}): void {
    this.c.run('draft.create', { sheetId: this.sheetId, shape, ...props });
  }

  text(p: Vec2, text: string, height = 2.8, bold = false): void {
    this.draw({ kind: 'text', at: p, text, height, ...(bold && { bold }) });
  }

  line(a: Vec2, b: Vec2, pen: number, more: Record<string, unknown> = {}): void {
    this.draw({ kind: 'line', a, b }, { pen, ...more });
  }

  box(x: number, y: number, w: number, h: number, hatchId: string | null, pen: number): void {
    const points = [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)];
    const boundary = { points, bulges: [0, 0, 0, 0], closed: true };
    if (!hatchId) return this.draw({ kind: 'polyline', path: boundary }, { pen });
    this.draw(
      { kind: 'hatch', boundary, holes: [], hatchId, hatchPen: 1, fillColor: null, outline: true },
      { pen },
    );
  }
}

const LINES: readonly (readonly [number, string | null, string, string?])[] = [
  [6, null, 'obrys v úrovni základové spáry'],
  [4, null, 'hrany viditelné shora (ztracené bednění)'],
  [4, 'dashed', 'prostupy a skryté hrany'],
  [3, 'dash-dot', 'obrys sloupku nad patkou'],
  [4, 'dashed', 'zemnicí pásek FeZn 30 × 4, kroužek = vývod', '#8a5a00'],
];
const HATCHES = [
  ['beton-prosty', 'prostý beton'],
  ['beton-vyztuzeny', 'železobeton, vylité ztracené bednění'],
  ['zdivo', 'zdivo keramické'],
  ['sterk', 'štěrk zhutněný'],
  ['zasypy', 'zásyp'],
  ['teren', 'rostlý terén'],
] as const;

function legend(s: Sheet, x: number, y: number): void {
  s.text(at(x, y), 'LEGENDA', 4);
  LINES.forEach(([pen, lineType, text, color], i) => {
    const row = y + 7.5 + i * 6.4;
    s.line(at(x, row), at(x + 16, row), pen, { ...(lineType && { lineType }), ...(color && { color }) });
    s.text(at(x + 20, row + 1), text);
  });
  const box = y + 7.5 + LINES.length * 6.4 - 2.6;
  s.box(x + 2, box, 12, 7.6, null, 2);
  s.line(at(x + 2, box + 3.8), at(x + 14, box + 3.8), 2);
  s.text(at(x + 3.6, box + 2.9), '-0,300', 2.2);
  s.text(at(x + 3.6, box + 6.7), '-1,300', 2.2);
  s.text(at(x + 20, box + 5), 'nahoře vrch základu, dole základová spára');
  HATCHES.forEach(([hatch, text], i) => {
    const row = y + 4 + i * 7.4;
    s.box(x + 122, row, 14, 5.4, `hatch.${hatch}`, 2);
    s.text(at(x + 140, row + 3.8), text);
  });
}

const NOTES = [
  '±0,000 = podlaha 1.NP. Upravený terén −0,300.',
  'Rozměry základů, výztuž a třídy betonu určí statik. Základovou spáru převezme geolog nebo statik.',
  'Prostupy a zemnicí pásek osadit před betonáží. Polohu ověřit podle výkresů profesí.',
  'Hydroizolace je zároveň ochrana proti radonu, prostupy utěsnit manžetou.',
];

function notes(s: Sheet, x: number, y: number): void {
  s.text(at(x, y), 'POZNÁMKY', 4);
  NOTES.forEach((t, i) => s.text(at(x, y + 7 + i * 5.4), `${i + 1}. ${t}`));
}

function bill(c: SampleContext, s: Sheet, sheetId: Id, x: number, y: number): void {
  const [id = ''] = c.run('schedule.create', {
    ...{ source: 'footings', name: 'Výkaz základů', groupBy: ['mark', 'element', 'size', 'material'] },
    ...{ itemize: false, sortBy: 'mark' },
    fields: ['mark', 'element', 'count', 'length', 'size', 'concrete', 'formwork', 'insulation'],
  });
  const source = { kind: 'schedule', id } as const;
  const mid = boxCenter(sourceBox(c.model, source));
  c.run('sheet.place', { sheetId, source, at: { x: x + mid.x, y: HEIGHT - y + mid.y } });
  s.text(
    at(x, y + 69),
    'Průnik v rohu a v T je započtený jednou. Otvory pro prostupy jsou odečtené. Beton litý přímo do výkopu: přidat 3,5 %.',
    2.5,
  );
}

function info(c: SampleContext): void {
  c.run('project.setInfo', {
    values: {
      ...{ projectName: 'Ukázka – Rodinný dům s podkrovím', stage: 'ukázka', date: '2026-12-25' },
      ...{ buildingName: 'Rodinný dům s podkrovím', site: 'Horní Vzorov' },
      ...{ clientName: 'Rodina Vzorová', officeName: 'Ateliér Vzor', drawnBy: 'Jana Příkladová' },
    },
  });
}

/** List A2 „Výkres základů“ ve složce Architektura. */
export function foundationSheet(c: SampleContext, viewId: Id, sectionId: Id): Id {
  info(c);
  const [folderId] = c.run('sheetFolder.create', { preset: 'architektura' });
  const format = { key: 'A2', landscape: true };
  const [sheetId = ''] = c.run('sheet.create', { folderId, name: 'Výkres základů', format });
  const s = new Sheet(c, sheetId);
  s.place({ kind: 'view', id: viewId }, at(62, 230), 'PŮDORYS ZÁKLADŮ 1 : 50', at(30, 24));
  const title = 'DETAIL A – PATA OBVODOVÉ STĚNY 1 : 20';
  const drawingId = s.place({ kind: 'section', id: sectionId }, at(342, 82), title, at(325, 24));
  // Ořez těsně pod vrchem řezu: stěna pokračuje, její ukončení se nekreslí.
  const crop = { min: { x: -400, y: -1660 }, max: { x: 4400, y: 770 } };
  c.run('sheet.cropDrawing', { sheetId, drawingId, crop });
  bill(c, s, sheetId, 325, 190);
  legend(s, 325, 270);
  notes(s, 30, 372);
  return sheetId;
}
