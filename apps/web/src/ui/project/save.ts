// Uložit (Ctrl+S) a Uložit jako: soubor, který mezitím změnil jiný počítač, jiná karta nebo AI přes most, se
// nepřepíše bez dotazu (RD-25). Kopie projektu z jiné karty se ukládá jen do nového souboru (RD-26).
import { baseOfFile, saveProjectFile, type Model } from '@bim-light/core';
import {
  browserArchive as archive,
  browserProjectPlatform as platform,
} from '../../platform/project-platform.ts';
import { askChoice } from '../../session/choice.ts';
import { isOpenSession, toastSaveError } from '../../session/current.ts';
import { blockedByLock } from '../../session/edit-lock.ts';
import {
  flushAutosave,
  isDirty,
  markSaved,
  ownModel,
  projectState,
  projectTitle,
} from '../../session/project.ts';
import { VERSIONS_MENU } from '../../session/backup-ui.ts';
import type { Session } from '../../session/session.ts';
import { afterBackup } from './backup-actions.ts';

/** Navržený název nového souboru u kopie. */
export const copyName = (fileName: string) => `${baseOfFile(fileName)} – kopie`;

async function write(s: Session, model: Model, as: boolean, name?: string) {
  const st = projectState(s);
  const base = { ref: st.ref, sample: st.sample };
  const suggested = name ?? (st.copyOf && copyName(st.copyOf));
  const r = await saveProjectFile(platform, archive, model, { ...base, as, suggested });
  // Ptát se jde jen v otevřeném projektu; po odchodu z něj se soubor nepřepíše a řekne se to.
  if (r.ok || !('changed' in r) || !isOpenSession(s)) return r;
  const answer = await askChoice(s, {
    title: r.newer ? 'Soubor je z novější verze programu' : 'Soubor mezitím změnil někdo jiný',
    text: r.newer
      ? `${r.changed} uložila novější verze programu a tahle ho neumí přečíst, proto ho nepřepíše. Tvoje práce je zatím jen v programu.`
      : `${r.changed} se od posledního načtení změnil (jiný počítač, jiná karta nebo AI). Tvoje práce je zatím jen v programu.`,
    options: [
      { id: 'copy', label: 'Uložit jako kopii…' },
      ...(r.newer ? [] : [{ id: 'overwrite', label: 'Přepsat soubor', danger: true }]),
    ],
  });
  if (answer === null) return { ok: false as const, cancelled: true as const };
  const how = answer === 'copy' ? { as: true, suggested: copyName(r.changed) } : { overwrite: true };
  return saveProjectFile(platform, archive, model, { ...base, ...how });
}

/** false = uživatel uložení zrušil nebo se nepovedlo. */
async function saveOnce(s: Session, as: boolean, name?: string): Promise<boolean> {
  // Rozdělané průběžné uložení se nejdřív dokončí, aby ruční verze byla v prohlížeči poslední (revize 05-4).
  await flushAutosave(s, archive);
  const model = s.model;
  const r = await write(s, model, as, name);
  if (!r.ok) {
    if (!r.cancelled) toastSaveError(s, projectTitle(s), r.error);
    return false;
  }
  markSaved(s, r.ref, model);
  // Co přibylo během zápisu (AI, otevřený dialog), se hned uloží do prohlížeče za ruční verzi (RD-3).
  await flushAutosave(s, archive);
  const how = r.ref.writable ? 'Uloženo' : 'Staženo';
  s.toast(`${how}: ${r.ref.name}`, 'ok');
  const old = r.backups.converted;
  if (old)
    s.toast(
      `Soubor byl ze starší verze programu. Jeho původní podoba je ${old.inFolder ? 've složce záloh' : 've Stažených souborech'} (${old.name}) a v ${VERSIONS_MENU}.`,
    );
  afterBackup(s, r.backups);
  if (r.warning) s.toast(`Datovaná verze se do prohlížeče neuložila: ${r.warning}`, 'bad');
  return true;
}

/** Běžící uložení; `again` / `as` = během něj přišlo Uložit / Uložit jako. */
const running = new WeakMap<Session, { again: boolean; as: boolean }>();

/** Soubor se právě zapisuje. */
export const isSaving = (s: Session) => running.has(s);

/** `name` = navržený název nového souboru. */
export async function saveFile(s: Session, as = false, name?: string) {
  // Cvičný projekt lekce se neukládá – jinak by přepsal soubor projektu uživatele (revize 05-1).
  if (!ownModel(s))
    return s.toast(
      'Cvičný projekt lekce se neukládá. Ukonči lekci – vrátí se tvůj projekt a ten pak ulož.',
      'bad',
    );
  // Rozdělaná dávka AI do souboru nejde: kdyby se vrátila, zůstala by v něm půlka úpravy.
  if (blockedByLock(s)) return;
  // Dvě uložení naráz by si vlastní zápis spletla s cizí změnou: druhé počká a uloží, co mezitím přibylo.
  const now = running.get(s);
  if (now) return void (now[as ? 'as' : 'again'] = true);
  const run = { again: false, as: false };
  running.set(s, run);
  try {
    let ok = await saveOnce(s, as, name);
    while (run.as || (ok && run.again && isDirty(s))) {
      const next = run.as;
      run.again = run.as = false;
      ok = await saveOnce(s, next);
    }
  } finally {
    running.delete(s);
  }
}
