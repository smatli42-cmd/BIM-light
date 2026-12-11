// Kancelářský standard informací o projektu jako soubor JSON (návrh výkresových listů 3.2): uložit = stažení
// obsahu dotazu project.infoStandard, načíst = výběr souboru a příkaz project.applyInfoStandard (jeden krok Zpět).
import { INFO_STANDARD_EXTENSION } from '@bim-light/core';
import { download, pickWithInput } from '../../platform/files-browser.ts';
import type { Session } from '../../session/session.ts';

export function saveInfoStandard(s: Session) {
  const r = s.editor.query('project.infoStandard', {});
  if (!r.ok) return s.toast(r.error.message, 'bad');
  const office = s.model.project.info?.values['officeName'] ?? 'kancelar';
  const name = office.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'kancelar';
  download(`${name}${INFO_STANDARD_EXTENSION}`, `${JSON.stringify(r.data, null, 2)}\n`);
  s.toast('Standard informací o projektu uložen (kancelář, projektanti, vlastník).');
}

export async function loadInfoStandard(s: Session) {
  const file = await pickWithInput('.json,application/json', 'pi-standard-input');
  if (!file) return;
  let standard: unknown;
  try {
    standard = JSON.parse(await file.text());
  } catch {
    return s.toast(`Soubor „${file.name}“ není platný JSON.`, 'bad');
  }
  const r = s.run('project.applyInfoStandard', { standard });
  if (r.ok) s.toast(`Načten standard „${file.name}“ – kancelář, projektanti a vlastník.`);
}
