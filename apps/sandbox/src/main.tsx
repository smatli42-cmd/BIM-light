import { render } from 'preact';
import { App } from './app/App.tsx';
import { Gallery } from './gallery/Gallery.tsx';
import { beginStart, startFinished } from './platform/safe-start.ts';
import './styles/safe.css';
import './styles/theme.css';
import './styles/layout.css';
import './styles/appbar.css';
import './styles/controls.css';
import './styles/panels.css';
import './styles/floating.css';
import './styles/infobox-content.css';
import './styles/find-bar.css';
import './styles/lessons.css';
import './styles/schedule.css';
import './styles/type-editor.css';
import './styles/window-editor.css';
import './styles/roof-frame.css';
import './styles/beam-schema.css';
import './styles/samples.css';
import './styles/priorities.css';
import './styles/project.css';
import './styles/active-hover.css';

// Bezpečný start (základ 35b): značka „start běží“ před vykreslením, smaže se po prvním snímku.
beginStart(location.search);
const root = document.getElementById('app');
// Galerie napojení stěn (plán stěn Z2): adresa …/BIM-light/#galerie.
if (root) render(location.hash === '#galerie' ? <Gallery /> : <App />, root);
requestAnimationFrame(() => startFinished());
window.addEventListener('hashchange', () => location.reload());
