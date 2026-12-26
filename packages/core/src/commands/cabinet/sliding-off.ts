// Volba čela sundá posuvné dveře (nález uživatele 2026-12-26): posuvné kryjí celou skříň, takže dvířka, výklop, výplň,
// čelo spotřebiče ani otevřená přihrádka by za nimi nebyly vidět. Zásuvky zůstanou jako vnitřní a dveře nechají.
import { rebuildCabinet, spacesOf } from '../../cabinet/spaces.ts';
import type { SpaceFront } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { CommandResult } from '../types.ts';
import { corpusOf, putCabinet } from './shared.ts';

export const SLIDING_OFF_DOC =
  ' Posuvné dveře (cabinet.setSliding) jiné front než drawers sundá a ostatní přihrádky dostanou zpět svá čela.';

const NOTE = 'Posuvné dveře jsou sundané, ostatní přihrádky mají zpět svá čela.';

/** Model bez posuvných dveří skříně, když je nové čelo nahradí; `off` = byly sundané. */
export function withoutSliding(
  model: Model,
  id: Id,
  front: SpaceFront | undefined,
): { model: Model; off: boolean } {
  if (front === undefined || front === 'drawers') return { model, off: false };
  const { sliding, ...c } = corpusOf(model, id);
  if (!sliding || !c.corpus) return { model, off: false };
  return { model: putCabinet(model, rebuildCabinet(c, c.corpus, spacesOf(c))), off: true };
}

/** Výsledek příkazu s upozorněním, že posuvné dveře zmizely. */
export const withOffNote = (r: CommandResult, off: boolean): CommandResult =>
  off ? { ...r, notes: [NOTE, ...(r.notes ?? [])] } : r;
