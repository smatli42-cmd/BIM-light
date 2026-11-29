// Okno aplikace v rozložení podle koncepce rozhraní (část 2): A horní lišta, B lišta příkazů,
// C paleta nástrojů, D info box, E okno pohledu, F Obsah + F' lišta sekcí, G spodní lišta.
import { watchGroups } from '../session/group-watch.ts';
import { Fragment } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { zoomTo } from '../interaction/keyboard.ts';
import { Controller } from '../interaction/controller.ts';
import { Session } from '../session/session.ts';
import { AppBar } from '../ui/layout/AppBar.tsx';
import { BottomBar } from '../ui/layout/BottomBar.tsx';
import { CommandBar } from '../ui/layout/CommandBar.tsx';
import { ContentPanel } from '../ui/layout/ContentPanel.tsx';
import { InfoBox } from '../ui/layout/InfoBox.tsx';
import { ToolPalette } from '../ui/layout/ToolPalette.tsx';
import { Splitter } from '../ui/layout/Splitter.tsx';
import { ViewWindow } from '../ui/layout/ViewWindow.tsx';
import { LessonGuide } from '../ui/lessons/LessonGuide.tsx';
import { WindowSplitter } from '../ui/layout/WindowSplitter.tsx';
import { applyPanelSizes, applyWindowSplit } from '../ui/panel-sizes.ts';
import { applyTheme } from '../ui/theme.ts';
import { useSession } from '../ui/use-session.ts';
import { installTestHook } from './test-hook.ts';
import { isStoredSafeMode } from '../platform/stored.ts';
import { Guard } from '../ui/guard/Guard.tsx';
import { installGlobalErrors } from '../ui/guard/global-errors.ts';
import { SafeModeBanner } from '../ui/safe/SafeModeBanner.tsx';
import { sampleFromUrl } from '../ui/samples/open.ts';
import { view3d } from '../view3d/state.ts';
import { View3DWindow } from '../view3d/View3DWindow.tsx';
import { useTemporaryKeys } from '../ui/use-temporary-keys.ts';

/** Okna pohledů vedle sebe (koncepce rozhraní, část 2 E); 3D okno vpravo vedle nich. */
function Windows({ s, controller }: { s: Session; controller: Controller }) {
  useSession(s);
  // 3D nahradilo jediné okno půdorysu (otevřeno z Obsahu): ukazuje se jen 3D.
  if (view3d(s).open && view3d(s).solo)
    return (
      <div class="windows">
        <Guard name="3D okno">
          <View3DWindow s={s} />
        </Guard>
      </div>
    );
  return (
    <div class="windows">
      {s.windows.map((_, i) => (
        <Fragment key={i}>
          {i > 0 && <WindowSplitter />}
          <Guard name={`Okno pohledu ${i + 1}`}>
            <ViewWindow s={s} controller={controller} index={i} />
          </Guard>
        </Fragment>
      ))}
      {view3d(s).open && <WindowSplitter />}
      {view3d(s).open && (
        <Guard name="3D okno">
          <View3DWindow s={s} />
        </Guard>
      )}
    </div>
  );
}

/** Start aplikace: ukázka z adresy (ne v bezpečném režimu), sezení, vzhled, zachycení chyb. */
function startApp() {
  // Bezpečný režim (základ 35b): ukázka z adresy se neotevře, mohla být příčinou nedokončených startů.
  const safe = isStoredSafeMode();
  const opened = safe ? {} : sampleFromUrl(window.location.search);
  const s = new Session(opened.model);
  applyTheme(s.theme);
  applyPanelSizes();
  applyWindowSplit();
  installTestHook(s);
  installGlobalErrors(s);
  watchGroups(s);
  if (opened.problem) s.toast(opened.problem, 'bad');
  const key = new URLSearchParams(window.location.search).get('ukazka');
  const skippedParts = safe && key ? [`ukázka „${key}“`] : [];
  return { session: s, controller: new Controller(s), sample: !!opened.model, skipped: skippedParts };
}

export function App() {
  const { session, controller, sample, skipped } = useMemo(startApp, []);
  useTemporaryKeys(session);
  // Ukázka se otevře přiblížená na celý výkres (jako Home), až okno zná svou velikost.
  useEffect(() => {
    if (!sample) return;
    requestAnimationFrame(() => {
      zoomTo(session, false);
      session.changed();
    });
  }, []);
  return (
    <div class="app">
      <SafeModeBanner s={session} skipped={skipped} />
      <Guard name="Horní lišta">
        <AppBar s={session} />
      </Guard>
      <Guard name="Lišta příkazů">
        <CommandBar s={session} />
      </Guard>
      <div class="main">
        <Guard name="Paleta nástrojů">
          <ToolPalette s={session} />
        </Guard>
        <Guard name="Info box">
          <InfoBox s={session} />
        </Guard>
        <Splitter panel="infobox" dir={1} />
        <Windows s={session} controller={controller} />
        <Guard name="Obsah">
          <ContentPanel s={session} />
        </Guard>
      </div>
      <Guard name="Spodní lišta">
        <BottomBar s={session} />
      </Guard>
      <Guard name="Lekce" floating>
        <LessonGuide s={session} />
      </Guard>
    </div>
  );
}
