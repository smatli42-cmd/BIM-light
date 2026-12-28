// Ctrl+S / Ctrl+Shift+S (i v poli, místo uložení stránky prohlížečem), název záložky s hvězdičkou a varování
// při zavření záložky s neuloženými změnami (sekce 17).
import { useEffect } from 'preact/hooks';
import { browserArchive } from '../../platform/project-platform.ts';
import { flushAutosave, isDirty, projectTitle } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { saveFile } from './actions.ts';
import { isReloading } from './reload.ts';

export function useProjectKeys(s: Session) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 's') return;
      e.preventDefault();
      e.stopPropagation();
      void saveFile(s, e.shiftKey);
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (isReloading()) return;
      void flushAutosave(s, browserArchive);
      if (!isDirty(s)) return;
      e.preventDefault();
      e.returnValue = '';
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flushAutosave(s, browserArchive);
    };
    const title = () => {
      document.title = `${isDirty(s) ? '* ' : ''}${projectTitle(s)} – BIM-light`;
    };
    title();
    const off = s.subscribe((kind) => kind === 'state' && title());
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      off();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [s]);
}
