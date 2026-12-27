// Části horní lišty (revize rozhraní R2, TopBar): propiska názvu projektu a odkaz v nabídce.
import { releaseLabel } from '@bim-light/core';
import { BUILD, CHANNEL } from '../../platform/channel.ts';
import type { Session } from '../../session/session.ts';
import { projectState } from '../../session/project.ts';

/** Propiska názvu projektu: soubor a poslední verze v prohlížeči. */
export function projectHint(s: Session) {
  const st = projectState(s);
  const file = st.fileName ? `Soubor ${st.fileName}` : 'Zatím neuloženo do souboru';
  const at = st.storedAt?.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
  return at ? `${file} · v prohlížeči uloženo ${at}` : file;
}

/** Odkaz v nabídce (přechod jinam) vypadá jako ostatní řádky nabídky. */
export function DevLink(p: {
  testid: string;
  href: string;
  label: string;
  title: string;
  close: () => void;
}) {
  return (
    <a
      role="menuitem"
      class="menu-item"
      data-testid={p.testid}
      href={p.href}
      title={p.title}
      onClick={p.close}
    >
      <span class="menu-ic" />
      <span class="menu-text">{p.label}</span>
      <span class="menu-key" />
      <span class="menu-sub">›</span>
    </a>
  );
}

/** Trvalé označení pracovní verze a jejího vydání vedle názvu programu; ve vývojové verzi nic. */
export function ReleaseMark() {
  if (!CHANNEL) return null;
  return (
    <span
      class="muted"
      data-testid="release-mark"
      title={`Verze pro skutečnou práci. Projekty a nastavení má oddělené od vývojové verze.${BUILD && ` Sestavení ${BUILD}.`}`}
    >
      {releaseLabel()}
    </span>
  );
}
