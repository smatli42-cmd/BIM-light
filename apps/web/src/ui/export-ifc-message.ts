// Hláška po exportu IFC (revize 48-1): kolik prvků se zapsalo a které se vynechaly a proč. Výsledek exportu
// jsou data z balíku IFC, tady se z nich jen skládá český text.
import { infoValue, kindName, type ElementKind, type Model } from '@bim-light/core';
import type { IfcExportResult, IfcKind } from '@bim-light/ifc';
import { countLabel } from './skipped-notice.ts';

/** Kolik vynechaných prvků hláška vyjmenuje; zbytek shrne počtem. */
export const LISTED_SKIPPED = 3;

/** Obsah pozemku není v registru druhů prvků, název má tady. */
const SITE_NAMES: Partial<Record<IfcKind, string>> = {
  terrain: 'Terén',
  parcel: 'Parcela',
  siteImage: 'Letecký snímek',
};
const nameOf = (kind: IfcKind): string => SITE_NAMES[kind] ?? kindName(kind as ElementKind)[0];

const skippedLabel = (n: number): string =>
  `${n} ${n === 1 ? 'vynechán' : n >= 2 && n <= 4 ? 'vynechány' : 'vynecháno'}`;

/**
 * Upozornění před exportem (návrhy 12-30, A14): soubor IFC se posílá dál a ponese adresu stavby a stavebníka.
 * Nic z toho vyplněné = null, export se neptá.
 */
export function ifcPersonalNotice(m: Model): string | null {
  const address = infoValue(m, 'address')
    .split('\n')
    .map((l) => l.trim());
  const rows = [
    ['Adresa stavby', address.filter(Boolean).join(', ')],
    ['Stavebník', infoValue(m, 'clientName').trim()],
  ].flatMap(([label, value]) => (value ? [`${label}: ${value}`] : []));
  if (!rows.length) return null;
  return `V souboru IFC budou údaje z Informací o projektu:\n\n${rows.join('\n')}\n\nExportovat?`;
}

/** „Exportováno 126 prvků: dum.ifc“ nebo „Exportováno 126 prvků, 2 vynechány: Stěna – …; Deska – … (dum.ifc)“. */
export function ifcExportMessage(
  r: Pick<IfcExportResult, 'written' | 'skipped'> & Partial<Pick<IfcExportResult, 'omitted'>>,
  file: string,
): string {
  // Doplňky a štafáž do IFC nepatří (funkce typu) – hláška je jen spočítá, není to chyba.
  const images = r.omitted?.filter((x) => x.kind === 'siteImage').length ?? 0;
  const props = (r.omitted?.length ?? 0) - images;
  const left = [
    ...(props ? [`doplňků a štafáže: ${props}`] : []),
    ...(images ? [`leteckých snímků: ${images}`] : []),
  ];
  const done = `Exportováno ${countLabel(r.written)}${left.length ? ` (bez ${left.join(', ')})` : ''}`;
  if (!r.skipped.length) return `${done}: ${file}`;
  const listed = r.skipped.slice(0, LISTED_SKIPPED).map((s) => `${nameOf(s.kind)} – ${s.reason}`);
  const more = r.skipped.length - listed.length;
  const tail = more > 0 ? `; a další ${more}` : '';
  return `${done}, ${skippedLabel(r.skipped.length)}: ${listed.join('; ')}${tail} (${file})`;
}
