// Pohled editoru skříně pro ruční umístění panelů a dílů (interaction/place-editor-view.ts).
import type { Id } from '@bim-light/core';
import type { Viewport } from '../../canvas/viewport.ts';
import type { EditorView } from '../../interaction/place-editor-view.ts';
import type { Session } from '../../session/session.ts';
import { menuStage } from '../cabinet-menu/stage.ts';
import type { EditorViewKind } from './editor-drawing.ts';

export function editorView(s: Session, id: Id, kind: EditorViewKind, v: Viewport): EditorView | null {
  const c = s.model.cabinets[id];
  if (!c) return null;
  return { s, c, kind, v, bare: kind === 'front' && menuStage(c) === 'vnitrek' };
}
