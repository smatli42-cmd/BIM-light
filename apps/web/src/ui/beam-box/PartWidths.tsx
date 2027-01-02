// Šířka zvlášť pro každou část kaslíku, který není po celé délce stejný (docs/STAV-kaslik.md, Dvě ruční šířky).
import { BOX_WIDTH, partNames } from '@bim-light/core';
import { AutoNumber, tenth, type Part } from './box-fields.tsx';

export function PartWidths({ s, list, set }: Part) {
  const [b, ...more] = list;
  // U víc vybraných kaslíků části nejdou spárovat, šířky jsou vidět v řádku nad tím.
  if (!b || more.length || b.parts.length < 2 || b.box.width !== undefined) return null;
  if (b.widths.length < 2 && !b.parts.some((p) => p.manual)) return null;
  const names = partNames(s.model, b.parts);
  return (
    <div data-testid="beambox-parts">
      {b.parts.map((p, i) => (
        <AutoNumber
          key={p.beamIds.join()}
          label={`Šířka ${names[i]} (mm)`}
          testid={`beambox-width-part-${i}`}
          value={tenth(p.width)}
          manual={p.manual}
          auto="podle trámu"
          rule={BOX_WIDTH}
          on={(width) => set({ partWidths: [{ beamIds: p.beamIds, width }] })}
        />
      ))}
    </div>
  );
}
