// Kóty k otvoru, který zanikl jinak než vlastním smazáním (vikýř zruší otvor v nadezdívce, přepočet ho už nepotřebuje):
// uklidí se stejně jako při smazání otvoru, jinak by odkazovaly na neexistující (základ 6, celistvost).
import type { Model } from '../model/types.ts';
import { deleteOpenings } from './delete.ts';

export function followLostOpenings(before: Model, m: Model): Model {
  if (before.openings === m.openings) return m;
  const gone = Object.keys(before.openings).filter((id) => !m.openings[id]);
  return gone.length ? deleteOpenings(m, gone) : m;
}
