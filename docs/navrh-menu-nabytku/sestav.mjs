// Složí maketu do jednoho souboru index.html: node docs/navrh-menu-nabytku/sestav.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const f = (n) => readFileSync(new URL(n, import.meta.url), 'utf8');
const stavy = [['prehled', 'Nic nevybráno'], ['prihradka', 'Přihrádka'], ['pricka', 'Příčka'], ['tyc', 'Šatní tyč'], ['calouneni', 'Čalounění'], ['calpanel', 'Panel na boku'], ['mezi', 'Sedák mezi skříněmi'], ['novy', 'Nový kus'], ['stul', 'Stůl'], ['dily', 'Díly z AI'], ['umisteni', 'Umístěný díl'], ['ai', 'AI modeluje'], ['sestava', 'Sestava']];
writeFileSync(new URL('index.html', import.meta.url), `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<title>Levý panel nábytku – maketa</title>
<meta name="claude:search" content="Klikací maketa levého panelu editoru nábytku v programu BIM-light. Ukazuje všechny funkce skříně, stolu, lavice a kuchyňské sestavy jako obrázky, rozdělené na Přidat a Nastavit, a ruční umístění dílů vymodelovaných AI.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${f('style.css')}</style>
</head>
<body>
<nav class="stavy" aria-label="Stavy makety"><b>Maketa:</b>${stavy.map(([k, n]) => `<button data-stav="${k}">${n}</button>`).join('')}<span class="sep" id="sirka-sep"></span><button id="sirka">Široký panel</button></nav>
<main class="okno">
<div class="hlava"><strong>BIM-light</strong><span class="karta on" id="karta"></span><span class="karta" id="karta2">1.NP</span></div>
<div class="telo"><nav class="paleta" id="paleta" aria-label="Rychlé zkratky"></nav><aside class="panel" id="panel"></aside><div class="plocha" id="plocha"></div><div class="nahled" id="nahled"></div></div>
<div class="pata"><span>Přichytávání</span><span>Zobrazení</span><span>Klikněte na díl v kresbě, panel nabídne, co k němu jde</span></div>
</main>
<script>
${['kresby.js', 'data.js', 'plocha.js', 'panel.js', 'ovladani.js'].map(f).join('\n')}</script>
</body>
</html>
`);
