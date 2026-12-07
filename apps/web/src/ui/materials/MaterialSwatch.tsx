// Náhled materiálu: šrafa (z projektu, u materiálu knihovny z knihovny šraf) v 2D barvách materiálu.
import { libraryHatch, materialFill, materialLines, type Material, type Model } from '@bim-light/core';
import { HatchSwatch } from '../HatchSwatch.tsx';

type Look = Pick<Material, 'hatchId' | 'color' | 'lineColor' | 'fillColor'>;

export function MaterialSwatch(p: { model: Model; m: Look; size?: number }) {
  const m = p.m as Material;
  return (
    <HatchSwatch
      hatch={p.model.display.hatches[m.hatchId] ?? libraryHatch(m.hatchId)}
      lines={materialLines(m)}
      fill={materialFill(m)}
      size={p.size ?? 22}
    />
  );
}
