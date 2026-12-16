// Přepsaný text kóty 2D má pravidla (standard ručního kreslení 2.21, pokyn uživatele 2026-12-16; Revit
// nedovolí naměřenou hodnotu nahradit jiným číslem, AutoCAD „<>“ = skutečná hodnota): text smí obsahovat `<>`
// (předpona / přípona kolem skutečné hodnoty), nebo být bez číslic (EQ, dle skutečnosti). Jiné číslo místo
// rozměru se odmítne. Přepsaný text se na obrazovce značí (role primitiva), v tisku ne.

/** Role textu kóty s přepsaným textem – obrazovka ho podtrhne (render/primitives.ts). */
export const DIM_TEXT_OVERRIDDEN = 'číslo kóty – přepsaný text';

/** Chyba přepsaného textu kóty, nebo null = text smí být. */
export function dimTextError(text: string | null | undefined): string | null {
  if (!text) return null;
  if (text.includes('<>') || !/\d/.test(text)) return null;
  return (
    `Text kóty „${text}“ by nahradil naměřený rozměr jiným číslem – to nejde. Napiš <> pro skutečnou ` +
    'hodnotu (např. „cca <>“, „<> světlá“) nebo text bez číslic („EQ“); rozměr změň číslem kóty (dvojklik).'
  );
}
