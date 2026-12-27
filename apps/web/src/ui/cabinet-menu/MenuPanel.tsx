// Levý panel nábytku podle schválené makety (docs/maketa-menu-nabytku.md): hlava, záložky
// Přidat a Nastavit, stránka. V široké podobě je vlevo seznam skupin a stránka vpravo (maketa 1.8).
import type { Cabinet } from '@bim-light/core';
import { menuOf, openMenuPage, pickKindOf } from '../../session/cabinet-menu.ts';
import type { Session } from '../../session/session.ts';
import { Warnings } from '../cabinet-editor/EditorProps.tsx';
import { useWide } from '../cabinet-panel/use-wide.ts';
import { ApplianceFixes } from './appliance-fix.tsx';
import { AddTab } from './AddTab.tsx';
import { CATALOG, GROUPS, menuKind, OFFERS, SETTINGS } from './catalog.ts';
import { menuCtx, type MenuCtx } from './ctx.ts';
import { MenuTabs, Search, Title, ToolStrip } from './MenuHead.tsx';
import { JobFields } from './job-fields.tsx';
import { useKeepTile } from './keep-tile.ts';
import { openGroup } from './open.ts';
import { QuickBar, QuickPalette } from './QuickBar.tsx';
import { Row } from './parts.tsx';
import { PICK_PICS, pickName } from './selection.ts';
import { SET_IDS, SetTab } from './SetTab.tsx';
import '../../styles/cabinet-panel.css';
import '../../styles/cabinet-fields.css';
import '../../styles/cabinet-pics.css';
import '../../styles/cabinet-menu.css';
import '../../styles/cabinet-menu-parts.css';

/** První řádek seznamu: nabídka nebo vlastnosti vybrané věci, u celého kusu Rozměry. */
function First({ x }: { x: MenuCtx }) {
  const { tab, page } = menuOf(x.c);
  const kind = pickKindOf(x.c);
  const add = tab === 'pridat';
  if (add && !kind) return null;
  const name = kind ? (add ? OFFERS[kind].title : pickName(x.s.model, x.c, kind)) : 'Rozměry';
  return (
    <Row
      testid="cm-nav-first"
      name={name}
      pic={kind ? PICK_PICS[kind] : 'rozmery'}
      current={!page}
      run={() => openMenuPage(x.s, x.c, null)}
    />
  );
}

/** Seznam vlevo v široké podobě. */
function Nav({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const { tab, page } = menuOf(c);
  const all = CATALOG[menuKind(c)];
  const open = page ?? (pickKindOf(c) ? null : all[0]);
  return (
    <nav class="cm-nav" aria-label="Skupiny" data-testid="cm-nav">
      <First x={x} />
      {tab === 'pridat'
        ? all.map((g) => (
            <Row
              key={g}
              testid={`cm-nav-${g}`}
              name={GROUPS[g].name}
              pic={GROUPS[g].pic}
              current={open === g}
              run={() => openGroup(s, c, g)}
            />
          ))
        : SET_IDS.map((id) => (
            <Row
              key={id}
              testid={`cm-nav-${id}`}
              name={SETTINGS[id][0]}
              pic={SETTINGS[id][1]}
              current={page === id}
              run={() => openMenuPage(s, c, id, 'nastavit')}
            />
          ))}
    </nav>
  );
}

export function MenuPanel(p: { s: Session; c: Cabinet; onParts?: () => void }) {
  const { s, c } = p;
  const { ref, wide } = useWide();
  useKeepTile(ref);
  const x = menuCtx(s, c, wide, p.onParts ?? (() => {}));
  const m = menuOf(c);
  return (
    <div class={`cm cp${wide ? ' wide' : ''}`} data-testid="cabinet-menu" ref={ref}>
      <Title x={x} />
      <QuickBar x={x} />
      <MenuTabs x={x} />
      <Search x={x} />
      <div class="cm-cols">
        {wide && <Nav x={x} />}
        {/* Nová stránka začíná nahoře, překreslení téže stránky posun nechá. */}
        <div class="cm-in" key={`${m.tab}/${m.page}/${m.pick}`} data-testid="cm-page">
          {m.tab === 'pridat' ? <AddTab x={x} /> : <SetTab x={x} />}
        </div>
      </div>
      {/* Co se objeví až po kliknutí, je pod stránkou: dlaždice zůstane pod myší a další klik trefí totéž. */}
      <div class="cm-hlasky">
        <ToolStrip x={x} />
        <JobFields x={x} />
        <ApplianceFixes s={s} c={c} />
        <Warnings s={s} c={c} />
      </div>
      <QuickPalette x={x} />
    </div>
  );
}
