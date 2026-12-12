// Gera os links de teste a partir das leis padrão do popup.js e de tests/casos-artigos.json.
// Uso: node tests/gerar-links.js  → imprime JSON [{lei, art, url}]
const fs = require('fs'), path = require('path');
const { montarUrlArtigo } = require('../descobrir-lei.js');
const popup = fs.readFileSync(path.join(__dirname, '..', 'popup.js'), 'utf8');
const leis = {};
for (const m of popup.matchAll(/sigla:\s*"([^"]+)",.*?url:\s*"([^"]+)"/g)) leis[m[1]] = m[2];
const casos = JSON.parse(fs.readFileSync(path.join(__dirname, 'casos-artigos.json'), 'utf8'));
console.log(JSON.stringify(casos.map(([lei, art]) => ({ lei, art, url: montarUrlArtigo(leis[lei], art) }))));
