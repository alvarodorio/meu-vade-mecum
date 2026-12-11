# Pesquisa: Novo Portal da Legislação do Planalto (19/11/2026)

Registro da sessão de 19/11/2026. Objetivo: entender a mudança no site do Planalto e o que ela muda no plano da extensão. **Status: replanejamento aprovado em 11/12/2026 e refletido em `docs/plano-execucao.md`.**

---

## 1. O que aconteceu

- **13/11/2026:** o Planalto lançou o Novo Portal da Legislação (`portaldalegislacao.presidencia.gov.br`), substituindo a estrutura usada desde 2011. O portal antigo segue em paralelo em `portaldalegislacao-classico.presidencia.gov.br`.
- **Dor principal dos usuários:** as leis sumiram do Google. Antes bastava digitar o número da lei; agora os links oficiais não aparecem ou aparecem com o título "Acesso Negado! – Planalto".
  - Testes do Poder360: Lei 15.402/2026 (Dosimetria) só na 4ª página; LC 35/1979 (Loman) na 2ª página, atrás da Câmara; Lei 9.504/1997 atrás do TSE.
- **Busca interna do portal** retornando "Sistema indisponível temporariamente!".
- **Caminho que restou:** navegação manual por categoria, depois ano, depois lista. Usuários sugeriram usar o Bing.
- **Governo (Secom):** diz que os endereços dos atos foram preservados e que a nova estrutura facilita buscadores e assistentes de IA. Não comentou a indexação nem deu prazo de correção.

**Lacuna:** não foi possível ler tweets diretamente (a skill do Twitter não funciona localmente e a extensão do Chrome estava desconectada). As queixas acima vêm de reportagens que resumem os posts. Próximo passo possível: reconectar o Chrome e ler o X direto.

## 2. Testes técnicos feitos na extensão (19/11/2026)

| Verificação | Resultado |
|---|---|
| URLs `planalto.gov.br/ccivil_03/...` cadastradas em `defaultLeis` | **Todas retornam 200** com o texto integral. O núcleo da extensão não foi afetado. |
| Estatuto do Desarmamento (`ccivil_03/leis/2003/l10826.htm`) | **404. Bug.** O correto é `l10.826.htm` (com ponto); a versão `l10.826compilado.htm` também existe. Corrigir em `popup.js:10`. |
| Formato dos artigos no CP | **Misto na mesma lei:** `Art. 121.` (ponto) e `Art. 155 -` (traço). O fragmento duplo de `dispararLinkArtigo()` já cobre os dois casos; manter e nunca supor formato fixo por lei. |
| Artigos 1 a 9 | Aparecem como `Art. 1º -`; a extensão já acrescenta `º` automaticamente. |
| Comportamento do servidor | Depois de várias requisições seguidas, o servidor parou de responder (timeout). Pode ser rate limit ou instabilidade. Qualquer recurso que consulte o site precisa ser espaçado e acionado pelo usuário. |
| Índices por ano | Existem páginas como `ccivil_03/_Ato2023-2026/2026/Lei/_leis2026.htm` e `.../2025/Lei/_leis2025.htm`. Base possível para a descoberta de leis. |

## 3. Replanejamento proposto (aguardando decisão)

A dor das pessoas não é chegar ao artigo, é **achar a lei**, e isso o Google deixou de resolver. A extensão já resolve a segunda parte; falta a primeira.

1. **Antecipar a v5.0 (descoberta de leis)** para antes da v4.2 a v4.4.
   - Ideia concreta: usuário informa tipo, número e ano; a extensão abre a página-índice do ano no Planalto, acha o link e preenche o cadastro (sigla, nome, URL).
   - Rede só no momento da descoberta; o uso diário continua offline.
   - Revisita a decisão em `docs/arquitetura.md` ("Por que não usar a API do Senado"): a premissa de que achar a URL era fácil caiu. Alternativa a avaliar: normas.leg.br / LexML (verificar API antes de decidir).
   - Exige permissão de host para `planalto.gov.br` no `manifest.json`.
2. **Atalho na barra de endereço (`chrome.omnibox`)**: digitar algo como `lei 9504 art 11` e cair direto no artigo. Substitui o hábito perdido de "jogar o número no Google".
3. **Verificador de links na aba Gerenciar**: botão "checar meus links" (requisições espaçadas). Se o link principal falhar, oferecer o portal clássico como alternativa.
4. **Novo posicionamento**: "chegue ao artigo oficial em um clique, sem depender do Google". Gancho de conteúdo para o @estudaparceiro. Cuidado: o governo pode corrigir a indexação; o valor que se sustenta é o salto direto ao artigo.
5. **Adiar** redesign visual e índices de súmulas e legislação complementar (v4.3/v4.4). **Subir** a publicação na Chrome Web Store, porque a janela de interesse é agora.

## 4. Pendências imediatas

- [x] Corrigir URL do Estatuto do Desarmamento (`l10826.htm` para `l10.826.htm` ou `l10.826compilado.htm`)
- [x] Decidir se aprova o replanejamento da seção 3 e refletir em `docs/plano-execucao.md`
- [ ] (Opcional) Ler as reclamações no X com o Chrome conectado para validar ou ajustar a lista de dores

## Fontes

- [Gazeta do Povo: Novo portal de leis do Planalto apresenta falhas de acesso](https://www.gazetadopovo.com.br/republica/novo-portal-de-leis-do-planalto-apresenta-falhas-de-acesso-e-perde-indexacao-no-google/)
- [96FM / Poder360: Planalto reforma portal de leis e arquivos perdem indexação no Google](https://www.96fm.com.br/post/planalto-reforma-portal-de-leis-e-arquivos-perdem-indexacao-no-google)
- [Secom: Novo Portal da Legislação moderniza consulta](https://www.gov.br/secom/pt-br/acompanhe-a-secom/noticias/2026/11/novo-portal-da-legislacao-moderniza-consulta-a-acervo-de-atos-federais)
- [Índice de leis de 2026 no Planalto](https://planalto.gov.br/ccivil_03/_Ato2023-2026/2026/Lei/_leis2026.htm)
