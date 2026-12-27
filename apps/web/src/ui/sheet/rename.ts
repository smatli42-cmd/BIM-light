// Přejmenování všeho, co je v Organizátoru (připomínka k V2-4): každý druh svým příkazem z registru, jeden
// krok Zpět. Podlaží storey.update, uložený pohled view.rename, řez section.rename, výkres místnosti
// roomElevation.update, 3D pohled view3d.rename, výkres kusu pieceDrawing.update, výkaz schedule.update (V3), výkres sheet.update, složka sheetFolder.update.
import type { Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { PlaceSource } from './organizer-actions.ts';

export function renameSource(s: Session, src: PlaceSource, name: string) {
  if (src.kind === 'storey') s.run('storey.update', { storeyId: src.id, name });
  else if (src.kind === 'pieceDrawing') s.run('pieceDrawing.update', { drawingId: src.id, name });
  else if (src.kind === 'view') s.run('view.rename', { viewId: src.id, name });
  else if (src.kind === 'section') s.run('section.rename', { sectionId: src.id, name });
  else if (src.kind === 'schedule') s.run('schedule.update', { scheduleId: src.id, name });
  else if (src.kind === 'view3d') s.run('view3d.rename', { viewId: src.id, name });
  else s.run('roomElevation.update', { roomElevationId: src.id, name });
}

export const renameSheet = (s: Session, sheetId: Id, name: string) =>
  s.run('sheet.update', { sheetId, name });

export const renameFolder = (s: Session, folderId: Id, name: string) =>
  s.run('sheetFolder.update', { folderId, name });
