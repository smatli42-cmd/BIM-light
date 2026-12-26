// Složí maketu do jednoho souboru index.html: node docs/navrh-podhledy/sestav.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const f = (n) => readFileSync(new URL(n, import.meta.url), 'utf8');
writeFileSync(new URL('index.html', import.meta.url), `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<title>Podhledy – maketa</title>
<meta name="claude:search" content="Klikací maketa podhledů v programu BIM-light. Na vymyšleném obývacím pokoji s kuchyní ukazuje založení podhledu klikem, úrovně, LED a záclonový kaslík, skladby, podkroví, výkres podhledů a výpis výměr.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${f('style.css')}</style>
</head>
<body>
<nav class="stavy" id="stavy" aria-label="Stavy makety"></nav>
<main class="okno">
<div class="hlava"><strong>BIM-light</strong><span class="b">Soubor</span><button class="ikb" id="zpet" data-a="undo" title="Zpět (Ctrl+Z)" aria-label="Zpět"></button><button class="ikb" id="znovu" data-a="redo" title="Znovu (Ctrl+Y)" aria-label="Znovu"></button><span class="vpravo"><span class="b">Obsah</span><span class="b">Nastavení</span></span></div>
<div class="zal" id="zal" role="group" aria-label="Pohledy"></div>
<div class="telo"><nav class="paleta" id="paleta" aria-label="Nástroje"></nav><aside class="panel" id="panel" aria-label="Vlastnosti"></aside><div class="plocha" id="plocha"></div></div>
<div class="pata"><span>Přichytávání zapnuto</span><span id="pocty"></span><span>Klikněte na plochu, hranu nebo stěnu v kresbě, panel nabídne, co k ní jde</span></div>
</main>
<script>
${['model.js', 'rezy.js', 'kresba.js', 'panel.js', 'ovladani.js'].map(f).join('\n')}</script>
</body>
</html>
`);
