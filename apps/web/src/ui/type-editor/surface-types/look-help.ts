// Věty stavového řádku k polím povrchu (docs/maketa-editor-typu-ostatni.md 2.8 a 2.9).
import type { FieldHint } from '../../field-picture/active-field.ts';

export const LOOK_HELP: Readonly<Record<string, FieldHint>> = {
  tw: ['Šířka dílce', 'bez spáry.'],
  th: ['Výška dílce', 'bez spáry.'],
  gap: ['Spára', 'šířka spáry; u kazet šířka profilu.'],
  jcol: ['Barva spáry', 'v pohledu a ve 3D.'],
  bond: ['Vazba', 'o kolik je každá další řada posunutá.'],
  rot: ['Natočení', 'celý spárořez se otočí.'],
  col: ['Barva a šrafa', 'jak povrch vypadá v pohledu a ve 3D.'],
  ncs: ['Odstín', 'značka barvy do výpisu.'],
};
