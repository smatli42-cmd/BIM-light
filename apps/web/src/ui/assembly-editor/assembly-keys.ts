// Klávesy okna editoru sestavy (A5d): okno nemá plátno půdorysu, takže Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) vrátí
// a zopakuje krok jako v půdorysu a v editoru skříně, Ctrl+A vybere všechny kusy a společné díly (pravidla-interakce),
// Esc zruší výběr kusu / dílu (nápověda spodní lišty),
// nástroj Kóta a výběr vlastní kóty; Delete smaže vybranou vlastní kótu.
// Jen v aktivním okně a mimo pole; tah konce dílu má vlastní klávesy (zachytí je dřív).
import { fieldKeepsKey } from '../../keys/field.ts';
import { assemblyPickIds, type Id } from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import {
  deletePickedAsmDim,
  escapeAsmDimTool,
  pickAsmDim,
  pickedAsmDim,
  resetAsmDimTool,
} from '../../session/assembly-dim-tool.ts';
import { assemblyPick, boxAssemblyPick, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';

export function useAssemblyKeys(s: Session, index: number, aId: Id) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || fieldKeepsKey(e) || s.active !== index) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && /^[zy]$/i.test(e.key)) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
        else s.redo();
      } else if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'a') {
        const a = s.model.furnitureAssemblies[aId];
        if (a) boxAssemblyPick(s, aId, assemblyPickIds(s.model, a), 'replace');
      } else if (e.key === 'Escape' && !ctrl && escapeAsmDimTool(s, aId)) {
        /* Esc nejdřív nástroj Kóta (rozdělaná kóta, pak nástroj) */
      } else if (e.key === 'Escape' && !ctrl && pickedAsmDim(s, aId)) pickAsmDim(s, aId, null);
      else if (e.key === 'Escape' && !ctrl && assemblyPick(aId)) setAssemblyPick(s, aId, null);
      else if (e.key === 'Delete' && !ctrl && deletePickedAsmDim(s, aId)) {
        /* smazaná vybraná vlastní kóta */
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s, index, aId]);
  // Zavřený editor (i otevřený kus nebo jiná sestava v okně) nástroj Kóta vypne, jako editor skříně.
  useEffect(() => () => resetAsmDimTool(aId), [aId]);
}
