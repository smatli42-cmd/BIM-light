// Nabídka Soubor (sekce 17): Otevřít… (Nový ze šablony je v ui/templates/), Uložit (Ctrl+S), Uložit jako… (Ctrl+Shift+S), Poslední projekty,
// verze v prohlížeči. Nejsou to příkazy modelu (model nemění), proto nejsou v registru pro AI (Rozhodl Code).
import { openProjectFile, saveProjectFile, type LoadVersionResult } from '@bim-light/core';
import { openSession } from '../../app/boot.ts';
import { browserArchive, browserProjectPlatform } from '../../platform/project-platform.ts';
import { flushAutosave, markSaved, ownModel, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { leaveProject } from './leave.ts';

const platform = browserProjectPlatform;
const archive = browserArchive;

const time = (iso: string) =>
  new Date(iso).toLocaleString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export async function openFile(s: Session) {
  if (!(await leaveProject(s))) return;
  const r = await openProjectFile(platform, archive);
  if (!r.ok) {
    if (!r.cancelled) s.toast(r.error, 'bad');
    return;
  }
  const n = openSession(r.model, { ref: r.ref, issues: r.issues });
  if (r.migratedFrom !== undefined)
    n.toast(
      `Projekt ze starší verze programu (schéma ${r.migratedFrom}) byl převeden. Soubor se nezmění, dokud ho neuložíte.`,
    );
  else n.toast(`Otevřeno: ${r.ref.name}`);
  if (r.copyOf)
    n.toast(
      `${r.ref.name} je kopie projektu ze souboru ${r.copyOf}. V prohlížeči má vlastní verze, originál se nemění.`,
    );
}

export async function saveFile(s: Session, as = false) {
  // Cvičný projekt lekce se neukládá – jinak by přepsal soubor projektu uživatele (revize 05-1).
  if (!ownModel(s))
    return s.toast(
      'Cvičný projekt lekce se neukládá. Ukonči lekci – vrátí se tvůj projekt a ten pak ulož.',
      'bad',
    );
  const st = projectState(s);
  // Rozdělané průběžné uložení se nejdřív dokončí, aby ruční verze byla v prohlížeči poslední (revize 05-4).
  await flushAutosave(s, archive);
  const model = s.model;
  const r = await saveProjectFile(platform, archive, model, { ref: st.ref, as, sample: st.sample });
  if (!r.ok) {
    if (!r.cancelled) s.toast(r.error, 'bad');
    return;
  }
  markSaved(s, r.ref, model);
  // Co přibylo během zápisu (AI, otevřený dialog), se hned uloží do prohlížeče za ruční verzi (RD-3).
  await flushAutosave(s, archive);
  const how = r.ref.writable ? 'Uloženo' : 'Staženo';
  s.toast(`${how}: ${r.ref.name} (verze ${r.label})`, 'ok');
  if (r.warning) s.toast(`Datovaná verze se do prohlížeče neuložila: ${r.warning}`, 'bad');
}

/** Otevře projekt z prohlížeče; poškozená poslední verze → předchozí s hláškou. */
function openLoaded(r: LoadVersionResult, init: { key: string; clean: boolean }) {
  if (!r.ok) return null;
  return Promise.all([archive.store.getMeta(init.key), platform.files.recall(init.key)]).then(
    ([meta, ref]) => {
      const n = openSession(r.model, {
        ref,
        fileName: meta?.fileName ?? ref?.name,
        sample: meta?.sample,
        clean: init.clean,
        issues: r.issues,
      });
      if (r.fallback)
        n.toast(`Poslední verze byla poškozená, otevřela se verze z ${time(r.version.createdAt)}.`, 'bad');
      return n;
    },
  );
}

/** Poslední projekty / obnova po pádu: otevře poslední verzi projektu z prohlížeče. */
export async function openRecent(s: Session, key: string) {
  // Vždy přes odchod z projektu: i u právě otevřeného projektu se nejdřív uloží poslední změny (revize 05-2).
  if (!(await leaveProject(s))) return;
  const meta = await archive.store.getMeta(key);
  const r = await archive.loadLatest(key);
  if (!r.ok) return s.toast(r.error, 'bad');
  // Starší verze místo nečitelné poslední není to, co je v souboru (RD-18).
  await openLoaded(r, { key, clean: !meta?.dirty && !r.fallback });
}

/** Návrat k předchozí verzi: otevře ji a hned uloží jako nejnovější (starší verze zůstanou). */
export async function restoreVersion(s: Session, versionId: string) {
  // Odpověď Zrušit na dotaz „Zahodit neuložené změny?“ návrat k verzi zastaví (revize 05-3).
  if (!(await leaveProject(s))) return;
  const r = await archive.load(versionId);
  if (!r.ok) return s.toast(r.error, 'bad');
  const n = await openLoaded(r, { key: r.version.key, clean: false });
  if (!n) return;
  const st = projectState(n);
  const { sample, fileName } = st;
  const saved = await archive.save({ model: n.model, kind: 'auto', dirty: true, sample, fileName });
  n.toast(`Otevřena verze z ${time(r.version.createdAt)}.`);
  if (!saved.ok) n.toast(saved.error, 'bad');
}

/** Zahodí nabídku obnovy (práce zůstane v Posledních projektech). */
export const dismissRecovery = (key: string) => archive.setDirty(key, false);

/** Úklid: u projektu nechá jen 3 nejnovější průběžné verze (ruční zůstanou). */
export async function cleanupVersions(s: Session, key: string) {
  const n = await archive.prune(key, 3);
  s.toast(`Smazáno starších verzí: ${n}.`);
}

export async function removeProject(s: Session, key: string, name: string) {
  if (!window.confirm(`Smazat „${name}“ z prohlížeče i se všemi verzemi? Soubory na disku zůstanou.`)) return;
  await archive.store.removeProject(key);
  s.toast(`„${name}“ smazán z prohlížeče.`);
}

export { time as versionTime };
