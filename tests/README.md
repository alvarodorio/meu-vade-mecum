# Trilha de testes de navegação por artigo

Verifica se o link gerado pela extensão leva ao **título** do artigo na página do Planalto
(e não a uma citação "art. N" no meio de outro artigo, nem a uma redação revogada, riscada).

- `casos-artigos.json`: casos (lei, artigo). Cobrem artigos 1 a 9 ("1º"/"1o"), com letra (28-A),
  com ponto de milhar (2.046), primeiro e último de cada lei e artigos citados por outros (312).
- `gerar-links.js`: links simples (`montarUrlArtigo`), sem rede. `node tests/gerar-links.js`
- `lote-navegador.js`: gera ações para o Claude in Chrome. Abre cada link **com clique real**
  (sem gesto do usuário o Chrome ignora o Text Fragment) e confere se o "Art. N" ficou visível.

Como pedir ao CC: "rode a trilha de testes de artigos no Chrome".

Achados da primeira execução (11/12/2026): hífen não codificado quebrava "28-A"; Text Fragment
ignora maiúsculas e casava citações ("art. 312."); Planalto usa "1o" e "Art. 2.046.";
sufixo não pode atravessar parágrafo. Todos corrigidos em `resolverUrlArtigo()` (v4.3.1).
