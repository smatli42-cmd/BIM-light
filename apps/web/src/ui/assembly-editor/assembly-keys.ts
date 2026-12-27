// Klávesy okna editoru sestavy (A5d): okno nemá plátno půdorysu, takže Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) vrátí
// a zopakuje krok jako v půdorysu a v editoru skříně, Ctrl+A vybere všechny kusy a společné díly (pravidla-interakce),
// Esc zruší výběr kusu / dílu (nápověda spodní lišty),
// nástroj Kóta a výběr vlastní kóty; Delete smaže vybranou vlastní kótu, kus, společný díl, desku nebo panel.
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
import { softItem, softPiece } from '../../session/assembly-soft.ts';
import { dropSoft, softRefOf } from '../../session/assembly-soft-ref.ts';
import { closeAsmPage } from '../../session/assembly-menu.ts';
import { stopAdding } from '../../session/assembly-add.ts';
import { dropAsmTool, stopAsmTool } from '../../session/assembly-tool.ts';
import { closeMenuPage } from '../../session/cabinet-menu.ts';
import { placeToolOf, setPlaceTool } from '../../session/item-place-tool.ts';
import { dropPicked } from '../cabinet-menu/assembly/Head.tsx';
import { placeKey } from '../../interaction/item-placer.ts';
import type { Session } from '../../session/session.ts';

export function useAssemblyKeys(s: Session, index: number, aId: Id) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || fieldKeepsKey(e) || s.active !== index) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const a = s.model.furnitureAssemblies[aId];
      const [ref, soft] = [a && softPiece(s, a), a && softItem(s, a)];
      // Panel nebo sedák v ruce: čísla, mezerník, C, Enter a Esc patří nástroji.
      if (ref && placeKey(s, ref.id, e)) return e.preventDefault();
      if (ctrl && /^[zy]$/i.test(e.key)) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) s.undo();
        else s.redo();
      } else if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'a') {
        if (a) boxAssemblyPick(s, aId, assemblyPickIds(s.model, a), 'replace');
      } else if (e.key === 'Escape' && !ctrl && escapeAsmDimTool(s, aId)) {
        /* Esc nejdřív nástroj Kóta (rozdělaná kóta, pak nástroj) */
      } else if (e.key === 'Escape' && !ctrl && stopAsmTool(s, aId)) {
        /* Esc ukončí natahování společného dílu nebo výřez */
      } else if (e.key === 'Escape' && !ctrl && stopAdding(s)) {
        /* Esc ukončí přidávání skříní z půdorysu */
      } else if (e.key === 'Escape' && !ctrl && a && closeAsmPage(s, a)) {
        /* Esc zavře stránku panelu dřív než výběr */
      } else if (e.key === 'Escape' && !ctrl && pickedAsmDim(s, aId)) pickAsmDim(s, aId, null);
      else if (e.key === 'Escape' && !ctrl && assemblyPick(aId)) setAssemblyPick(s, aId, null);
      else if (e.key === 'Escape' && !ctrl && soft) {
        if (!(ref && closeMenuPage(s, ref.id))) dropSoft(s, aId);
      } else if (e.key === 'Delete' && !ctrl && !soft && deletePickedAsmDim(s, aId)) {
        /* smazaná vybraná vlastní kóta */
      } else if (e.key === 'Delete' && !ctrl && a && (soft || assemblyPick(aId))) dropPicked({ s, a });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s, index, aId]);
  // Zavřený editor (i otevřený kus nebo jiná sestava v okně) nástroje Kóta, výřez a společný díl vypne, jako editor skříně.
  useEffect(
    () => () => {
      resetAsmDimTool(aId);
      dropAsmTool(aId);
      const ref = softRefOf(aId);
      if (ref && placeToolOf(ref)) setPlaceTool(s, ref, null);
    },
    [aId],
  );
}
