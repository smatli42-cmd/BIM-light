// Vrstvy typu vybrané stěny (hlavní pás): materiál každé vrstvy jde změnit (příkaz wallType.setLayerMaterial; „…“ otevře
// Editor typů › Materiály);
// šrafa v řezu se změní hned (střední podrobnost, styl Projekt). Změna platí pro celý typ.
import { materialFill, materialLines, type Wall } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { HatchSwatch } from './HatchSwatch.tsx';
import { MaterialPicker } from './materials/MaterialPicker.tsx';

const FUNCTION_LABEL: Record<string, string> = { core: 'jádro', insulation: 'izolace', finish: 'povrch' };

export function LayerMaterials({ s, wall }: { s: Session; wall: Wall }) {
  const type = s.model.wallTypes[wall.typeId];
  const band = type?.bands.at(-1);
  if (!type || !band) return null;
  return (
    <div class="layers" data-testid="layer-materials">
      <p class="muted">Vrstvy typu {type.name} (změna platí pro všechny stěny typu)</p>
      {band.layers.map((l, i) => {
        const m = s.model.materials[l.materialId];
        return (
          <label key={i} class="layer-row">
            {m && (
              <HatchSwatch
                hatch={s.model.display.hatches[m.hatchId]}
                lines={materialLines(m)}
                fill={materialFill(m)}
                size={22}
              />
            )}
            <span>
              {l.thickness} mm · {FUNCTION_LABEL[l.function] ?? l.function}
            </span>
            <MaterialPicker
              s={s}
              testid={`layer-material-${i}`}
              label={`materiál vrstvy ${i + 1} typu ${type.name}`}
              value={l.materialId}
              onPick={(materialId) =>
                s.run('wallType.setLayerMaterial', {
                  typeId: type.id,
                  bandIndex: type.bands.length - 1,
                  layerIndex: i,
                  materialId,
                })
              }
            />
          </label>
        );
      })}
    </div>
  );
}
