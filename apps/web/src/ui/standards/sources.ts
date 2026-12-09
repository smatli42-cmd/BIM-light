// Zdroje a cíle dialogu Převzít nastavení / Uložit do šablony (návrh šablon a pohledů 5.1, 5.2): šablony
// (vestavěné i uložené v prohlížeči), jiné projekty uložené v prohlížeči a soubor .bim / .bimtpl z disku.
// Zdroj jde jádru jako objekt souboru (JSON) – stejně jako ho pošle most k AI.
import { serializeProject, serializeTemplate, type TemplateRef } from '@bim-light/core';
import { browserArchive } from '../../platform/project-platform.ts';
import { openStandardsFile } from '../../platform/template-files.ts';
import { browserTemplates } from '../../platform/template-platform.ts';
import { projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { loadTemplate, templateRows } from '../templates/actions.ts';

export interface SourceOption {
  /** „t:<id šablony>“ nebo „p:<klíč projektu v prohlížeči>“. */
  readonly key: string;
  readonly label: string;
  readonly group: 'Šablony' | 'Projekty v prohlížeči';
  readonly version?: number;
}

export interface LoadedSource {
  readonly label: string;
  /** Obsah souboru jako JSON (šablona nebo projekt). */
  readonly file: unknown;
}

export type SourceLoad =
  ({ readonly ok: true } & LoadedSource) | { readonly ok: false; readonly error: string };

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const templateKey = (id: string) => `t:${id}`;

/** Nabídka zdrojů: šablony a ostatní projekty v prohlížeči; `saved` = jen uložené šablony (cíl uložení). */
export async function sourceOptions(s: Session, saved = false): Promise<SourceOption[]> {
  const rows = (await templateRows()).filter((r) => !r.broken && !(saved && r.builtin));
  const templates = rows.map((r): SourceOption => ({
    key: templateKey(r.id),
    label: r.builtin ? r.name : `${r.name} (verze ${r.version})`,
    group: 'Šablony',
    ...(r.builtin ? {} : { version: r.version }),
  }));
  if (saved) return templates;
  const own = projectState(s).key;
  const projects = await browserArchive.projects().catch(() => []);
  const others = projects
    .filter((m) => m.key !== own)
    .map((m): SourceOption => ({
      key: `p:${m.key}`,
      label: m.fileName?.replace(/\.bim$/i, '') ?? m.name,
      group: 'Projekty v prohlížeči',
    }));
  return [...templates, ...others];
}

/** Načte zdroj z nabídky jako objekt souboru. */
export async function loadSource(o: SourceOption): Promise<SourceLoad> {
  try {
    if (o.key.startsWith('t:')) {
      const r = await loadTemplate(o.key.slice(2));
      if (!r.ok) return r;
      return { ok: true, label: o.label, file: JSON.parse(serializeTemplate(r.template)) as unknown };
    }
    const r = await browserArchive.loadLatest(o.key.slice(2));
    if (!r.ok) return r;
    return { ok: true, label: o.label, file: JSON.parse(serializeProject(r.model)) as unknown };
  } catch (e) {
    return { ok: false, error: why(e) };
  }
}

/** Zdroj ze souboru na disku; null = výběr zrušen. */
export async function loadSourceFile(): Promise<SourceLoad | null> {
  try {
    const f = await openStandardsFile();
    if (!f) return null;
    return { ok: true, label: f.name, file: JSON.parse(f.text) as unknown };
  } catch (e) {
    return { ok: false, error: `Soubor není projekt ani šablona BIM-light: ${why(e)}` };
  }
}

/** Šablona projektu uložená v prohlížeči s vyšší verzí, než jakou projekt zná (jinak null). */
export async function newerTemplate(
  ref: TemplateRef | undefined,
): Promise<{ name: string; from: number } | null> {
  if (!ref) return null;
  const saved = await browserTemplates.list().catch(() => []);
  const hit = saved.find((t) => 'id' in t && t.id === ref.id);
  return hit && 'version' in hit && hit.version > ref.version ? { name: hit.name, from: ref.version } : null;
}

interface MergeResult {
  readonly project: Parameters<typeof browserTemplates.save>[0];
  readonly link: TemplateRef | null;
}

/** Uložit do šablony: sloučený model šablony uloží jako novou verzi a projekt si zapíše její stav. */
export async function saveIntoTemplate(
  s: Session,
  templateId: string,
  params: Record<string, unknown>,
): Promise<boolean> {
  const old = await loadTemplate(templateId);
  if (!old.ok) return (s.toast(old.error, 'bad'), false);
  const template = JSON.parse(serializeTemplate(old.template)) as unknown;
  const r = s.editor.query('template.merge', { ...params, template });
  if (!r.ok) return (s.toast(r.error.message, 'bad'), false);
  const m = r.data as MergeResult;
  try {
    const { name, description } = old.template;
    const saved = await browserTemplates.save(m.project, { name, description, replaceId: templateId });
    if (m.link) s.run('project.linkTemplate', { ...m.link, version: saved.version });
    s.toast(`Nastavení uloženo do šablony „${saved.name}“ (verze ${saved.version}).`, 'ok');
    return true;
  } catch (e) {
    s.toast(`Šablonu se nepodařilo uložit: ${why(e)}`, 'bad');
    return false;
  }
}
