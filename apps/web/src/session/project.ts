// Stav otevřeného projektu (sekce 17): soubor, neuložené změny (hvězdička), ukázka a průběžné ukládání do
// prohlížeče s krátkým zpožděním po změně (ne při každém tahu myší – tah je náhled, model se mění až příkazem).
import type { FileRef, IntegrityIssue, Model, ProjectArchive } from '@bim-light/core';
import { VERSIONS_MENU } from './backup-ui.ts';
import { editLock, settledModel } from './edit-lock.ts';
import type { Session } from './session.ts';

/** Zpoždění průběžného uložení po poslední změně (ms). */
export const AUTOSAVE_MS = 1000;

export interface ProjectInit {
  ref?: FileRef | undefined;
  fileName?: string | undefined;
  /** Klíč ukázky: ukázka je samostatný projekt, rozdělaný projekt nepřepíše. */
  sample?: string | undefined;
  /** Model odpovídá souboru (otevřený / uložený); false = obnovená neuložená práce. */
  clean?: boolean | undefined;
  /** Porušení celistvosti nalezená při načtení (revize 02-1): ukáže je pruh Kontrola modelu. */
  issues?: readonly IntegrityIssue[] | undefined;
  /** Kopie projektu otevřeného v jiné kartě: název originálu; soubor dostane až uložením (RD-26). */
  copyOf?: string | undefined;
}

export interface ProjectState {
  /** Klíč projektu v úložišti = GlobalId projektu při otevření. */
  readonly key: string;
  ref?: FileRef | undefined;
  fileName?: string | undefined;
  sample?: string | undefined;
  /** Kopie projektu z jiné karty (název originálu), dokud se neuloží do vlastního souboru. */
  copyOf?: string | undefined;
  /** Model při posledním uložení / otevření souboru (null = nikdy neuložený do souboru). */
  saved: Model | null;
  /** Model poslední verze v prohlížeči (na začátku výchozí – nový nezměněný projekt se neukládá). */
  autosaved: Model;
  /** Model obnovený ze starší verze nebo zálohy; dokud se nezmění, není v něm nová práce. */
  restored?: Model | undefined;
  /** Čas poslední verze v prohlížeči. */
  storedAt?: Date | undefined;
  /** Poslední průběžné uložení selhalo (hláška, Nový / Otevřít se pak zeptá). */
  failed: boolean;
  /** Proč se práce teď průběžně neukládá (lišta `StorageBanner`); platí, jen když `failed`. */
  problem?: string | undefined;
  /** Porušení celistvosti nalezená při otevření projektu (jen hláška; model se kvůli nim nemění). */
  loadIssues?: readonly IntegrityIssue[] | undefined;
  timer?: ReturnType<typeof setTimeout> | undefined;
  pending?: Promise<void>;
  /** Model naposledy zařazeného zápisu do prohlížeče. */
  queued?: Model | undefined;
}

const states = new WeakMap<Session, ProjectState>();

export function initProject(s: Session, init: ProjectInit = {}): ProjectState {
  const st: ProjectState = {
    key: s.model.project.id,
    ref: init.ref,
    fileName: init.fileName ?? init.ref?.name,
    sample: init.sample,
    copyOf: init.copyOf,
    saved: init.clean === false ? null : s.model,
    autosaved: s.model,
    failed: false,
    loadIssues: init.issues,
  };
  states.set(s, st);
  return st;
}

export const projectState = (s: Session): ProjectState => states.get(s) ?? initProject(s);

/** Model je projekt sezení (ne cvičný projekt lekce). */
export const ownModel = (s: Session) => s.model.project.id === projectState(s).key;

/** Neuložené změny proti souboru (hvězdička v záhlaví, varování při zavření záložky). */
export function isDirty(s: Session): boolean {
  const st = projectState(s);
  if (!ownModel(s)) return false;
  return st.saved === null || s.model !== st.saved;
}

/** Projekt má něco, co stojí za uložení (nezměněný nový projekt ne). */
const worthStoring = (s: Session) => {
  const st = projectState(s);
  return ownModel(s) && settledModel(s) !== st.autosaved;
};

/** Název v záhlaví: soubor bez přípony, jinak název projektu; ukázka je označená. */
export function projectTitle(s: Session): string {
  const st = projectState(s);
  if (st.copyOf) return `${st.copyOf} – kopie`;
  const name = st.fileName?.replace(/\.bim$/i, '') ?? s.model.project.name;
  return st.sample && !st.fileName ? `Ukázka – ${name}` : name;
}

/** Uloží verzi do prohlížeče hned (před Nový / Otevřít / zavřením záložky). */
export function flushAutosave(s: Session, archive: ProjectArchive): Promise<void> {
  const st = projectState(s);
  // Během dávky AI se uloží stav před ní a odložené uložení zůstane naplánované na její konec.
  if (!editLock(s)) {
    clearTimeout(st.timer);
    st.timer = undefined;
  }
  if (!worthStoring(s)) return st.pending ?? Promise.resolve();
  const model = settledModel(s);
  // Stav „neuloženo“ patří k tomuto modelu: zjistí se hned, ne až při zápisu (mezitím může začít lekce).
  const dirty = st.saved === null || model !== st.saved;
  st.queued = model;
  const store = async () => {
    const r = await archive
      .save({ model, kind: 'auto', dirty, sample: st.sample, fileName: st.fileName })
      .catch((e: unknown) => ({ ok: false as const, quota: false, error: String(e) }));
    if (r.ok) {
      st.autosaved = model;
      st.storedAt = new Date();
      st.failed = false;
      // Zpět během zápisu: platí zase starší model, který byl jako uložený přeskočen (RD-4).
      if (st.queued === model && !st.timer && worthStoring(s)) void flushAutosave(s, archive);
    } else {
      const first = !st.failed;
      st.failed = true;
      st.problem = r.quota ? 'v prohlížeči dochází místo' : r.error;
      if (first)
        s.toast(
          r.quota
            ? `V prohlížeči dochází místo, průběžné ukládání se zastavilo. Uložte projekt do souboru, nebo ukliďte staré verze (${VERSIONS_MENU}).`
            : `${r.error}. Uložte projekt do souboru.`,
          'bad',
        );
    }
    s.changed();
  };
  // Chyba jednoho uložení (i výjimka posluchače rozhraní) nesmí zastavit další uložení (revize 04-2).
  const run = () =>
    store().catch((e: unknown) => {
      st.failed = true;
      st.problem = e instanceof Error ? e.message : String(e);
      console.error('[průběžné uložení]', e);
    });
  st.pending = (st.pending ?? Promise.resolve()).then(run, run);
  return st.pending;
}

/** Po každé změně modelu naplánuje průběžné uložení (debounce). */
export function watchAutosave(s: Session, archive: ProjectArchive, delay = AUTOSAVE_MS): () => void {
  const plan = () => {
    const st = projectState(s);
    clearTimeout(st.timer);
    st.timer = undefined;
    // Dávka AI: s uložením se počká na její konec.
    if (editLock(s)) st.timer = setTimeout(plan, delay);
    else if (worthStoring(s)) st.timer = setTimeout(() => void flushAutosave(s, archive), delay);
  };
  return s.editor.subscribe(plan);
}

/** Přepočte tvary šablon (knihovna odečítání se načetla); projekt se tím nestane neuloženým. */
export function refreshShapes(s: Session) {
  const st = projectState(s);
  const [saved, stored] = [s.model === st.saved, s.model === st.autosaved];
  s.editor.refreshTemplates();
  if (saved) st.saved = s.model;
  if (stored) st.autosaved = s.model;
  s.changed();
}

/**
 * Soubor byl uložen s modelem `model`: hvězdička zmizí, verze v prohlížeči je ruční. Změnil-li se model během
 * zápisu, zůstává neuložený a volající ho uloží do prohlížeče znovu (`flushAutosave`, RD-3).
 */
export function markSaved(s: Session, ref: FileRef, model: Model = s.model) {
  const st = projectState(s);
  st.ref = ref;
  st.fileName = ref.name;
  st.copyOf = undefined;
  st.saved = model;
  st.autosaved = model;
  st.storedAt = new Date();
  st.failed = false;
  s.changed();
}
