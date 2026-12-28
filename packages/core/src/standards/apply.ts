// Převzít nastavení do projektu a Uložit do šablony (návrh šablon a pohledů 5.1–5.3): dvě obálky nad jedním
// sloučením (transfer.ts). Projekt si po převzetí ze šablony zapíše její id, verzi a otisky převzatých položek
// (`templateRef`), aby příště poznal, co se v šabloně změnilo.
import { comparable, withOwnLabelTypes, type Def } from '../clipboard/def-rules.ts';
import { recordsOf } from '../clipboard/definitions.ts';
import { sameContent } from '../clipboard/remap.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model, TemplateRef } from '../model/types.ts';
import { withoutClientInfo } from '../project-info/standard.ts';
import { TEMPLATE_PROJECT_NAME, type Template } from '../template/types.ts';
import { withDrawings } from './drawn.ts';
import { fingerprint, fingerprintKey } from './fingerprint.ts';
import { globalItem } from './globals.ts';
import { GLOBALS_PART } from './parts.ts';
import { transferStandards, type Transfer } from './transfer.ts';
import type { StandardsAction, StandardsOptions, StandardsReport, StandardsSource } from './types.ts';

export interface StandardsResult {
  readonly model: Model;
  readonly report: StandardsReport;
}

const ACTIONS: readonly StandardsAction[] = ['add', 'overwrite', 'rename', 'same', 'skip'];

function reportOf(source: StandardsSource, t: Transfer): StandardsReport {
  const { model: _m, ...meta } = source;
  const counts = Object.fromEntries(
    ACTIONS.map((a) => [a, t.items.filter((i) => i.action === a).length]),
  ) as Record<StandardsAction, number>;
  const over = t.items.filter((i) => i.action === 'overwrite');
  return {
    source: meta,
    items: t.items,
    skipped: t.skipped,
    counts,
    elementsChanged: over.reduce((n, i) => n + (i.elements ?? 0), 0),
    viewsChanged: over.reduce((n, i) => n + (i.views ?? 0), 0),
    sheetsChanged: over.reduce((n, i) => n + (i.sheets ?? 0), 0),
  };
}

/**
 * Odkaz projektu na šablonu po převzetí nebo uložení do ní. Přepne se jen když projekt žádnou šablonu nemá,
 * nebo jde o tutéž: jeden styl převzatý odjinud nesmí zrušit sledování změn vlastní šablony.
 */
export function linkedRef(
  ref: TemplateRef | undefined,
  t: { readonly id: string; readonly name: string; readonly version: number },
  prints: Readonly<Record<string, string>>,
): TemplateRef | undefined {
  if (ref && ref.id !== t.id) return ref;
  return { id: t.id, name: t.name, version: t.version, items: { ...ref?.items, ...prints } };
}

/** Je mezi projektem a šablonou vazba (projekt z ní vznikl nebo z ní naposledy převzal)? */
export const isLinked = (project: Model, templateId: string): boolean =>
  project.project.templateRef?.id === templateId;

/** Převezme do projektu nastavení ze zdroje; `check: false` jen pro přehled všech položek v náhledu. */
export function applyStandards(
  project: Model,
  source: StandardsSource,
  o: StandardsOptions,
  newId: IdGenerator,
  check = true,
): StandardsResult {
  const ref = project.project.templateRef;
  const linked = source.kind === 'template' && isLinked(project, source.id);
  const t = transferStandards(
    project,
    source.model,
    { ...o, linked, base: linked ? ref?.items : undefined, check },
    newId,
  );
  let model = t.model;
  if (source.kind === 'template') {
    const next = linkedRef(ref, { id: source.id, name: source.name, version: source.version ?? 1 }, t.prints);
    if (next && !sameContent(next, ref))
      model = { ...model, project: { ...model.project, templateRef: next } };
  }
  return { model, report: reportOf(source, t) };
}

export interface TemplateMerge {
  /** Model šablony s převzatými položkami projektu (uloží se jako nová verze). */
  readonly project: Model;
  readonly report: StandardsReport;
  /** Odkaz, který si má projekt po uložení šablony zapsat (příkaz project.linkTemplate); null = beze změny. */
  readonly link: TemplateRef | null;
}

/** Uložit do šablony: tytéž části a režimy obráceným směrem (zdroj = projekt, cíl = model šablony). */
export function mergeIntoTemplate(
  template: Template,
  project: Model,
  o: StandardsOptions,
  newId: IdGenerator,
  check = true,
): TemplateMerge {
  const linked = isLinked(project, template.id);
  const t = transferStandards(template.project, project, { ...o, linked, check }, newId);
  const source: StandardsSource = {
    kind: 'project',
    id: project.project.id,
    name: project.project.name,
    model: project,
  };
  // Otisk položky projektu pod id položky šablony: co se právě uložilo, má projekt i šablona stejné.
  const prints: Record<string, string> = {};
  const own = withDrawings(withOwnLabelTypes(project));
  for (const u of t.uses) {
    const rec = recordsOf(own, u.part)[u.sourceId];
    const taken = u.action !== 'skip' && !(u.action === 'reuse' && u.theirs !== u.ours);
    if (rec && taken)
      prints[fingerprintKey(u.part, u.targetId)] = fingerprint(comparable(u.part, rec as Def));
  }
  for (const i of t.items)
    if (i.part === GLOBALS_PART)
      prints[fingerprintKey(GLOBALS_PART, i.id)] = fingerprint(globalItem(i.id)?.get(project));
  const ref = project.project.templateRef;
  const next = linkedRef(ref, { ...template, version: template.version + 1 }, prints);
  const link = next && next !== ref ? next : null;
  // Dřív uložená šablona mohla nést údaje klienta a název zakázky; její další verze už ne.
  const clean = withoutClientInfo(t.model);
  const model = { ...clean, project: { ...clean.project, name: TEMPLATE_PROJECT_NAME } };
  return { project: model, report: reportOf(source, t), link };
}
