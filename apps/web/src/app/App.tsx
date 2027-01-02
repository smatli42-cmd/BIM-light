// Okno aplikace v rozložení podle koncepce rozhraní (část 2): A horní lišta, B lišta příkazů,
// C paleta nástrojů, D info box, E okno pohledu, F Obsah + F' lišta sekcí, G spodní lišta.
import { Toasts } from '../ui/Overlays.tsx';
import { downloadProject } from '../ui/safe/rescue.ts';
import { Fragment } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { zoomTo } from '../interaction/keyboard.ts';
import { zoomOpened } from '../interaction/surface.ts';
import type { Controller } from '../interaction/controller.ts';
import type { Session } from '../session/session.ts';
import { viewKept } from '../session/keep-view.ts';
import { markOpened } from './test-hook.ts';
import { isStacked } from '../session/windows.ts';
import { onSwap, startApp, type Boot } from './boot.ts';
import { ChangedFileBanner } from '../ui/project/ChangedFileBanner.tsx';
import { CopyBanner } from '../ui/project/CopyBanner.tsx';
import { IntegrityBanner } from '../ui/project/IntegrityBanner.tsx';
import { LiveBanner } from '../ui/ai/LiveBanner.tsx';
import { RecoveryBanner } from '../ui/project/RecoveryBanner.tsx';
import { StorageBanner } from '../ui/project/StorageBanner.tsx';
import { useDialogs } from '../ui/kit/use-dialogs.ts';
import { useProjectKeys } from '../ui/project/use-project-keys.ts';
import { BottomBar } from '../ui/layout/BottomBar.tsx';
import { CommandRow } from '../ui/layout/CommandRow.tsx';
import { TabStrip } from '../ui/layout/TabStrip.tsx';
import { TopBar } from '../ui/layout/TopBar.tsx';
import { SidePanel } from '../ui/side-panel/SidePanel.tsx';
import { LeftPanel } from '../ui/layout/LeftPanel.tsx';
import { MainPalette } from '../ui/palette/MainPalette.tsx';
import { ShortcutPalette } from '../ui/cabinet-menu/ShortcutPalette.tsx';
import { AsmPalette } from '../ui/cabinet-menu/assembly/AsmPalette.tsx';
import { TemplatePalette } from '../ui/template-editor/TemplatePalette.tsx';
import { editedTemplate } from '../session/template-editor.ts';
import { editedAssembly } from '../session/assembly-editor.ts';
import { editedCabinet } from '../ui/cabinet-editor/in-front.ts';
import { ViewWindow } from '../ui/layout/ViewWindow.tsx';
import { LessonGuide } from '../ui/lessons/LessonGuide.tsx';
import { FloatingDialogs } from '../ui/FloatingDialogs.tsx';
import { WindowSplitter } from '../ui/layout/WindowSplitter.tsx';
import { useSession } from '../ui/use-session.ts';
import { Guard } from '../ui/guard/Guard.tsx';
import { SafeModeBanner } from '../ui/safe/SafeModeBanner.tsx';
import { CrashBanner } from '../ui/safe/CrashBanner.tsx';
import { UpdateBanner } from '../ui/safe/UpdateBanner.tsx';
import { FlagsBanner } from '../ui/safe/FlagsBanner.tsx';
import { view3d } from '../view3d/state.ts';
import { View3DWindow } from '../view3d/View3DWindow.tsx';
import { onNumberRefused } from '../ui/kit/typed-number.ts';
import { useTemporaryKeys } from '../ui/use-temporary-keys.ts';
import { Editor2DCad } from '../ui/editor2d/Editor2DCad.tsx';
import { useEditor2DBlock } from '../ui/editor2d/use-editor2d.ts';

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
  const stacked = isStacked(s);
  return (
    <div class={stacked ? 'windows stacked' : 'windows'}>
      {s.windows.map((_, i) => (
        <Fragment key={i}>
          {i > 0 && <WindowSplitter stacked={stacked} />}
          <Guard name={`Okno pohledu ${i + 1}`} keep={i === s.active && <Toasts s={s} />}>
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

/** Paleta: nástroje výkresu, v editoru skříně jeho vlastní (R7). */
function Palette({ s }: { s: Session }) {
  useSession(s);
  const c = editedCabinet(s);
  const a = editedAssembly(s);
  const t = editedTemplate(s);
  if (t) return <TemplatePalette key={t.id} s={s} t={t} />;
  if (a) return <AsmPalette key={a.id} s={s} a={a} />;
  if (!c) return <MainPalette s={s} />;
  return <ShortcutPalette key={c.id} s={s} c={c} />;
}

/** Pracovní okno: běžné rozložení, nebo okno Editoru 2D přes celou plochu (ED2, přepínač ed2). */
function Workspace({ s, controller }: { s: Session; controller: Controller }) {
  const blockId = useEditor2DBlock(s);
  if (blockId)
    return (
      <Guard name="Editor 2D">
        <Editor2DCad s={s} blockId={blockId} />
      </Guard>
    );
  return (
    <>
      <Guard name="Lišta příkazů">
        <CommandRow s={s} />
      </Guard>
      <Guard name="Záložky">
        <TabStrip s={s} />
      </Guard>
      <div class="main">
        <Guard name="Paleta nástrojů">
          <Palette s={s} />
        </Guard>
        <Guard name="Info box">
          <LeftPanel s={s} />
        </Guard>
        <Windows s={s} controller={controller} />
        <Guard name="Obsah">
          <SidePanel s={s} />
        </Guard>
      </div>
      <Guard name="Spodní lišta">
        <BottomBar s={s} />
      </Guard>
    </>
  );
}

export function App() {
  const [boot, setBoot] = useState(startApp);
  useEffect(() => onSwap(setBoot), []);
  return <Shell key={boot.id} boot={boot} />;
}

/** Ukázka se dvěma okny (`beside`): každé okno se přiblíží na svůj výkres. */
function zoomSample(s: Session) {
  const { active } = s;
  s.windows.forEach((_, i) => {
    s.active = i;
    zoomTo(s, false);
  });
  s.active = active;
}

function Shell({ boot }: { boot: Boot }) {
  const { session, controller, fit, skipped } = boot;
  onNumberRefused((text) => session.toast(text, 'bad'));
  useTemporaryKeys(session);
  useProjectKeys(session);
  useDialogs(session);
  // Ukázka a otevřený projekt se otevřou přiblížené na celý výkres (jako Home), až okno zná svou velikost.
  useEffect(() => {
    if (!fit || viewKept(session)) return markOpened(session);
    requestAnimationFrame(() => {
      if (fit === 'drawing') zoomOpened(session);
      else zoomSample(session);
      session.changed();
      markOpened(session);
    });
  }, []);
  return (
    <div class="app">
      <SafeModeBanner s={session} skipped={skipped} />
      <UpdateBanner s={session} />
      <FlagsBanner />
      <Guard name="Hlášení po pádu">
        <CrashBanner s={session} />
      </Guard>
      <RecoveryBanner s={session} />
      <CopyBanner s={session} />
      <StorageBanner s={session} />
      <ChangedFileBanner s={session} />
      <IntegrityBanner s={session} />
      <Guard name="Most k AI">
        <LiveBanner s={session} />
      </Guard>
      <Guard name="Horní lišta" onRescue={() => downloadProject(session)}>
        <TopBar s={session} />
      </Guard>
      <Workspace s={session} controller={controller} />
      <Guard name="Lekce" floating>
        <LessonGuide s={session} />
      </Guard>
      <FloatingDialogs s={session} />
    </div>
  );
}
