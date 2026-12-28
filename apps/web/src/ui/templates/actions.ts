// Šablony projektu v aplikaci (návrh šablon a pohledů 4.2, SP3): Soubor › Nový ze šablony, Uložit jako šablonu…,
// Šablony… (výchozí, přejmenovat, smazat, stáhnout, nahrát). Nejsou to příkazy modelu – šablonu sestaví jádro
// (templateModel, TemplateStore), uložení jde přes Platform (IndexedDB); AI má dotazy template.pack / inspect
// a nástroje mostu template_*.
import {
  builtinTemplate,
  builtinTemplates,
  BUILTIN_BASIC,
  createGlobalId,
  isBuiltinTemplate,
  originPrints,
  projectFromTemplate,
  serializeTemplate,
  templateFileName,
  templateModel,
  type Template,
  type TemplateLoad,
  type TemplateParts,
} from '@bim-light/core';
import { openSession } from '../../app/boot.ts';
import { readStored, writeStored } from '../../platform/stored.ts';
import { DEFAULT_TEMPLATE, openTemplateFile, saveTemplateFile } from '../../platform/template-files.ts';
import { browserTemplates } from '../../platform/template-platform.ts';
import { addBrowserAtyps, ensureAtypLibrary } from '../../session/atyp-library.ts';
import { addBrowserPresets } from '../../session/ceiling-presets.ts';
import type { Session } from '../../session/session.ts';
import { leaveProject } from '../project/leave.ts';

export interface TemplateRow {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: number;
  readonly savedAt: string;
  readonly builtin: boolean;
  /** Nečitelný soubor (jen v seznamu Šablony…, smazat). */
  readonly broken?: string;
}

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Vestavěné šablony nahoře, pak uložené podle názvu; poškozené na konci. */
export async function templateRows(): Promise<TemplateRow[]> {
  const builtin = builtinTemplates().map((t) => ({ ...t, builtin: true }));
  const saved = await browserTemplates.list().catch(() => []);
  const rows = saved.map((t): TemplateRow => {
    if (!('name' in t))
      return {
        id: t.file,
        name: t.file,
        description: '',
        version: 0,
        savedAt: '',
        builtin: false,
        broken: t.broken,
      };
    const { id, name, description, version, savedAt } = t;
    return { id, name, description, version, savedAt, builtin: false };
  });
  return [...builtin, ...rows];
}

/** Výchozí šablona (Soubor › Nový ji předvybere). */
export const defaultTemplateId = () => readStored(DEFAULT_TEMPLATE) ?? BUILTIN_BASIC;
export const setDefaultTemplate = (id: string) =>
  writeStored(DEFAULT_TEMPLATE, id === BUILTIN_BASIC ? null : id);

/** Vestavěné šablony se staví z kódu – v jednom běhu stránky jen jednou. */
const builtCache = new Map<string, Template>();

/** Šablona s modelem (vestavěná nebo z prohlížeče; starší projde migracemi). */
export async function loadTemplate(id: string): Promise<TemplateLoad> {
  if (isBuiltinTemplate(id)) {
    const cached = builtCache.get(id) ?? builtinTemplate(id, () => createGlobalId());
    if (!cached) return { ok: false, error: `Šablona ${id} neexistuje` };
    builtCache.set(id, cached);
    return { ok: true, template: cached };
  }
  return browserTemplates.read(id).catch((e: unknown) => ({ ok: false as const, error: why(e) }));
}

/** Nový projekt ze šablony; chybí-li šablona, použije se BIM-light – základní a program to řekne. */
export async function newFromTemplate(s: Session, id: string, name: string) {
  if (!(await leaveProject(s))) return;
  let r = await loadTemplate(id);
  const missing = r.ok ? '' : r.error;
  if (!r.ok) r = await loadTemplate(BUILTIN_BASIC);
  if (!r.ok) return s.toast(r.error, 'bad');
  const n = openSession(
    projectFromTemplate(r.template, () => createGlobalId(), name),
    {},
  );
  if (missing) n.toast(`${missing} – nový projekt vznikl z šablony BIM-light – základní.`, 'bad');
  else n.toast(`Nový projekt ze šablony „${r.template.name}“.`);
  if ('migratedFrom' in r && r.migratedFrom !== undefined)
    n.toast(`Šablona byla ze starší verze programu (schéma ${r.migratedFrom}) a převedla se.`);
}

export interface SaveAsTemplate {
  readonly name: string;
  readonly description: string;
  readonly parts: TemplateParts;
  /** Přepsat uloženou šablonu (nová verze); chybí = nová šablona. */
  readonly replaceId?: string | undefined;
  readonly makeDefault: boolean;
  /** Přidat do projektu i šablony Moje atypy a předlohy, které má jen prohlížeč. */
  readonly library?: boolean;
}

/** Uloží aktuální projekt jako šablonu do prohlížeče; vrací id, null = chyba (ohlášená). */
export async function saveAsTemplate(s: Session, o: SaveAsTemplate): Promise<string | null> {
  try {
    if (o.library) {
      await ensureAtypLibrary();
      addBrowserAtyps(s);
      addBrowserPresets(s);
    }
    const t = await browserTemplates.save(templateModel(s.model, o.parts), {
      name: o.name,
      description: o.description,
      ...(o.replaceId ? { replaceId: o.replaceId } : {}),
    });
    if (o.makeDefault) setDefaultTemplate(t.id);
    // Projekt, který svou šablonu právě přepsal, zná její nový stav (jinak by hlásil „šablona má změny“).
    if (s.model.project.templateRef?.id === t.id)
      s.run('project.linkTemplate', {
        id: t.id,
        name: t.name,
        version: t.version,
        items: originPrints(t.project),
      });
    s.toast(`Šablona „${t.name}“ uložena (verze ${t.version}).`, 'ok');
    return t.id;
  } catch (e) {
    s.toast(`Šablonu se nepodařilo uložit: ${why(e)}`, 'bad');
    return null;
  }
}

/** Stáhne šablonu jako soubor .bimtpl (přenos na jiný počítač, kolegům). */
export async function downloadTemplate(s: Session, id: string) {
  const r = await loadTemplate(id);
  if (!r.ok) return s.toast(r.error, 'bad');
  try {
    const name = await saveTemplateFile(templateFileName(r.template.name), serializeTemplate(r.template));
    if (name) s.toast(`Šablona stažena: ${name}`, 'ok');
  } catch (e) {
    s.toast(`Šablonu se nepodařilo stáhnout: ${why(e)}`, 'bad');
  }
}

/** Nahraje šablonu ze souboru; neplatný soubor nic nezmění. */
export async function uploadTemplate(s: Session): Promise<boolean> {
  try {
    const text = await openTemplateFile();
    if (text === null) return false;
    const r = await browserTemplates.importText(text);
    if (!r.ok) return (s.toast(r.error, 'bad'), false);
    s.toast(`Šablona „${r.template.name}“ (verze ${r.template.version}) nahrána.`, 'ok');
    return true;
  } catch (e) {
    s.toast(`Šablonu se nepodařilo nahrát: ${why(e)}`, 'bad');
    return false;
  }
}

export async function renameTemplate(s: Session, id: string, name: string) {
  await browserTemplates.rename(id, name).catch((e: unknown) => s.toast(why(e), 'bad'));
}

export async function removeTemplate(s: Session, row: TemplateRow) {
  if (!window.confirm(`Smazat šablonu „${row.name}“ z prohlížeče? Projekty z ní vzniklé zůstanou.`)) return;
  // Poškozený soubor má místo id název souboru – TemplateStore.remove umí obojí.
  await browserTemplates.remove(row.id);
  if (defaultTemplateId() === row.id) setDefaultTemplate(BUILTIN_BASIC);
  s.toast(`Šablona „${row.name}“ smazána.`);
}
