// Souhrn volby ikon ke zkopírování do chatu (galerie ikon, oprava 2026-12-01: souhrn ukazoval jen první kolo).
// Nahoře výběr z Návrhu k odsouhlasení u každé navržené ikony (dnes / N1–N3 / vlastní, bez kliku N1) i s tvary
// SVG, pak ostatní ikony, poznámky k návrhu a nakonec oddělené „Starší poznámky (zapracováno)“.
import { ICON_DRAFTS } from '../ui/icons/drafts.ts';
import { ICONS, type IconName } from '../ui/icons/paths.ts';
import { ICON_PROPOSALS } from '../ui/icons/variants.ts';
import { OTHER_BIM_ICONS, type IconChoice } from './icon-choice.ts';

const title = (icon: string): string =>
  ICON_DRAFTS.find((p) => p.icon === icon)?.title ??
  ICON_PROPOSALS.find((p) => p.icon === icon)?.title ??
  OTHER_BIM_ICONS.find(([n]) => n === icon)?.[1] ??
  icon;

/** Tvary sady jako SVG 24 × 24 (čáry currentColor, bez výplní) – přesný tvar vybrané ikony. */
export function shapesToSvg(shapes: readonly string[]): string {
  const el = shapes.map((d) => {
    const n = d.slice(2).split(',');
    if (d.startsWith('c:')) return `<circle cx="${n[0]}" cy="${n[1]}" r="${n[2]}"/>`;
    if (d.startsWith('r:'))
      return `<rect x="${n[0]}" y="${n[1]}" width="${n[2]}" height="${n[3]}" rx="${n[4]}"/>`;
    return `<path d="${d}"/>`;
  });
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${el.join('')}</svg>`;
}

interface DraftPick {
  readonly icon: IconName;
  readonly key: string;
  readonly label: string;
  readonly implicit: boolean;
  readonly svg?: string;
}

/** Platný výběr u navržené ikony: dnes / N1–N3 / vlastní; cokoli jiného (i A / B / C z 1. kola) = N1. */
export function draftPick(icon: IconName, c: IconChoice): DraftPick {
  const d = ICON_DRAFTS.find((x) => x.icon === icon);
  const p = c.picks[icon] ?? '';
  if (p === 'dnes') return { icon, key: 'dnes', label: 'dnešní ikona', implicit: false };
  if (p === 'vlastni' && c.custom[icon])
    return { icon, key: 'vlastní', label: 'vložené SVG', implicit: false, svg: c.custom[icon]?.trim() };
  const v = d?.variants.find((x) => x.key === p) ?? d?.variants[0];
  const shapes = v?.shapes ?? ICONS[icon];
  return {
    icon,
    key: v?.key ?? 'N1',
    label: v?.label ?? '',
    implicit: v?.key !== p,
    svg: shapesToSvg(shapes),
  };
}

function notesBlock(head: string, notes: Readonly<Record<string, string>>): string[] {
  const list = Object.entries(notes).filter(([, t]) => t.trim());
  return list.length ? ['', head, ...list.map(([i, t]) => `- ${title(i)}: ${t}`)] : [];
}

/** Text „Moje volba ikon…“ k vložení do chatu. */
export function choiceSummary(c: IconChoice): string {
  const drafts = ICON_DRAFTS.map((d) => draftPick(d.icon, c));
  const lines = ['Moje volba ikon – návrh k odsouhlasení:'];
  for (const p of drafts)
    lines.push(
      `- ${title(p.icon)}: ${p.key}${p.label ? ` (${p.label})` : ''}${p.implicit ? ' – bez kliku' : ''}`,
    );
  const draftIcons = new Set<string>(ICON_DRAFTS.map((d) => d.icon));
  const others = [
    ...ICON_PROPOSALS.map((p) => p.icon as string),
    ...OTHER_BIM_ICONS.map(([n]) => n as string),
  ]
    .filter((i, k, a) => a.indexOf(i) === k && !draftIcons.has(i) && c.picks[i])
    .map((i) => `${title(i)} ${c.picks[i] === 'vlastni' ? 'vlastní' : c.picks[i]}`);
  if (others.length) lines.push('', `Ostatní ikony: ${others.join(', ')}`);
  lines.push(...notesBlock('Poznámky k návrhu:', c.draftNotes));
  lines.push('', 'Tvary vybraných ikon (SVG 24 × 24):');
  for (const p of drafts) if (p.svg) lines.push(`- ${title(p.icon)} ${p.key}: ${p.svg}`);
  for (const i of Object.keys(c.custom))
    if (!draftIcons.has(i) && c.picks[i] === 'vlastni')
      lines.push(`- ${title(i)} vlastní: ${c.custom[i]?.trim()}`);
  lines.push(...notesBlock('Starší poznámky (zapracováno):', c.notes));
  return lines.join('\n');
}
