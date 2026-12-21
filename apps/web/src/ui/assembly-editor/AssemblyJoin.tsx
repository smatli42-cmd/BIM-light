// Editor nábytku: Přidat skříň do sestavy ▾ a Sloučit s jinou sestavou ▾ (pokyn uživatele 2026-12-21,
// navrh-skupina-sestava 3.6 – spojování sestav a přidávání kusů je jen v editoru, ne přes Seskupit v projektu).
// Nabídku dává jádro (joinCandidates: stejné podlaží a skupina, od nejbližší); příkazy assembly.addMember
// a assembly.create jsou tytéž, které volá AI.
import { joinCandidates, type FurnitureAssembly } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { MenuButton } from '../assembly/MenuButton.tsx';

export function AssemblyJoin({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const j = joinCandidates(s.model, a);
  const add = (id: string) => s.run('assembly.addMember', { assemblyId: a.id, memberIds: [id] });
  const merge = (id: string) => s.run('assembly.create', { memberIds: [a.id, id] });
  return (
    <div class="ib-buttons" data-testid="asm-join">
      <MenuButton
        label="Přidat skříň do sestavy"
        testid="asm-join-cabinet"
        title="Volné skříně na podlaží (od nejbližší); přidaná skříň dostane podřízené označení"
        items={j.cabinets.map(
          (c) => [c.id, [c.mark, c.name].filter(Boolean).join(' ') || 'Skříň', () => add(c.id)] as const,
        )}
      />
      <MenuButton
        label="Sloučit s jinou sestavou"
        testid="asm-join-assembly"
        title={`Vybraná nábytková sestava se vlije do ${a.mark} i se společnými díly a deskami`}
        items={j.assemblies.map((o) => [o.id, `${o.mark} ${o.name}`, () => merge(o.id)] as const)}
      />
    </div>
  );
}
