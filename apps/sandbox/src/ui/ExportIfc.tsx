// Export IFC (plán stěn Z3): celý model do IFC4, zápis přes Platform (základ 13). Položka nabídky Soubor
// (připomínka uživatele 2026-11-30: méně řádků a tlačítek nahoře; Revit / Archicad mají export v Souboru).
import { exportIfc } from '@bim-light/ifc';
import type { Session } from '../session/session.ts';
import { browserPlatform } from '../platform/browser.ts';

/** Bezpečný název souboru z názvu projektu. */
const fileName = (name: string) => `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'projekt'}.ifc`;

export function exportIfcFile(s: Session) {
  const name = fileName(s.model.project.name);
  const text = exportIfc(s.model, { fileName: name, timestamp: new Date().toISOString().slice(0, 19) });
  void browserPlatform.writeTextAtomic(name, text).then(() => s.toast(`Exportováno: ${name}`, 'ok'));
}
