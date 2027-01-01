// Vršek vybraných stěn ke střeše (střechy S3; Revit „Připojit vršek / Odpojit vršek“ ke střeše, Archicad
// „oříznout ke střeše“): připojená stěna má vršek po spodním líci střechy (štít, nadezdívka).
// Zápis jedním příkazem wall.attachRoof / wall.detachRoof.
import { roofAboveWall, wallHeight, type Wall } from '@bim-light/core';
import { oneStep } from '../session/history.ts';
import type { Session } from '../session/session.ts';
import { NumberInput } from './NumberInput.tsx';
import { PlateDetailFields } from './PlateDetailFields.tsx';

function roofName(s: Session, roofId: string): string {
  const r = s.model.elements[roofId];
  const t = r?.category === 'roof' ? s.model.roofTypes[r.typeId] : undefined;
  return t ? `${t.mark} ${t.name}` : 'střecha';
}

export function WallRoofFields({ s, walls }: { s: Session; walls: Wall[] }) {
  const first = walls[0];
  if (!first) return null;
  const wallIds = walls.map((w) => w.id);
  const attach = first.roofAttach;
  if (!attach) {
    const above = walls.some((w) => roofAboveWall(s.model, w));
    return (
      <div class="height-fields" data-testid="wall-roof">
        <button
          data-testid="wall-roof-attach"
          disabled={!above}
          title={above ? '' : 'Nad stěnou není žádná střecha'}
          onClick={() =>
            s.run('wall.attachRoof', {
              wallIds: walls.filter((w) => roofAboveWall(s.model, w)).map((w) => w.id),
            })
          }
        >
          Připojit vršek ke střeše
        </button>
      </div>
    );
  }
  const h = wallHeight(s.model, first);
  return (
    <div class="height-fields" data-testid="wall-roof">
      <p class="muted" data-testid="wall-roof-result">
        Vršek ke střeše {roofName(s, attach.roofId)}: {Math.round(h.roofTop?.min ?? h.top)} až{' '}
        {Math.round(h.top)} mm nad ±0
      </p>
      <label>
        Odsazení od spodního líce střechy (mm)
        <NumberInput
          testid="wall-roof-offset"
          value={attach.offset}
          onSet={(v) =>
            // Jen připojené stěny a každá ke své střeše; nepřipojené se nemění.
            oneStep(s, 'Odsazení od střechy', () => {
              for (const w of walls)
                if (w.roofAttach)
                  s.run('wall.attachRoof', { wallIds: [w.id], roofId: w.roofAttach.roofId, offset: v });
            })
          }
        />
      </label>
      <PlateDetailFields s={s} walls={walls} />
      <button data-testid="wall-roof-detach" onClick={() => s.run('wall.detachRoof', { wallIds })}>
        Odpojit od střechy
      </button>
    </div>
  );
}
