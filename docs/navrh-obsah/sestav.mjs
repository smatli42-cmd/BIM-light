// Složí maketu do jednoho souboru index.html: node docs/navrh-obsah/sestav.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const f = (n) => readFileSync(new URL(n, import.meta.url), 'utf8');
writeFileSync(new URL('index.html', import.meta.url), `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<title>Obsah: Projekt a Pohledy</title>
<meta name="claude:search" content="Klikací maketa pravého panelu Obsah v programu BIM-light. Porovnává dnešní seznam Projekt a seznam Pohledy se třemi variantami každého: strom, rozcestník s náhledy a dělení podle místností nebo výkresů. Skupiny jdou sbalit, prohledat, hromadně vybrat a umístit na výkres, i v okně Organizátor.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${f('style.css')}</style>
</head>
<body>
<nav id="mk" aria-label="Ovládání makety"></nav>
<p id="veta"></p>
<main id="main"></main>
<div id="dlg"></div>
<div id="menu" role="menu" hidden></div>
<div id="hlaska" role="status"></div>
<script>
{
${['kresby.js', 'data.js', 'panel.js', 'pohledy.js', 'ovladani.js'].map(f).join('\n')}}
</script>
</body>
</html>
`);
