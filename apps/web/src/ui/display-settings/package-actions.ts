// Balíček zobrazení ze souboru a do souboru (základ 31): soubor se nejdřív zkontroluje, pak otázka na stejné názvy,
// zápis jedním příkazem display.import. Prvky modelu se nemění.
import { exportDisplayPackage, parseDisplayPackage, previewImport, type ImportMode } from '@bim-light/core';
import { browserDisplayFiles, type DisplayFiles } from '../../platform/display-file.ts';
import { askChoice } from '../../session/choice.ts';
import { slovo } from '../../session/sada-okna.ts';
import type { Session } from '../../session/session.ts';

const failed = (s: Session, what: string, e: unknown) =>
  s.toast(`${what}: ${e instanceof Error ? e.message : String(e)}`, 'bad');

function question(s: Session, json: string) {
  const parsed = parseDisplayPackage(json);
  if (!parsed.ok) {
    s.toast(`Balíček se nenačetl: ${parsed.errors[0] ?? 'neznámý obsah'}`, 'bad');
    return null;
  }
  const { styles } = previewImport(s.model.display, parsed.settings);
  return askChoice<ImportMode>(s, {
    title: 'Načíst balíček zobrazení',
    text:
      `V balíčku je ${slovo('stylů', 'sad')}: ${styles.add + styles.replace}, z toho se stejným názvem jako v projektu: ` +
      `${styles.replace}. Nahradit přepíše stejnojmenné ${slovo('styly', 'sady')}, vrstvy a pravidla, i pera a velikosti na papíře. ` +
      'Ponechat obojí přidá načtené pod novým názvem. Prvky modelu se nezmění, krok jde vrátit přes Zpět.',
    options: [
      { id: 'keep-both', label: 'Ponechat obojí' },
      { id: 'replace', label: 'Nahradit', danger: true },
    ],
  });
}

export async function loadDisplayPackage(s: Session, files: DisplayFiles = browserDisplayFiles) {
  try {
    const json = await files.open();
    const mode = json === null ? null : await question(s, json);
    if (json !== null && mode && s.run('display.import', { json, mode }).ok)
      s.toast('Balíček zobrazení je načtený.');
  } catch (e) {
    failed(s, 'Balíček se nenačetl', e);
  }
}

export async function saveDisplayPackage(s: Session, files: DisplayFiles = browserDisplayFiles) {
  try {
    const name = `${s.model.project.name} – zobrazení.json`.replace(/[\\/:*?"<>|]/g, '-');
    await files.save(name, exportDisplayPackage(s.model.display));
  } catch (e) {
    failed(s, 'Balíček se neuložil', e);
  }
}
