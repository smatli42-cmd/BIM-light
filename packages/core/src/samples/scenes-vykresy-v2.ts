// Recept scény výkresů V2 (návrh výkresových listů 3.3–3.7, výkres interiéru 4.7): dům, místnost, řez na sever,
// výkres místnosti; složky D.1.1 a Atypy; výkres s půdorysem a řezem pod ním v projekční vazbě, výkres atypů
// s výkresem místnosti a výkres kusu skříně (pohledy atypu nábytku). Jen příkazy z registru; polohu řezu spočítá jádro (snapDrawing = projekční vazba).
import { vec } from '../geometry/index.ts';
import { drawingRect } from '../sheet/layout.ts';
import { pieceViewIds } from '../piece-drawing/names.ts';
import { projectionTarget } from '../sheet/snap.ts';
import { fillProjectInfo } from './scenes-vykresy.ts';
import { titleBlocksRecipe } from './vykresy-v3-recept.ts';
import { sheetContentRecipe } from './vykresy-v3-obsah.ts';
import type { SampleContext } from './types.ts';

function house(c: SampleContext): string {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(0, 8000), vec(10000, 8000), vec(10000, 0)],
    closed: true,
  });
  c.line(vec(6000, 0), vec(6000, 8000), { typeId: c.type('Zdivo 300') });
  const [roomId] = c.run('room.create', { storeyId: c.storeyId, point: vec(8000, 4000), name: 'Šatna' });
  return roomId as string;
}

/** Řez pod půdorysem tak, aby stejné x modelu bylo nad sebou (projekční vazba spočítaná jádrem). */
function alignSection(c: SampleContext, sheetId: string, drawingId: string) {
  const sheet = c.model.sheets[sheetId];
  const plan = sheet?.drawings[0];
  const d = sheet?.drawings.find((x) => x.id === drawingId);
  const x = plan && d ? projectionTarget(c.model, d, plan, 'x') : null;
  if (d && x !== null) c.run('sheet.moveDrawing', { sheetId, drawingId, at: { x, y: d.at.y } });
}

export function sheetsScene(c: SampleContext) {
  const roomId = house(c);
  fillProjectInfo(c);
  const [sectionId] = c.run('section.create', {
    start: vec(-1500, 4000),
    end: vec(11500, 4000),
    direction: 'left',
  });
  c.run('section.update', { sectionId, scale: 100 });
  const [elevationId] = c.run('roomElevation.create', { roomId });
  c.run('view.setScale', { viewId: c.viewId, scale: 100 });
  const [arch] = c.run('sheetFolder.create', { preset: 'architektura' });
  const [atyp] = c.run('sheetFolder.create', { preset: 'atypy' });
  const [sheetId] = c.run('sheet.place', {
    folderId: arch,
    source: { kind: 'storey', id: c.storeyId },
    at: { x: 120, y: 205 },
  });
  const [drawingId] = c.run('sheet.place', {
    sheetId,
    source: { kind: 'section', id: sectionId },
    at: { x: 125, y: 95 },
  });
  alignSection(c, sheetId as string, drawingId as string);
  c.run('sheet.update', { sheetId, data: { issueDate: '2026-12-11' } });
  // Výkres místnosti (výkres interiéru 4.7) v 1:50 na A1 – rozvinuté pohledy všech stěn se vejdou.
  c.run('roomElevation.update', { roomElevationId: elevationId, scale: 50 });
  const [atypSheet] = c.run('sheet.create', { folderId: atyp, format: { key: 'A1', landscape: true } });
  c.run('sheet.place', { sheetId: atypSheet, source: { kind: 'roomElevation', id: elevationId } });
  const atypSheet2 = cabinetSheet(c, atyp as string);
  const [study] = c.run('sheetFolder.create', { name: 'Studie', prefix: 'S' });
  titleBlocksRecipe(c, study as string, atypSheet2);
  sheetContentRecipe(c, arch as string, sheetId as string);
}

/**
 * Výkres skříně (výkres pro truhláře): skříň v šatně, její výkres kusu (pieceDrawing.create –
 * půdorys, čelo, řez) vedle sebe na A3; půdorys bez titulku, titulek čela nad kresbou
 * na střed s vlastním řádkem (připomínka k titulku).
 */
function cabinetSheet(c: SampleContext, folderId: string): string | undefined {
  const [cabinetId] = c.run('cabinet.create', {
    storeyId: c.storeyId,
    point: vec(9850, 4000),
    angle: -90,
    width: 1200,
    height: 2100,
    depth: 600,
    plinth: 80,
    shelves: 4,
    doors: 2,
    mark: 'A1',
    name: 'Šatní skříň',
  });
  c.run('pieceDrawing.create', { targetId: cabinetId, sides: ['top', 'front', 'section'], scale: 25 });
  const views = pieceViewIds(c.model, cabinetId as string);
  if (!views.top || !views.front || !views.section) return undefined;
  const [sheetId] = c.run('sheet.place', {
    folderId,
    source: { kind: 'section', id: views.top },
    at: { x: 80, y: 200 },
  });
  const plan = c.model.sheets[sheetId as string]?.drawings[0];
  if (plan) c.run('sheet.setDrawingTitle', { sheetId, drawingId: plan.id, showTitle: false });
  const [front] = c.run('sheet.place', {
    sheetId,
    source: { kind: 'section', id: views.front },
    at: { x: 200, y: 180 },
  });
  const box = front && c.model.sheets[sheetId as string]?.drawings.find((d) => d.id === front);
  if (box) {
    const r = drawingRect(c.model, box);
    c.run('sheet.setDrawingTitle', {
      sheetId,
      drawingId: front,
      title: '{Název pohledu} – čelní pohled {Měřítko}',
    });
    c.run('sheet.setTitlePos', {
      sheetId,
      drawingId: front,
      pos: { x: r.w / 2, y: r.h + 4, align: 'center' },
    });
  }
  c.run('sheet.place', { sheetId, source: { kind: 'section', id: views.section }, at: { x: 320, y: 180 } });
  c.run('sheet.update', { sheetId, name: 'A1 Šatní skříň – výkres kusu' });
  return sheetId as string;
}
