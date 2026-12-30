// Obrázek funkce nábytku (pics/): šedé stojí, modré se přidá. Druhy nábytku (`d_…`) jsou celé šedé.
import { picBody } from './pics/index.ts';
import '../../styles/cabinet-menu-pics.css';
import { svgHtml } from '../kit/svg-html.ts';

const grey = (name: string) => name.startsWith('d_');

export function Pic({ name, plain }: { name: string; plain?: boolean }) {
  return (
    <svg
      class={`cm-pic${plain || grey(name) ? ' plain' : ''}`}
      viewBox="0 0 76 60"
      aria-hidden="true"
      dangerouslySetInnerHTML={svgHtml(picBody(name))}
    />
  );
}
