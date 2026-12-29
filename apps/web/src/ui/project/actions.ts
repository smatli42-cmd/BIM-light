// Nabídka Soubor (sekce 17): Otevřít… (Nový ze šablony je v ui/templates/), Uložit (Ctrl+S), Uložit jako… (Ctrl+Shift+S), Poslední projekty,
// verze v prohlížeči. Nejsou to příkazy modelu (model nemění), proto nejsou v registru pro AI (Rozhodl Code).
import {
  baseOfFile,
  createGlobalId,
  openProjectFile,
  type ArchiveMeta,
  type LoadVersionResult,
} from '@bim-light/core';
import { openSession } from '../../app/boot.ts';
import { browserArchive, browserProjectPlatform } from '../../platform/project-platform.ts';
import { claimProject, holdOnly, openElsewhere } from '../../platform/project-locks.ts';
import { askChoice } from '../../session/choice.ts';
import { VERSIONS_MENU } from '../../session/backup-ui.ts';
import { flushAutosave, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { leaveForOlder, leaveProject } from './leave.ts';

const platform = browserProjectPlatform;
const archive = browserArchive;

const time = (iso: string) =>
  new Date(iso).toLocaleString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Neuložená práce v prohlížeči × soubor na disku (RD-27); bez odpovědi se neotevře nic. */
const askUnsaved = (s: Session) => async (meta: ArchiveMeta) =>
  (await askChoice(s, {
    title: 'V prohlížeči je neuložená práce',
    text: `Projekt ${meta.fileName ?? meta.name} má v prohlížeči práci z ${time(meta.updatedAt)}, která v souboru není. Co otevřít?`,
    options: [
      { id: 'work', label: 'Neuloženou práci' },
      { id: 'file', label: 'Soubor' },
    ],
  })) ?? 'cancel';

export async function openFile(s: Session) {
  if (!(await leaveProject(s))) return;
  const r = await openProjectFile(platform, archive, {
    elsewhere: async (key) => !(await claimProject(key)),
    unsaved: askUnsaved(s),
  });
  if (!r.ok) {
    if (r.cancelled && r.work) return openRecent(s, r.work);
    holdOnly(projectState(s).key);
    if (!r.cancelled) s.toast(r.error, 'bad');
    return;
  }
  const n = openSession(r.model, {
    ...(r.elsewhere ? { copyOf: baseOfFile(r.ref.name) } : { ref: r.ref }),
    issues: r.issues,
  });
  if (r.migratedFrom !== undefined)
    n.toast(
      `Projekt ze starší verze programu (schéma ${r.migratedFrom}) byl převeden. Soubor se nezmění, dokud ho neuložíte.`,
    );
  else n.toast(`Otevřeno: ${r.ref.name}`);
  if (r.keptWork) n.toast(`Neuložená práce zůstala v ${VERSIONS_MENU}.`);
  if (r.copyOf)
    n.toast(
      `${r.ref.name} je kopie projektu ze souboru ${r.copyOf}. V prohlížeči má vlastní verze, originál se nemění.`,
    );
}

type Loaded = Extract<LoadVersionResult, { ok: true }>;

/** Otevře projekt z prohlížeče; poškozená poslední verze → předchozí s hláškou. */
async function openLoaded(r: Loaded, init: { key: string; clean: boolean }) {
  const [meta, ref] = await Promise.all([archive.store.getMeta(init.key), platform.files.recall(init.key)]);
  const n = openSession(r.model, {
    ref,
    fileName: meta?.fileName ?? ref?.name,
    sample: meta?.sample,
    clean: init.clean,
    issues: r.issues,
  });
  fallbackNote(n, r);
  return n;
}

function fallbackNote(n: Session, r: Loaded) {
  if (r.newer)
    n.toast(
      `Poslední verzi uložil novější program a tady se neotevře. Otevřela se starší z ${time(r.version.createdAt)}, novější v prohlížeči zůstala.`,
      'bad',
    );
  else if (r.fallback)
    n.toast(`Poslední verze byla poškozená, otevřela se verze z ${time(r.version.createdAt)}.`, 'bad');
}

/** Projekt otevřený v jiné kartě: samostatná kopie s novým id, bez souboru (RD-26). */
function openAsCopy(r: Loaded, name: string) {
  const model = { ...r.model, project: { ...r.model.project, id: createGlobalId() } };
  fallbackNote(openSession(model, { copyOf: name, issues: r.issues }), r);
}

/** Poslední projekty / obnova po pádu: otevře poslední verzi projektu z prohlížeče. */
export async function openRecent(s: Session, key: string) {
  // Vždy přes odchod z projektu: i u právě otevřeného projektu se nejdřív uloží poslední změny (revize 05-2).
  if (!(await leaveProject(s))) return holdOnly(projectState(s).key);
  const mine = await claimProject(key);
  const meta = await archive.store.getMeta(key);
  const r = await archive.loadLatest(key);
  if (!r.ok) {
    holdOnly(projectState(s).key);
    return s.toast(r.error, 'bad');
  }
  if (!mine) return openAsCopy(r, meta?.fileName ? baseOfFile(meta.fileName) : r.model.project.name);
  // Starší verze místo nečitelné poslední není to, co je v souboru (RD-18).
  await openLoaded(r, { key, clean: !meta?.dirty && !r.fallback });
}

/** Návrat k předchozí verzi: otevře ji a hned uloží jako nejnovější (starší verze zůstanou). */
export async function restoreVersion(s: Session, versionId: string) {
  // Odpověď Zrušit na dotaz „Zahodit neuložené změny?“ návrat k verzi zastaví (revize 05-3).
  if (!(await leaveForOlder(s))) return;
  const r = await archive.load(versionId);
  if (!r.ok) return s.toast(r.error, 'bad');
  if (!(await claimProject(r.version.key))) {
    const meta = await archive.store.getMeta(r.version.key);
    return openAsCopy(r, meta?.fileName ? baseOfFile(meta.fileName) : r.model.project.name);
  }
  const n = await openLoaded(r, { key: r.version.key, clean: false });
  const st = projectState(n);
  st.restored = n.model;
  const { sample, fileName } = st;
  const saved = await archive.save({ model: n.model, kind: 'auto', dirty: true, sample, fileName });
  n.toast(`Otevřena verze z ${time(r.version.createdAt)}.`);
  if (!saved.ok) n.toast(saved.error, 'bad');
}

/** Odloží nabídku obnovy (práce zůstane neuložená v Posledních projektech). */
export const dismissRecovery = (key: string) => archive.postpone(key);

/** Úklid: u projektu nechá jen 3 nejnovější průběžné verze (ruční zůstanou). */
export async function cleanupVersions(s: Session, key: string) {
  const n = await archive.prune(key, 3);
  s.toast(`Smazáno starších verzí: ${n}.`);
  // Uvolnilo se místo: práce, která se kvůli němu neuložila, nečeká na další změnu.
  await flushAutosave(s, archive);
}

export async function removeProject(s: Session, key: string, name: string) {
  if ((await openElsewhere()).has(key))
    return s.toast(`„${name}“ je otevřený v jiné kartě. Nejdřív ji zavři.`, 'bad');
  if (!window.confirm(`Smazat „${name}“ z prohlížeče i se všemi verzemi? Soubory na disku zůstanou.`)) return;
  await archive.store.removeProject(key);
  s.toast(`„${name}“ smazán z prohlížeče.`);
}

export { saveFile } from './save.ts';
export { time as versionTime };
