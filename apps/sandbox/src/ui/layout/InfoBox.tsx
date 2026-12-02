// D – info box vlevo (koncepce rozhraní, část 2): nastavení aktivního nástroje, nebo vlastnosti
// vybraných prvků, po sekcích (krok UI2).
import { openingsTitle } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { InfoContent, isCreateTool } from '../infobox/InfoContent.tsx';
import { useSession } from '../use-session.ts';
import { toolLabel } from './tool-defs.ts';

function heading(s: Session): { title: string; sub: string } {
  const { walls, openings, dims, rooms, sections, levelDims, roofs, beams, slabs, slabOpenings, stairs } =
    s.selection;
  const { railings } = s.selection;
  const n =
    walls.length +
    slabs.length +
    slabOpenings.length +
    openings.length +
    dims.length +
    rooms.length +
    sections.length +
    levelDims.length +
    roofs.length +
    beams.length +
    stairs.length +
    railings.length;
  if ((!n && s.tool.id !== 'select') || isCreateTool(s.tool.id))
    return { title: toolLabel(s), sub: 'Výchozí nastavení nových prvků' };
  if (!n) return { title: toolLabel(s), sub: 'nic nevybráno' };
  if (n === walls.length) return { title: n > 1 ? 'Stěny' : 'Stěna', sub: `Označené: ${n}` };
  if (n === openings.length) {
    // Okno / Dveře / Nika / Otvor podle výplně (jádro opening/name.ts).
    const ops = openings.map((id) => s.model.openings[id]).filter((o) => !!o);
    return { title: openingsTitle(s.model, ops), sub: `vybráno: ${n}` };
  }
  if (n === slabs.length) return { title: n > 1 ? 'Desky' : 'Deska', sub: `vybráno: ${n}` };
  if (n === slabOpenings.length)
    return { title: n > 1 ? 'Otvory v desce' : 'Otvor v desce', sub: `vybráno: ${n}` };
  if (n === rooms.length) return { title: n > 1 ? 'Místnosti' : 'Místnost', sub: `vybráno: ${n}` };
  if (n === roofs.length) return { title: n > 1 ? 'Střechy' : 'Střecha', sub: `vybráno: ${n}` };
  if (n === stairs.length) return { title: 'Schodiště', sub: `vybráno: ${n}` };
  if (n === railings.length) return { title: 'Zábradlí', sub: `vybráno: ${n}` };
  if (n === beams.length) return { title: n > 1 ? 'Trámy' : 'Trám', sub: `vybráno: ${n}` };
  if (n === sections.length) return { title: n > 1 ? 'Řezy' : 'Řez', sub: `vybráno: ${n}` };
  const tags = levelDims.filter((id) => s.model.compositionTags[id]).length;
  if (n === tags) return { title: n > 1 ? 'Popisy skladby' : 'Popis skladby', sub: `vybráno: ${n}` };
  if (n === levelDims.length) return { title: n > 1 ? 'Výškové kóty' : 'Výšková kóta', sub: `vybráno: ${n}` };
  if (n === dims.length) return { title: n > 1 ? 'Kóty' : 'Kóta', sub: `vybráno: ${n}` };
  return { title: 'Výběr', sub: `vybráno: ${n}` };
}

export function InfoBox({ s }: { s: Session }) {
  useSession(s);
  const h = heading(s);
  return (
    <aside class="infobox panel" data-testid="infobox">
      <div class="infobox-head">
        <strong data-testid="infobox-title">{h.title}</strong>
        <span class="muted">{h.sub}</span>
      </div>
      <InfoContent s={s} />
    </aside>
  );
}
