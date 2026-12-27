// Kopie mezi projekty v aplikaci (docs/STAV-kopie-mezi-projekty.md): Ctrl+C uloží k výběru i balíček s plnými
// daty a pošle ho do schránky sdílené s jinými kartami; Ctrl+V v jiné kartě vezme novější schránku. Soubor
// s výběrem (.bimmod) jde přes Soubor › Uložit výběr do souboru… a Vložit ze souboru…. Rozhoduje se tu jen,
// odkud vkládat – vložení samo je příkaz registru (clipboard.paste, selection.copy, wall.paste).
import { elementsWord } from '../ui/content-list/types.ts';
import {
  clipFileName,
  itemOf,
  kindName,
  readClipPackage,
  serializeClipPackage,
  type ClipPackage,
  type ClipPlatform,
  type DefinitionUse,
  type Id,
  type SelectionIds,
} from '@bim-light/core';
import { browserClip } from '../platform/clip-browser.ts';
import { moveSelectionParams } from '../session/move-selection.ts';
import type { Session } from '../session/session.ts';
import type { Clipboard } from './clipboard.ts';

/** Platforma schránky (testy ji mohou podstrčit). */
export const clipPlatform: { current: ClipPlatform } = { current: browserClip };

/** Balíček výběru do schránky; chyba (okno bez stěny) se jen zapamatuje – v témže projektu se vloží i tak. */
export function packClip(s: Session, sel: SelectionIds): Partial<Clipboard> {
  const stamp = Date.now();
  const r = s.editor.query('clipboard.pack', sel);
  const share = (text: string, error?: string) =>
    void clipPlatform.current
      .write({ text, stamp, ...(error ? { error } : {}) })
      .catch((e: unknown) => s.toast(e instanceof Error ? e.message : String(e), 'bad'));
  if (!r.ok) {
    share('', r.error.message);
    return { projectId: s.model.project.id, stamp, packError: r.error.message };
  }
  const pkg = r.data as ClipPackage;
  share(serializeClipPackage(pkg));
  return { projectId: s.model.project.id, stamp, pkg };
}

/** Schránka jen z balíčku (jiná karta, soubor). */
export const clipFromPackage = (pkg: ClipPackage, stamp: number): Clipboard => ({
  walls: [],
  connections: [],
  base: pkg.base,
  projectId: pkg.source.projectId,
  pkg,
  stamp,
});

/** Ctrl+V: novější výběr z jiné karty nahradí vlastní schránku. */
export async function pullShared(s: Session): Promise<void> {
  const shared = await clipPlatform.current.read().catch(() => null);
  if (!shared || shared.stamp <= (s.clipboard?.stamp ?? 0)) return;
  if (shared.error) {
    s.clipboard = {
      walls: [],
      connections: [],
      base: { x: 0, y: 0 },
      packError: shared.error,
      stamp: shared.stamp,
    };
    return;
  }
  try {
    s.clipboard = clipFromPackage(readClipPackage(shared.text), shared.stamp);
  } catch (e) {
    // Nečitelná schránka (jiná verze, poškozená): zůstane vlastní, ale program to řekne.
    const why = e instanceof Error ? e.message : String(e);
    s.toast(`Výběr z jiné karty nejde vložit: ${why}${s.clipboard ? ' Vkládá se starší výběr.' : ''}`, 'bad');
  }
}

const exists = (s: Session, sel: SelectionIds) =>
  Object.values(sel).every((ids) => (ids ?? []).every((id: Id) => itemOf(s.model, id)));

/** Odkud vložit: originály v témže projektu, popis stěn, nebo balíček s plnými daty; null = nejde. */
export function pasteMode(s: Session): 'sel' | 'walls' | 'pkg' | null {
  const c = s.clipboard;
  if (!c) return null;
  const same = (c.projectId ?? s.model.project.id) === s.model.project.id;
  if (same && c.sel && exists(s, c.sel)) return 'sel';
  if (same && !c.sel && c.walls.length) return 'walls';
  return c.pkg ? 'pkg' : null;
}

/** Hláška po vložení z jiného projektu: odkud, kolik prvků, které definice přibyly. */
export function pasteNote(pkg: ClipPackage, count: number, uses: readonly DefinitionUse[]): string {
  const added = uses.filter((u) => u.action !== 'reuse' && !u.part.startsWith('display.'));
  const names = added.slice(0, 4).map((u) => u.as);
  const more = added.length > 4 ? ` a ${added.length - 4} dalších` : '';
  const defs = added.length
    ? ` Nové v projektu: ${names.join(', ')}${more}.`
    : ' Typy a materiály už v projektu byly.';
  return `Vloženo z projektu „${pkg.source.projectName}“: ${elementsWord(count)}.${defs}`;
}

/** Soubor › Uložit výběr do souboru…: balíček vybraných prvků jako soubor .bimmod. */
export async function saveSelectionFile(s: Session): Promise<void> {
  const r = s.editor.query('clipboard.pack', moveSelectionParams(s.selection));
  if (!r.ok) return s.toast(r.error.message, 'bad');
  const pkg = r.data as ClipPackage;
  const kinds = new Set(Object.keys(pkg.selection));
  const what = kinds.size === 1 && kinds.has('stairIds') ? kindName('stair')[0] : 'Výběr';
  try {
    const name = await clipPlatform.current.saveFile(clipFileName(pkg, what), serializeClipPackage(pkg));
    if (name)
      s.toast(`Výběr uložen do souboru ${name}. Vložíš ho v jiném projektu: Soubor › Vložit ze souboru…`);
  } catch (e) {
    s.toast(`Uložení výběru selhalo: ${e instanceof Error ? e.message : String(e)}`, 'bad');
  }
}

/** Soubor › Vložit ze souboru…: načte balíček a nese ho na kurzoru jako Ctrl+V. */
export async function pasteFromFile(s: Session): Promise<void> {
  let text: string | null;
  try {
    text = await clipPlatform.current.openFile();
  } catch (e) {
    return s.toast(`Soubor nejde otevřít: ${e instanceof Error ? e.message : String(e)}`, 'bad');
  }
  if (text === null) return;
  try {
    s.clipboard = clipFromPackage(readClipPackage(text), Date.now());
  } catch (e) {
    return s.toast(e instanceof Error ? e.message : String(e), 'bad');
  }
  s.setTool('paste');
}
