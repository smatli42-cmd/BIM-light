// Rozepsaný chybný vzorec: kterému dílu patří a jak se to řekne v souhrnech („chyba ve vzorci šířky“, maketa A6).
import type { CustomTemplate } from '@bim-light/core';
import { templateUi } from '../../session/template-editor.ts';

const FIELD: Readonly<Record<string, string>> = {
  x: 'polohy zleva',
  dx: 'šířky',
  y: 'polohy odzadu',
  dy: 'hloubky',
  z: 'výšky od podlahy',
  dz: 'výšky',
  when: 'podmínky',
  'shape.r': 'zaoblení',
  'shape.radius': 'zaoblení',
  'shape.depth': 'hloubky prošití',
  'shape.pitch': 'rozteče',
  'shape.pitch[0]': 'rozteče',
  'shape.pitch[1]': 'rozteče',
  'shape.base.t': 'podkladu',
  'shape.cover.t': 'potahu',
  'shape.buttons.d': 'knoflíků',
  'shape.piping.d': 'lemu',
};

/** Díl s rozepsaným chybným vzorcem; null = chyba je jinde nebo žádná. */
export function draftPart(t: CustomTemplate): string | null {
  return /^parts\.([^.]+)\./.exec(templateUi(t.id).draft?.path ?? '')?.[1] ?? null;
}

/** „chyba ve vzorci šířky“ u dílu; null = díl je v pořádku. */
export function draftOfPart(t: CustomTemplate, partId: string): string | null {
  if (draftPart(t) !== partId) return null;
  const field = (templateUi(t.id).draft?.path ?? '').slice(`parts.${partId}.`.length);
  return `chyba ve vzorci ${FIELD[field] ?? 'opakování'}`;
}
