// Zálohy po uložení, výběr složky a obnovení zálohy (docs/STAV-ukladani.md 26–35).
import {
  listBackups,
  parseProject,
  readBackup,
  textStamp,
  type DiskBackup,
  type MadeBackups,
} from '@bim-light/core';
import { openSession } from '../../app/boot.ts';
import {
  allowBackupFolder,
  pickBackupFolder,
  postponeOffer,
  shouldOfferFolder,
} from '../../platform/backup-folder.ts';
import {
  browserArchive as archive,
  browserProjectPlatform as platform,
} from '../../platform/project-platform.ts';
import { closeBackupWindow, openBackupWindow, VERSIONS_MENU } from '../../session/backup-ui.ts';
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { leaveForOlder } from './leave.ts';

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Nepovedená záloha se oznámí jednou; znovu až poté, co se zase některá povedla nebo se změnila složka. */
let told = false;

/** Po povedeném uložení: oznámí nepovedenou zálohu, nebo nabídne výběr složky. */
export function afterBackup(s: Session, made: MadeBackups) {
  if (!platform.backups) return;
  if (made.disk || made.converted?.inFolder) told = false;
  if (made.problem && !told) {
    told = true;
    s.toast(
      `Projekt je uložený, jen záloha se do složky nezapsala: ${made.problem}. Starší verze jsou zatím v prohlížeči (${VERSIONS_MENU}).`,
      'ok',
      { label: 'Nastavit…', run: () => openBackupWindow(s, 'settings') },
    );
  }
  void shouldOfferFolder()
    .then((yes) => yes && openBackupWindow(s, 'offer'))
    .catch(() => undefined);
}

/** Vybere složku záloh; true = vybraná. */
export async function chooseFolder(s: Session): Promise<boolean> {
  try {
    if (!(await pickBackupFolder())) return false;
    told = false;
    s.toast('Složka záloh je nastavená pro všechny projekty.', 'ok');
    return true;
  } catch (e) {
    s.toast(`Složku se nepodařilo nastavit: ${why(e)}`, 'bad');
    return false;
  }
}

export async function allowFolder(s: Session) {
  try {
    await allowBackupFolder();
    told = false;
  } catch (e) {
    s.toast(`Zálohy do složky nejdou zapisovat: ${why(e)}`, 'bad');
  }
}

export function postponeFolder(s: Session) {
  closeBackupWindow(s);
  void postponeOffer().catch(() => undefined);
}

/** Zálohy projektu na disku; `problem` = složka je vybraná, ale teď nejde číst. */
export async function diskBackups(key: string): Promise<{ list: DiskBackup[]; problem?: string }> {
  try {
    const root = await platform.backups?.open();
    return { list: root ? await listBackups(root, key) : [] };
  } catch (e) {
    return { list: [], problem: why(e) };
  }
}

/**
 * Otevře zálohu jako týž projekt (stejný klíč i soubor, ať se jmenuje jakkoli). Soubor se změní až dalším Uložit
 * a jeho dosavadní obsah se tím také zálohuje, takže obnovení jde vrátit. Rozdělaná práce zůstane v prohlížeči natrvalo.
 */
export async function restoreBackup(s: Session, b: DiskBackup, when: string) {
  let text: string;
  try {
    const root = await platform.backups?.open();
    if (!root) return s.toast('Složka záloh není vybraná.', 'bad');
    text = await readBackup(root, b);
  } catch (e) {
    return s.toast(`Zálohu se nepodařilo přečíst: ${why(e)}`, 'bad');
  }
  const r = parseProject(text);
  if (!r.ok) return s.toast(`${b.file}: ${r.error}`, 'bad');
  if (!(await leaveForOlder(s))) return;
  const { key, ref, fileName, sample, copyOf } = projectState(s);
  const model = { ...r.model, project: { ...r.model.project, id: key } };
  const n = openSession(model, { ref, fileName, sample, copyOf, clean: false, issues: r.issues });
  projectState(n).restored = n.model;
  const saved = await archive.save({ model: n.model, kind: 'auto', dirty: true, sample, fileName });
  n.toast(`Otevřena záloha z ${when}. Soubor se změní, až dáš Uložit.`);
  if (textStamp(text) !== b.stamp)
    n.toast(`Soubor zálohy ${b.file} od té doby někdo změnil, nemusí to být původní stav.`, 'bad');
  if (!saved.ok) n.toast(saved.error, 'bad');
}
