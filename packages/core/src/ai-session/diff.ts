// Stručný rozdíl dvou modelů pro odpověď AI (navrh-schodiste-2 část 3, zásady odpovědí): co přibylo, zmizelo
// a změnilo se, po částech modelu. Model je neměnný – nezměněný záznam je tentýž objekt, takže stačí porovnat
// odkazy; u různých objektů rozhodne obsah (navázané přepočty můžou záznam vytvořit znovu beze změny).
import { RECORD_PARTS, type RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { cabinetClashes } from '../cabinet/clash.ts';
import { panelClashes } from '../item/panel-clash.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import { drawnModel } from '../section/drawn-model.ts';
import { seatingClashes } from '../item/seating/index.ts';
import { stairFindings } from '../stair/checks.ts';
import { allStairs, stairGeometry } from '../stair/geometry.ts';

export interface PartDiff {
  readonly added: string[];
  readonly removed: string[];
  readonly changed: string[];
}

export type ModelDiff = Partial<Record<RecordPart, PartDiff>>;

function partDiff(
  a: Readonly<Record<string, unknown>>,
  b: Readonly<Record<string, unknown>>,
): PartDiff | null {
  if (a === b) return null;
  const added = Object.keys(b).filter((id) => !(id in a));
  const removed = Object.keys(a).filter((id) => !(id in b));
  const changed = Object.keys(b).filter(
    (id) => id in a && a[id] !== b[id] && JSON.stringify(a[id]) !== JSON.stringify(b[id]),
  );
  return added.length || removed.length || changed.length ? { added, removed, changed } : null;
}

/** Rozdíl po částech; jen části, kde se něco stalo. */
export function modelDiff(before: Model, after: Model): ModelDiff {
  const out: ModelDiff = {};
  if (before === after) return out;
  for (const part of RECORD_PARTS) {
    const d = partDiff(before[part] ?? {}, after[part] ?? {});
    if (d) out[part] = d;
  }
  return out;
}

export interface FindingRow {
  /** Schodiště, kterého se nález týká (nebo skříň `cabinetId` – kolize nábytku). */
  readonly stairId?: string;
  readonly cabinetId?: string;
  /** Předmět osazený v desce, který naráží do skříňky. */
  readonly itemId?: string;
  readonly key: string;
  readonly text: string;
}

const rowKey = (f: FindingRow) => `${f.stairId ?? f.itemId ?? f.cabinetId}|${f.key}|${f.text}`;

/** Nálezy kontroly všech schodišť a kolize nábytku (bez oprav – ty vrací stair.check a cabinet.check). */
export const findingRows = (m: Model): readonly FindingRow[] => knownRows(drawnModel(m));

/**
 * Nálezy posledních modelů: kóta, popiska ani pohled je nemění (hlídá findings-memo.test.ts), takže dávka kót kolize
 * celého domu po každém kroku znovu nepočítá.
 */
const knownRows = modelMemo(() => '', buildRows, 4);

function buildRows(m: Model): readonly FindingRow[] {
  countWork('findings');
  const stairs = allStairs(m).flatMap((s): FindingRow[] => {
    const g = stairGeometry(m, s);
    if (typeof g === 'string') return [{ stairId: s.id, key: 'error', text: g }];
    return stairFindings(m, s, g).map((f) => ({ stairId: s.id, key: f.key, text: f.text }));
  });
  const cabinets = cabinetClashes(m).map((x) => ({ cabinetId: x.cabinetId, key: x.kind, text: x.message }));
  const seats = seatingClashes(m).map((x) => ({ itemId: x.itemId, key: 'seatingClash', text: x.message }));
  const panels = panelClashes(m).map((x) => ({ itemId: x.itemId, key: x.kind, text: x.message }));
  return [...stairs, ...cabinets, ...seats, ...panels];
}

/** Co v nálezech přibylo a co zmizelo (oprava často rozbije něco jiného – AI to musí vidět). */
export function findingsDelta(before: Model, after: Model) {
  const a = findingRows(before);
  const b = findingRows(after);
  const had = new Set(a.map(rowKey));
  const has = new Set(b.map(rowKey));
  return {
    added: b.filter((f) => !had.has(rowKey(f))),
    removed: a.filter((f) => !has.has(rowKey(f))),
    open: b.length,
  };
}
