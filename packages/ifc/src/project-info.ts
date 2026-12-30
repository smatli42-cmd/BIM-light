// Údaje z Informací o projektu v IFC (návrhy 12-30, A14): adresa stavby do budovy, stavebník jako vlastnost projektu.
// Jen to, co uživatel vyplnil; aplikace před exportem upozorní, že údaje v souboru budou.
import { infoValue, type Model } from '@bim-light/core';
import type { IfcContext } from './context.ts';
import { textProp, writeProps } from './props.ts';
import { str, type Raw } from './step.ts';

/** Adresa stavby jako IfcPostalAddress (každý řádek zvlášť); prázdná = null. */
export function buildingAddress(c: IfcContext, m: Model): Raw | null {
  const lines = infoValue(m, 'address')
    .split('\n')
    .flatMap((l) => (l.trim() ? [str(l.trim())] : []));
  if (!lines.length) return null;
  return c.w.add('IfcPostalAddress', [null, null, null, null, lines, null, null, null, null, null]);
}

/** Stavebník (investor) jako vlastnost projektu; prázdný se nezapíše. */
export function writeClient(c: IfcContext, m: Model, project: Raw): void {
  const props = textProp(c, 'Stavebník', infoValue(m, 'clientName').trim());
  writeProps(c, `${m.project.id}/info`, project, 'BIMlight_ProjectInfo', props);
}
