// Editor vlastních šablon předmětů v pracovním okně (PS6, schválená maketa var. A): záložka „Šablona ST Stolek“.
// Tady je jen stav okna – vybraný díl, otevřené sekce, zkoušené hodnoty měr a rozepsaný chybný vzorec. Do projektu
// se nic z toho neukládá; šablonu mění výhradně příkazy itemTemplate.* a každý je jeden krok Zpět.
import {
  evaluateDraft,
  flexMatrix,
  formulaAt,
  parsePath,
  type CustomTemplate,
  type FlexMatrix,
  type FormulaProblem,
  type Id,
  type SeatingKind,
  type TemplateEvaluation,
  type TemplateView,
} from '@bim-light/core';
import { is3DFocused } from '../view3d/state.ts';
import type { Session } from './session.ts';
import { currentTab, showPlanTab } from './tabs.ts';
import { leave3D } from './windows.ts';

export type TplSection = 'measures' | 'parts' | 'materials' | 'rules' | 'item';
export type PartSection = 'pos' | 'rep' | 'when';
export type TplViewKind = TemplateView | '3d';

/** Vzorec, který neprošel: zůstane v poli, šablona se nezmění (maketa A6). */
export interface FormulaDraft {
  readonly path: string;
  readonly text: string;
  /** Vzorec, který v šabloně platil při psaní. */
  readonly was: string;
  readonly problem: FormulaProblem;
}

export interface TemplateUi {
  part: string | null;
  /** Levý panel ukazuje zkoušku rozsahů místo šablony. */
  flex: boolean;
  open: TplSection | null;
  partOpen: ReadonlySet<PartSection>;
  /** Rozbalená míra, vztah nebo kontrola (`check:0`). */
  expanded: string | null;
  /** Zkoušené hodnoty měr – jen pro kresbu, výchozí hodnoty se nemění. */
  trial: Readonly<Record<string, number | string>>;
  draft: FormulaDraft | null;
  /** Nástroj Kóta míry: klik na číslo kóty z něj udělá míru. */
  dimTool: boolean;
  view: TplViewKind;
  /** Deska v náhledu: osazení, které ukáže, `none` = bez desky; null = výchozí osazení šablony. */
  counter: SeatingKind | 'none' | null;
  /** Právě přepisovaná kóta a otevřená nabídka (nápověda spodní lišty). */
  editing: string | null;
  menu: 'part' | 'field' | null;
}

const states = new Map<Id, TemplateUi>();

export function templateUi(id: Id): TemplateUi {
  let u = states.get(id);
  if (!u) {
    u = {
      ...{
        part: null,
        flex: false,
        open: 'measures',
        partOpen: new Set<PartSection>(['pos']),
        expanded: null,
      },
      ...{ trial: {}, draft: null, dimTool: false, view: 'front', counter: null, editing: null, menu: null },
    };
    states.set(id, u);
  }
  return u;
}

/** Změní stav okna šablony a překreslí. */
export function setTemplateUi(s: Session, id: Id, patch: Partial<TemplateUi>) {
  Object.assign(templateUi(id), patch);
  s.changed();
}

/** Vzorec zapsaný na cestě; null = cesta v šabloně není. */
export function storedFormula(t: CustomTemplate, path: string): string | null {
  const at = parsePath(t, path);
  return at && String(formulaAt(t, at) ?? '');
}

/** Rozepsaný chybný vzorec; když ho mezitím nahradil příkaz nebo pole zaniklo, zahodí se. */
export function liveDraft(t: CustomTemplate): FormulaDraft | null {
  const u = templateUi(t.id);
  if (u.draft && storedFormula(t, u.draft.path) !== u.draft.was) u.draft = null;
  return u.draft;
}

/** Vybere díl (null = panel šablony); rozepsaná chyba zůstane u svého dílu. */
export const pickPart = (s: Session, id: Id, part: string | null) =>
  setTemplateUi(s, id, { part, flex: false, menu: null });

/** Vybraný díl; smazaný (i krokem Zpět) = žádný. */
export function pickedPart(t: CustomTemplate) {
  const id = templateUi(t.id).part;
  return t.parts.find((p) => p.id === id) ?? null;
}

/** Zkoušené hodnoty měr, které v šabloně ještě jsou. */
export function trialOf(t: CustomTemplate): Readonly<Record<string, number | string>> {
  const { trial } = templateUi(t.id);
  return Object.fromEntries(Object.entries(trial).filter(([k]) => t.params.some((p) => p.key === k)));
}

let last: { t: CustomTemplate; key: string; profiles: unknown; e: TemplateEvaluation } | null = null;

/** Výpočet šablony se zkoušenými hodnotami – jednou na změnu, sdílí ho panel, kresba i 3D. */
export function templateEvaluation(s: Session, t: CustomTemplate): TemplateEvaluation {
  const trial = trialOf(t);
  const key = JSON.stringify(trial);
  const { profiles } = s.model;
  if (last?.t !== t || last.key !== key || last.profiles !== profiles)
    last = { t, key, profiles, e: evaluateDraft(t, trial, profiles) };
  return last.e;
}

let lastFlex: { t: CustomTemplate; profiles: unknown; m: FlexMatrix } | null = null;

/** Zkouška rozsahů – jen při změně šablony (stejný výsledek jako dotaz itemTemplate.flexMatrix). */
export function templateFlex(s: Session, t: CustomTemplate): FlexMatrix {
  const { profiles } = s.model;
  if (lastFlex?.t !== t || lastFlex.profiles !== profiles)
    lastFlex = { t, profiles, m: flexMatrix(t, profiles) };
  return lastFlex.m;
}

/** Zkusí hodnotu míry: upraví ji na rozsah a krok; výchozí hodnota zkoušku ukončí. */
export function tryMeasure(s: Session, t: CustomTemplate, key: string, value: number | string) {
  const p = t.params.find((x) => x.key === key);
  if (!p) return;
  const fixed = evaluateDraft({ ...t, parts: [] }, { [key]: value }, s.model.profiles).adjusted[0];
  const v = fixed ? fixed.to : value;
  if (fixed) s.toast(`${p.label} ${value} je mimo rozsah nebo krok – zkouším ${v}.`);
  const { [key]: _old, ...rest } = trialOf(t);
  setTemplateUi(s, t.id, { trial: v === p.default ? rest : { ...rest, [key]: v }, editing: null });
}

export const resetTrial = (s: Session, id: Id) => setTemplateUi(s, id, { trial: {} });

/** Otevře editor šablony v okně, ve kterém se pracuje. */
export function openTemplateEditor(s: Session, id: Id) {
  if (!s.model.itemTemplates[id]) return;
  leave3D(s, s.viewId);
  s.menu = null;
  showPlanTab(s, s.active, { kind: 'itemTemplate', id });
}

/** „Nová šablona“: prázdná s mírami šířka, hloubka a výška a hned její editor. */
export function newTemplate(s: Session) {
  const r = s.run('itemTemplate.new', {});
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return;
  Object.assign(templateUi(id), { open: 'parts' });
  openTemplateEditor(s, id);
}

/** Šablona, kterou okno ukazuje; smazaná = zase půdorys. */
export function windowTemplate(s: Session, index: number): CustomTemplate | null {
  const w = s.windows[index];
  const t = w && currentTab(s, w);
  return (t?.kind === 'itemTemplate' && s.model.itemTemplates[t.id]) || null;
}

/** Šablona v aktivním okně (mění se podle ní paleta, info box a spodní lišta); jinak null. */
export const editedTemplate = (s: Session): CustomTemplate | null =>
  is3DFocused(s) ? null : windowTemplate(s, s.active);

/** Štítek záložky „Šablona ST Konferenční stolek s policí“ – dlouhý název se zkrátí. */
export function templateTabLabel(s: Session, id: Id): string {
  const t = s.model.itemTemplates[id];
  if (!t) return 'Šablona';
  const name = t.name.length > 24 ? `${t.name.slice(0, 23).trimEnd()}…` : t.name;
  return `Šablona ${t.markPrefix} ${name}`;
}

/** Nápověda spodní lišty podle toho, co se právě dělá (texty makety). */
export function templateHint(s: Session, t: CustomTemplate): string {
  const u = templateUi(t.id);
  if (liveDraft(t)) return 'Oprav vzorec, nebo ho klávesou Esc vrať. Do té doby se šablona nezmění.';
  if (u.menu === 'part') return 'Vyber tvar nového dílu.';
  if (u.menu === 'field') return 'Vyber volbu. Zapíše vzorec, který můžeš kdykoli přepsat.';
  if (u.editing) return 'Přepiš číslo: zkusíš jinou hodnotu míry. Výchozí hodnota se nemění.';
  if (u.flex) return flexHint(s, t);
  if (u.dimTool)
    return pickedPart(t)
      ? 'Klikni na šedé číslo kóty: stane se z něj míra šablony. Esc ukončí.'
      : 'Klikni na díl, ze kterého má být nová míra. Esc ukončí.';
  if (!t.parts.length) return 'Vyber tvar v paletě vlevo. Čárkovaný kvádr ukazuje výchozí míry.';
  return 'Klikni na díl nebo na číslo kóty. Kóta s názvem je míra šablony.';
}

function flexHint(s: Session, t: CustomTemplate): string {
  const trial = trialOf(t);
  const key = JSON.stringify(trial);
  const hit = templateFlex(s, t).findings.find((f) => JSON.stringify(f.params) === key);
  if (!hit) return 'Klikni na hodnotu v tabulce: kresba ukáže ten případ.';
  const p = hit.key === null ? null : t.params.find((x) => x.key === hit.key);
  const what = p ? `${p.key} ${String(hit.params[p.key])}, ostatní míry výchozí` : 'všechny míry naráz';
  return `Kresba ukazuje případ, který neprošel: ${what}.`;
}
