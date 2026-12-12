// Gera as ações (browser_batch do Claude in Chrome) da trilha de teste de artigos.
// Uso: node tests/lote-navegador.js <tabId> <inicio> <fim>
// Para cada caso: abre uma página-base, injeta o link, CLICA nele (gesto real: sem clique o Chrome
// não aplica o Text Fragment) e verifica se o "Art. N" ficou visível e se não está riscado.
const { execSync } = require('child_process');
const [tab, ini, fim] = process.argv.slice(2).map(Number);
const links = JSON.parse(execSync('node ' + JSON.stringify(__dirname + '/gerar-links.js')).toString());
const BASE = 'https://www.planalto.gov.br/ccivil_03/Leis/_Lei-Ordinaria.htm';
const acoes = [];
links.slice(ini, fim).forEach(({ lei, art, url }) => {
  acoes.push({ name: 'navigate', input: { tabId: tab, url: BASE } });
  acoes.push({ name: 'javascript_tool', input: { tabId: tab, action: 'javascript_exec', text:
    `const a=document.createElement('a');a.href=${JSON.stringify(url)};a.textContent='T';a.style.cssText='position:fixed;left:0;top:0;width:400px;height:120px;background:yellow;z-index:99999;display:block';document.body.appendChild(a);'ok'` } });
  acoes.push({ name: 'computer', input: { tabId: tab, action: 'left_click', coordinate: [200, 60], action_summary: `Abre o link de teste ${lei} art. ${art}` } });
  acoes.push({ name: 'javascript_tool', input: { tabId: tab, action: 'javascript_exec', text:
    `await new Promise(r=>setTimeout(r,3000));const a=${JSON.stringify(art)}.replace('-','\\\\-');const re=new RegExp('Art\\\\.\\\\s*'+a+'[º°]?\\\\s*[.\\\\-–]');const w=document.createTreeWalker(document.body,4);let n,hit=null;while(n=w.nextNode()){const m=re.exec(n.data);if(m){const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const t=r.getBoundingClientRect().top;if(t>-50&&t<innerHeight){hit={top:Math.round(t),riscado:!!n.parentElement.closest('strike,s,del')};break;}}}'RESULT '+JSON.stringify({lei:${JSON.stringify(lei)},art:${JSON.stringify(art)},y:Math.round(scrollY),hit})` } });
});
console.log(JSON.stringify(acoes));
