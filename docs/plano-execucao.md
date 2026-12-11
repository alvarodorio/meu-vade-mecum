# Plano de Execução

Status possíveis: `[ ]` pendente · `[→]` em andamento · `[x]` concluído

> **Replanejamento aprovado em 11/12/2026** (contexto: novo portal do Planalto, leis desindexadas do Google; ver `docs/pesquisa-portal-legislacao-2026-11.md`). Nova ordem: v4.1.1 (correções, feita) → **v4.2 Descoberta de leis** (antiga v5.0) → v4.3 Omnibox → v4.4 Verificador de links → v4.5 Chrome Web Store → depois Gerenciar, Súmulas e Legislação Complementar.

---

## v3.1 — Documentação e portfólio

- [x] README.md completo
- [x] CHANGELOG.md com histórico desde v1.0
- [x] CLAUDE.md com contexto para futuras sessões
- [x] docs/arquitetura.md
- [x] docs/modelo-de-dados.md
- [x] docs/roadmap.md
- [x] docs/ideias-e-backlog.md
- [x] pipeline/prompt-ocr.md
- [x] Repositório público no GitHub (alvarodorio/meu-vade-mecum)
- [x] Licença MIT

---

## v4.0 — Índice remissivo com dados reais (CF/CP/CPP)

- [x] Texto bruto parcialmente extraído (data/indice-remissivo-bruto.txt)
- [x] **Passo 1:** Avaliar cobertura — páginas 1371–1446 completas (A–Z, sem lacunas)
- [x] **Passo 2:** OCR concluído (não foi necessário completar)
- [x] **Passo 3:** Script de transformação criado (`scripts/transform-ocr-to-json.py`)
- [x] **Passo 4:** JSON gerado — 6.451 entradas (CP, CPP, CF, CPM, CTB, LEP, Súmulas)
- [x] **Passo 5:** JSON importado via `admin/carregar-indice.html`; navegação testada end-to-end
- [x] **Passo 6:** Commit v4.0 + CHANGELOG.md atualizado

---

## v4.1 — Tratamento de "Vide" como navegação interna

- [x] Implementar: ao clicar em "Vide X", a busca do índice é acionada automaticamente com o termo X
- [x] Suporte a "Vide também X" — extrai o termo correto (ignora o "também")
- [x] UX: campo de busca destacado em amarelo por 1s para sinalizar a navegação; scroll vai ao topo dos resultados
- [x] Vide usa busca por `startsWith` — "Vide Réu" mostra RÉU e RÉU > sub-termos (não tudo que contém "réu")
- [x] Busca manual com suporte a frase exata entre aspas (`"acordo de"`) e busca AND sem aspas
- [x] Botão "Buscar" ao lado do campo + Enter aciona a busca; `scrollIntoView` direciona para os resultados
- [x] Entradas OAB removidas do índice principal → salvas em `data/indice-remissivo-oab.json` (para v4.4)
- [x] JSON regenerado: 6.326 entradas (sem OAB)
- [x] Tratar "Vide [nome de lei]": ECA/ED abrem a lei; lei não cadastrada e sem termo no índice exibe aviso em vez de busca vazia (v4.1.1)
- [x] **284 entradas sem lei → 0** (só restam os 33 "Vide", que não têm lei por natureza): script reconhece sigla sem "do/da", nome por extenso, CDC, "Lei nº", herança de lei entre partes separadas por ";" e 3 correções manuais de lacunas do livro (v4.1.1)
- [x] **ANPP duplicado** e outras 368 duplicatas exatas removidas pelo script (v4.1.1)
- [x] Bug: URL do Estatuto do Desarmamento (`l10826.htm` 404 → `l10.826.htm`), com migração automática no storage (v4.1.1)
- [x] Commit v4.1.1 + CHANGELOG.md
- [ ] **Alvaro:** recarregar a extensão em `chrome://extensions` e reimportar `data/indice-remissivo.json` via `admin/carregar-indice.html`
- [ ] **Alvaro:** testar com casos reais (ANPP, "AGRESSÃO" → CP 25, "direito do consumidor" → alerta de CDC não cadastrado, ED abrindo)

---

## v4.2 — Descoberta de leis (antiga v5.0, antecipada)

- [x] Verificar a API do LexML/normas.leg.br: **descartada**, porque está atrás de uma verificação anti-robô do Senado. Fonte: índice anual do Planalto (registrado em `docs/arquitetura.md`)
- [x] Fluxo: o usuário informa número e ano; a extensão lê o índice do ano, acha o link e preenche sigla, nome e URL (`descobrir-lei.js` + aba Gerenciar)
- [x] Permissão de host `planalto.gov.br`; rede só no clique, uma requisição por busca
- [x] Testes das funções puras no Node (padrões de URL por ano, links relativos e em maiúsculas, número inexistente)
- [x] Commit + CHANGELOG.md
- [x] Lógica validada contra o Planalto real em 11/12/2026 (10826/2003, 9099/1995, 15580/2026: link 200; 99999/2020: não encontrada)
- [ ] **Alvaro:** testar pelo popup após recarregar a extensão
- [ ] Depois: suportar Lei Complementar, Decreto e Decreto-Lei (outros índices)

## v4.3 — Atalho na barra de endereço (`chrome.omnibox`)

- [x] Palavra-chave `lei` na barra de endereço: `lei cp 121`, `lei cpp art 28-A`, `lei 9099/95 art 89`, `lei 15580/2026`
- [x] Lei cadastrada abre direto; número/ano não cadastrado é descoberto no Planalto na hora (sem resposta → abre o índice do ano)
- [x] Lógica do link do artigo unificada em `montarUrlArtigo()` (popup e omnibox)
- [x] Testes do interpretador no Node
- [x] Commit + CHANGELOG.md
- [ ] **Alvaro:** recarregar a extensão (↻) e testar digitando `lei` + espaço na barra de endereço

## v4.4 — Verificador de links (aba Gerenciar)

- [ ] Botão "checar meus links" com requisições espaçadas; se falhar, oferecer o portal clássico
- [ ] Commit + CHANGELOG.md

## v4.5 — Publicação na Chrome Web Store

- [ ] Novo posicionamento: "chegue ao artigo oficial em um clique, sem depender do Google"
- [ ] Publicação + gancho de conteúdo para o @estudaparceiro

---

## v4.6 — Melhorias na aba Gerenciar (adiada)

- [ ] Adicionar botão **Editar** em cada lei (permite corrigir sigla, nome, URL ou limite sem precisar apagar e recadastrar)
- [ ] Aviso ao excluir lei que tem entradas no índice remissivo (mostra contagem de remissões afetadas)
- [ ] Commit v4.2 + atualizar CHANGELOG.md

---

## v4.7 — Índice remissivo Súmulas (adiada)

- [ ] Verificar se as súmulas já cobertas no JSON atual (STF/STJ do índice CF/CP/CPP) são suficientes ou se há índice de súmulas separado a extrair
- [ ] Extração OCR das páginas de súmulas (se necessário)
- [ ] Transformação em JSON
- [ ] Importar e testar
- [ ] Commit v4.3 + atualizar CHANGELOG.md

---

## v4.8 — Índice remissivo Legislação Complementar (adiada)

- [ ] Extração OCR (volume maior — planejamento específico necessário)
- [ ] Transformação em JSON
- [ ] **Antes de mapear cada lei nova:** verificar no Planalto o formato de artigo (`Art. 22.` ou `Art. 22 -`) e confirmar que `#:~:text=` funciona
- [ ] Mecanismo de descoberta de URLs para leis não cadastradas
- [ ] Importar e testar
- [ ] Commit v4.4 + atualizar CHANGELOG.md

---

## v5.0 — Release Notes do índice (descoberta foi antecipada para v4.2)

- [ ] Design da feature (como integrar busca de URL oficial no fluxo da extensão)
- [ ] Implementação
- [ ] Release Notes do índice (registro de atualizações com data e leis adicionadas)
- [ ] Commit v5.0 + atualizar CHANGELOG.md

---

## Futuro (sem versão definida)

- [ ] Esqueleto de peças processuais com âncoras legais clicáveis
- [ ] Modelo freemium (gratuito anual / pago evergreen)
- [ ] Expansão para outros browsers
- [ ] Outros sabores: Vade Trabalhista, Cível, Tributário
