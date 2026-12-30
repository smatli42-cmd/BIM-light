// Export IFC (plán stěn Z3): celý model do IFC4, zápis přes Platform (základ 13). Položka nabídky Soubor
// (připomínka uživatele 2026-11-30: méně řádků a tlačítek nahoře; Revit / Archicad mají export v Souboru).
import { pickIdsOf } from '@bim-light/core';
import { exportIfcReport } from '@bim-light/ifc';
import type { Session } from '../session/session.ts';
import { browserPlatform } from '../platform/browser.ts';
import { uiPick } from '../session/selection.ts';
import { ifcExportMessage, ifcPersonalNotice } from './export-ifc-message.ts';

/** Bezpečný název souboru z názvu projektu. */
const fileName = (name: string) => `${name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'projekt'}.ifc`;

/**
 * Vadný prvek export nezastaví (revize 48-1): hláška řekne, kolik prvků se zapsalo a které se vynechaly;
 * vynechané prvky jde z hlášky rovnou vybrat.
 */
export function exportIfcFile(s: Session) {
  const notice = ifcPersonalNotice(s.model);
  if (notice && !window.confirm(notice)) return;
  const name = fileName(s.model.project.name);
  const timestamp = new Date().toISOString().slice(0, 19);
  const r = exportIfcReport(s.model, { fileName: name, timestamp, ports: true });
  const pick = uiPick(
    pickIdsOf(
      s.model,
      r.skipped.map((x) => x.id),
    ),
  );
  const select = () => (s.selection.setKinds(pick), s.changed());
  const action = Object.keys(pick).length ? { label: 'Vybrat vynechané', run: select } : undefined;
  void browserPlatform
    .writeTextAtomic(name, r.text)
    .then(() => s.toast(ifcExportMessage(r, name), r.skipped.length ? 'bad' : 'ok', action));
}
