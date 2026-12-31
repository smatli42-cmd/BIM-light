// Stav dialogu Převzít nastavení / Uložit do šablony: nabídka zdrojů, načtený zdroj, výběr a režimy; náhled od
// jádra se stejnými parametry, jaké pak dostane příkaz (project.applyStandards) nebo uložení do šablony.
import { templateUpdate, type CollisionMode, type StandardsPreview } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { partsParam, type Picked } from './selection.ts';
import {
  loadSource,
  loadSourceFile,
  sourceOptions,
  templateKey,
  type LoadedSource,
  type SourceOption,
} from './sources.ts';

export type Direction = 'from' | 'to';
export type Modes = Readonly<Record<string, CollisionMode>>;
export interface Choice {
  readonly picked: Picked;
  readonly mode: CollisionMode | '';
  readonly modes: Modes;
  /** Režimy předvolené se změnami šablony (typ změněný jen v šabloně se přepíše); ruční volba má přednost. */
  readonly auto: Modes;
}
export const NOTHING: Choice = { picked: {}, mode: '', modes: {}, auto: {} };

/** Výběr „jen změny šablony“ i s režimem, který je opravdu převezme (stejně jako project.templateStatus). */
export function newsOf(preview: StandardsPreview): Pick<Choice, 'picked' | 'auto'> {
  const { parts, modes } = templateUpdate(preview);
  return { picked: parts, auto: modes };
}

/**
 * Předvolené režimy po ruční změně výběru: „přepsat“ platí, jen dokud jsou v části vybrané samé změny šablony.
 * Přibere-li uživatel i to, co změnil projekt, platí zase výchozí režim části a nic svého si nepřepíše omylem.
 */
export function autoOf(preview: StandardsPreview, picked: Picked): Modes {
  const news = newsOf(preview);
  const safe = ([part]: [string, unknown]) =>
    (picked[part] ?? []).every((id) => news.picked[part]?.includes(id));
  return Object.fromEntries(Object.entries(news.auto).filter(safe));
}

/** Výběr po otevření zdroje: šablona projektu předvolí své změny, jiný zdroj nic. */
export function startChoice(s: Session, direction: Direction, file: unknown): Choice {
  const first = previewOf(s, direction, file, NOTHING);
  const auto = direction === 'from' && first.ok && linkOf(s, file).linked;
  return auto ? { ...NOTHING, ...newsOf(first.data) } : NOTHING;
}

export const paramsOf = (c: Choice) => ({
  parts: partsParam(c.picked),
  ...(c.mode ? { mode: c.mode } : {}),
  modes: { ...(c.mode ? {} : c.auto), ...c.modes },
});

export type PreviewResult = { ok: true; data: StandardsPreview } | { ok: false; error: string };

/** Přesný náhled od jádra (stejné parametry jako příkaz); chyba = důvod, proč to nejde. */
export function previewOf(s: Session, direction: Direction, file: unknown, c: Choice): PreviewResult {
  const r =
    direction === 'from'
      ? s.editor.query('project.standardsPreview', { source: file, ...paramsOf(c) })
      : s.editor.query('template.merge', { template: file, ...paramsOf(c), previewOnly: true });
  return r.ok ? { ok: true, data: r.data as StandardsPreview } : { ok: false, error: r.error.message };
}

interface TemplateFile {
  readonly format?: string;
  readonly id?: string;
  readonly version?: number;
}

/** Zdroj je šablona, ze které projekt vychází? A má od té doby vyšší verzi? */
export function linkOf(s: Session, file: unknown) {
  const ref = s.model.project.templateRef;
  const f = (file ?? {}) as TemplateFile;
  const linked = !!ref && f.format === 'bim-light-template' && f.id === ref.id;
  return { linked, newerFrom: linked && (f.version ?? 0) > ref.version ? ref.version : null };
}

/** Stav dialogu: nabídka zdrojů, načtený zdroj a výběr; projekt ze šablony ji předvybere i s jejími změnami. */
export function useStandards(s: Session, direction: Direction) {
  const [options, setOptions] = useState<SourceOption[] | null>(null);
  const [key, setKey] = useState('');
  const [source, setSource] = useState<LoadedSource | null>(null);
  const [error, setError] = useState('');
  const [choice, setChoice] = useState<Choice>(NOTHING);
  function adopt(k: string, loaded: LoadedSource) {
    setKey(k);
    setSource(loaded);
    setError('');
    setChoice(startChoice(s, direction, loaded.file));
  }
  function pick(k: string, all = options) {
    const option = all?.find((o) => o.key === k);
    setKey(k);
    setSource(null);
    if (!option) return;
    void loadSource(option).then((r) => (r.ok ? adopt(k, r) : setError(r.error)));
  }
  const fromFile = () =>
    void loadSourceFile().then((r) => r && (r.ok ? adopt(`f:${r.label}`, r) : setError(r.error)));
  useEffect(
    () =>
      void sourceOptions(s, direction === 'to').then((all) => {
        setOptions(all);
        const own = templateKey(s.model.project.templateRef?.id ?? '');
        const start = all.find((o) => o.key === own) ?? (direction === 'to' ? all[0] : undefined);
        if (start) pick(start.key, all);
      }),
    [],
  );
  return { options, key, source, error, choice, setChoice, pick, fromFile };
}
