// Typ a konstrukce přímo v záložce Instance (připomínka uživatele 2026-12-02: „přepínám mezi typy a nic se
// neděje“ – Revit Type Selector nahoře ve Vlastnostech): výběr typu s konstrukcí v názvu a u konzolového
// schodiště stěna, do které jsou stupně vetknuté (stair.update › wallId; „najít“ = stěna u okraje ramene).
import { cantileverWall, STAIR_STRUCTURE_NAMES, stairGeometry, type Stair } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Pick } from './StairFields.tsx';

export function StairTypeQuick({ s, st }: { s: Session; st: Stair }) {
  const t = s.model.stairTypes[st.typeId];
  const types = Object.values(s.model.stairTypes).map((x) => [x.id, `${x.mark} ${x.name}`] as const);
  const walls = Object.values(s.model.elements)
    .filter((e) => e.category === 'wall' && e.storeyId === st.storeyId)
    .map((e, i) => [e.id, `Stěna ${i + 1}`] as const);
  const find = () => {
    const g = stairGeometry(s.model, { ...st, wallId: null });
    const w = typeof g === 'string' ? null : cantileverWall(s.model, st, g);
    if (w) s.run('stair.update', { stairId: st.id, wallId: w.wallId });
  };
  return (
    <Section title="Typ a konstrukce" testid="stair-quick">
      <Pick
        label="Typ"
        testid="stair-quick-type"
        value={st.typeId}
        items={types}
        on={(typeId) => s.run('stair.update', { stairId: st.id, typeId })}
      />
      <p class="muted" data-testid="stair-quick-structure">
        Konstrukce: {t ? STAIR_STRUCTURE_NAMES[t.structure] : '–'}
      </p>
      {t?.structure === 'cantilever' && (
        <>
          <Pick
            label="Stěna pro vetknutí stupňů"
            testid="stair-quick-wall"
            value={st.wallId ?? ''}
            items={[['', 'žádná'] as const, ...walls]}
            on={(v) => s.run('stair.update', { stairId: st.id, wallId: v || null })}
          />
          <button data-testid="stair-quick-wall-find" onClick={find}>
            Najít stěnu u okraje
          </button>
        </>
      )}
    </Section>
  );
}
