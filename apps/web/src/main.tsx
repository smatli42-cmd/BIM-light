import { render } from 'preact';
import { App } from './app/App.tsx';
import { Gallery } from './gallery/Gallery.tsx';
import { IconGallery } from './gallery/IconGallery.tsx';
import { HELP_WINDOW_PARAM, pageFromUrl } from './help/help-state.ts';
import { HelpWindow } from './ui/help/HelpPanel.tsx';
import { watchDecimalComma } from './keys/decimal-comma.ts';
import { watchFieldMath } from './keys/field-math.ts';
import { watchFields } from './keys/field.ts';
import { beginStart, startFinished } from './platform/safe-start.ts';
import './styles/fonts.css';
import './styles/safe.css';
import './styles/backups.css';
import './styles/theme.css';
import './styles/layout.css';
import './styles/appbar.css';
import './styles/rozhrani-lista.css';
import './styles/controls.css';
import './styles/panels.css';
import './styles/layers-cols.css';
import './styles/floating.css';
import './styles/infobox-content.css';
import './styles/appearance.css';
import './styles/views-list.css';
import './styles/content-list.css';
import './styles/find-bar.css';
import './styles/bottom-bar.css';
import './styles/palette.css';
import './styles/window-top.css';
import './styles/lessons.css';
import './styles/schedule.css';
import './styles/table-look.css';
import './styles/type-editor.css';
import './styles/roof-frame.css';
import './styles/beam-schema.css';
import './styles/samples.css';
import './styles/priorities.css';
import './styles/dim-settings.css';
import './styles/display-settings.css';
import './styles/display-settings-2.css';
import './styles/storeys.css';
import './styles/sheets.css';
import './styles/project.css';
import './styles/active-hover.css';
import './styles/help.css';
import './styles/ai.css';
import './styles/icon-gallery.css';
import './styles/editor2d.css';
import './styles/profile2d.css';
import './styles/line-pick.css';
import './styles/edit-cards.css';
import './styles/kit.css';
import './styles/library.css';
import './styles/library-dxf.css';
import './styles/library-furniture.css';
import './styles/field-picture.css';
import './styles/field-panel.css';
import './styles/beam-panel.css';
import './styles/window-picture.css';
import './styles/layer-picture.css';
import './styles/type-shell.css';
import './styles/type-shell-preview.css';
import './styles/type-grid.css';
import './styles/window-panel.css';
import './styles/type-shell-fields.css';
import './styles/layer-types.css';
import './styles/member-types.css';
import './styles/surface-types.css';
import './styles/stair-types.css';
import './styles/footing-types.css';
import './styles/side-panel.css';

// Bezpečný start (základ 35b): značka „start běží“ před vykreslením, smaže se po prvním snímku.
beginStart(location.search);
watchFields(document);
watchDecimalComma(document);
watchFieldMath(document);
const root = document.getElementById('app');
// Galerie napojení stěn (plán stěn Z2): adresa …/BIM-light/#galerie; galerie ikon (koncepce rozhraní 6): #ikony.
// Samostatné okno nápovědy (návrh nápovědy N1): …/BIM-light/?napoveda=klavesy&okno.
const helpPage = new URLSearchParams(location.search).has(HELP_WINDOW_PARAM)
  ? pageFromUrl(location.search)
  : null;
if (root)
  render(
    location.hash === '#galerie' ? (
      <Gallery />
    ) : location.hash === '#ikony' ? (
      <IconGallery />
    ) : helpPage ? (
      <HelpWindow page={helpPage} />
    ) : (
      <App />
    ),
    root,
  );
requestAnimationFrame(() => startFinished());
window.addEventListener('hashchange', () => location.reload());
