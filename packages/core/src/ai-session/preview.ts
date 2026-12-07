// Náhled dávky AI pro okno v aplikaci (etapa K6, navrh-schodiste-ai část B2 bod 2): co AI na kopii modelu
// udělala – seznam příkazů, rozdíl, dotčená schodiště s popisem n × h × b, otevřené nálezy kontroly a kresba
// půdorysu (stejný dotaz drawing.render jako most K0). Jen čte; okno ho jen vykreslí.
import type { CommandRegistry } from '../commands/registry.ts';
import type { Model } from '../model/types.ts';
import { findingRows, type ModelDiff } from './diff.ts';
import type { AiSession } from './session.ts';

export interface PreviewWrite {
  readonly name: string;
  /** Název příkazu z registru (česky). */
  readonly label: string;
}

export interface PreviewStair {
  readonly id: string;
  /** n × h × b, nebo důvod, proč schodiště nejde spočítat. */
  readonly label: string;
  readonly perFlight: readonly number[];
  readonly findings: readonly string[];
  /** Kresba půdorysu (SVG) a popis slovy; chybí, když kresba nejde. */
  readonly svg?: string;
  readonly caption?: string;
}

export interface BatchPreview {
  readonly writes: readonly PreviewWrite[];
  readonly diff: ModelDiff;
  /** Kolik prvků přibylo / ubylo / změnilo se (všechny části modelu). */
  readonly counts: { readonly added: number; readonly removed: number; readonly changed: number };
  readonly stairs: readonly PreviewStair[];
  /** Nálezy kontroly: přibyly, zmizely, zbývá celkem v projektu. */
  readonly findings: { readonly added: number; readonly removed: number; readonly open: number };
  readonly empty: boolean;
}

type Rendered = { svg?: unknown; caption?: unknown };

export function batchPreview(session: AiSession, base: Model, registry: CommandRegistry): BatchPreview {
  const ch = session.changes(base);
  const writes = session.writes.map((w) => ({ name: w.name, label: registry.get(w.name)?.label ?? w.name }));
  const parts = Object.values(ch.diff);
  const sum = (k: 'added' | 'removed' | 'changed') => parts.reduce((n, d) => n + (d?.[k].length ?? 0), 0);
  const rows = findingRows(session.model);
  const stairs = (ch.stairs ?? []).map((st): PreviewStair => {
    const findings = rows.filter((f) => f.stairId === st.id && f.key !== 'error').map((f) => f.text);
    if ('error' in st) return { id: st.id, label: st.error, perFlight: [], findings };
    const r = session.call('drawing.render', { stairId: st.id });
    const d = (r.ok ? r.data : {}) as Rendered;
    const drawing =
      typeof d.svg === 'string'
        ? { svg: d.svg, caption: typeof d.caption === 'string' ? d.caption : '' }
        : {};
    return { id: st.id, label: st.label, perFlight: st.perFlight, findings, ...drawing };
  });
  const counts = { added: sum('added'), removed: sum('removed'), changed: sum('changed') };
  const findings = {
    added: ch.findings.added.length,
    removed: ch.findings.removed.length,
    open: ch.findings.open,
  };
  return { writes, diff: ch.diff, counts, stairs, findings, empty: writes.length === 0 };
}
