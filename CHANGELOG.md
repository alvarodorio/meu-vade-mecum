# Changelog

Todas as mudanças relevantes deste projeto estão documentadas aqui.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/) e o versionamento segue [Semantic Versioning](https://semver.org/lang/pt-BR/).

---

## [4.3.1] — 2026-12-11

### Corrigido (achados pela trilha de testes no Chrome)
- **Art. 28-A e outros com letra não abriam**: o hífen não era codificado (`%2D`) e invalidava o Text Fragment
- **Link caía em citação, não no título** (CP 121-A, CPP 312, CF 5º): o Text Fragment ignora maiúsculas. Agora a extensão lê a página da lei no clique e ancora no título real (A maiúsculo, fora de trecho riscado), usando como sufixo as palavras seguintes do mesmo parágrafo; usa a âncora `#artN` do Planalto quando existe
- **Artigos 1 a 9 escritos "1o"** (letra o, comum no CPP e CC) não eram encontrados
- **Artigos com ponto de milhar** ("Art. 1.072.", "Art. 2.046.") não eram encontrados

### Adicionado
- `tests/`: trilha de testes de navegação por artigo (casos, gerador de links e roteiro de execução no Chrome)

---

## [4.3.0] — 2026-12-11

### Adicionado
- **Atalho na barra de endereço:** digite `lei`, espaço e o comando: `cp 121`, `cpp art 28-A`, `9099/95 art 89`, `15580/2026`. Lei cadastrada abre direto no artigo; lei por número/ano não cadastrada é descoberta no índice do Planalto na hora
- `background.js` (service worker) e `interpretarComando()` em `descobrir-lei.js`

### Alterado
- Montagem do link do artigo extraída para `montarUrlArtigo()`, compartilhada entre popup e omnibox

### Corrigido
- Ementa da descoberta de leis não começa mais com sobra de data (".12.2026")

---

## [4.2.0] — 2026-12-11

### Adicionado
- **Descoberta de leis ordinárias** na aba Gerenciar: informe número e ano e a extensão consulta o índice anual do Planalto, acha o link oficial e preenche sigla, nome e URL. Avisa se a lei já estiver cadastrada e mostra a ementa
- `descobrir-lei.js`: mapa dos padrões de URL dos índices anuais (de antes de 1960 até os mandatos futuros) e leitura do índice com decodificação windows-1252
- Permissão de host restrita a `https://www.planalto.gov.br/*`; a rede só é usada no clique

---

## [4.1.1] — 2026-12-11

### Corrigido
- **URL do Estatuto do Desarmamento** dava 404 (`l10826.htm`); corrigida para `l10.826.htm`. Quem já tinha o ED salvo no storage recebe a correção automaticamente ao abrir o popup
- **Entradas sem lei no índice: 284 → 0** (restam apenas os 33 "Vide"). O script agora reconhece sigla sem "do/da" (", CPP", "art. 25 CP"), nomes por extenso, CDC e "Lei nº", usa a última lei citada no trecho e faz a lei se propagar entre referências separadas por ";"
- **Duplicatas removidas** (369, incluindo o ANPP com `lei=""`)
- "Vide" para lei não cadastrada e sem termo no índice agora mostra aviso em vez de busca vazia

### Alterado
- `scripts/transform-ocr-to-json.py` usa caminhos relativos (antes apontava para a máquina antiga)
- Índice regenerado: 5.806 entradas (+ 205 OAB)
- Plano de execução reordenado após o replanejamento do portal do Planalto (descoberta de leis antecipada para v4.2)

---

## [4.1.0] — 2026-05-24

### Adicionado
- **ECA e ED** adicionados ao `defaultLeis` (Estatuto da Criança e do Adolescente e Estatuto do Desarmamento) com URLs e limites corretos
- **`VIDE_LEI_MAP`**: clique em "Vide ESTATUTO DO DESARMAMENTO" ou "Vide estatuto da criança e do adolescente" agora abre a lei no Planalto, em vez de busca sem resultado
- **Busca avançada no campo de índice**: suporte a frase exata entre aspas (`"acordo de"`) e busca AND implícita para múltiplas palavras sem aspas
- **Botão "Buscar"** ao lado do campo de busca do índice; Enter também aciona; `scrollIntoView` direciona para os resultados
- **`data/indice-remissivo-oab.json`**: 125 entradas do Estatuto da OAB separadas do índice principal (reservadas para v4.4)

### Alterado
- Navegação "Vide" usa `startsWith` — "Vide Réu" mostra apenas RÉU e RÉU > sub-termos, não todos que contêm "réu"
- Índice regenerado: 6.326 entradas (sem OAB)
- Seção "Importar Índice (JSON)" ocultada da aba Gerenciar (funcionalidade admin, não relevante para o usuário final)

---

## [4.0.0] — 2026-05-24

### Adicionado
- **Índice remissivo com dados reais**: 6.451 entradas cobrindo CP, CPP, CF, CPM, CTB, LEP, Súmulas STF/STJ e OAB
- **CPP** adicionado às leis padrão (`defaultLeis`) com URL e limite corretos
- **Página admin** (`admin/carregar-indice.html`) para importação do JSON via interface gráfica
- **Auto-merge de leis padrão**: ao iniciar, a extensão adiciona automaticamente ao storage qualquer lei padrão ainda não cadastrada

### Corrigido
- Script de transformação OCR (`scripts/transform-ocr-to-json.py`) preserva sufixos de letra nos artigos (ex: `168-A`, `28-A`, `337-B`) — antes eram truncados para apenas o número
- Navegação do índice remissivo: ao clicar em uma remissão, abre a lei **e posiciona diretamente no artigo** via `#:~:text=`
- Lógica de formatação de artigo tornada resiliente: tenta o formato traço (`Art. 22 -`, usado pelo CP) **e** o formato ponto (`Art. 22.`, usado pelas demais leis) — o Chrome usa o primeiro que encontrar na página
- Script inline na página admin movido para arquivo externo (`admin/carregar-indice.js`) para conformidade com CSP do Manifest V3

---

## [3.0.0] — 2026-05-24

### Adicionado
- Interface reorganizada em três abas: **Busca Rápida**, **Índice** e **Gerenciar**
- Aba **Índice Remissivo** com barra de busca por palavra-chave e botões de navegação A–Z
- Campo de **importação em massa** de dados via JSON (para popular o índice via IA)
- **Alerta inteligente** quando o artigo consultado pertence a uma lei não cadastrada
- Motor central `dispararLinkArtigo()` reutilizado por ambas as abas

### Alterado
- Estrutura do `popup.js` refatorada para suportar múltiplas telas

---

## [2.0.0] — 2026-05

### Adicionado
- Armazenamento das leis via `chrome.storage.local` (banco de dados interno do navegador)
- Painel **Gerenciar Leis** com formulário para adicionar novas leis (sigla, nome, URL, limite)
- Exclusão de leis com confirmação
- **Rascunho automático** do formulário: se o popup fechar sem querer, os dados digitados são preservados
- Validação de siglas duplicadas
- Mensagem de confirmação ao adicionar ou excluir uma lei

### Alterado
- Leis deixaram de estar fixas no HTML e passaram a ser carregadas dinamicamente do storage
- Layout expandido para 280px para acomodar os novos controles

---

## [1.1.0] — 2026-05

### Corrigido
- Encoding UTF-8 adicionado ao HTML (corrige acentuação nos nomes das leis)
- Lógica de busca ajustada para leis antigas (ex: CP usa hífen — `Art. 21 -`) vs. leis novas (usam ponto — `Art. 18.`)
- Link da LGPD e da CF atualizados para versões compiladas do Planalto

### Adicionado
- Trava de limite de artigos por lei
- Ao ultrapassar o limite, pergunta se deseja ir ao último artigo
- Campo de limite de artigos tornado opcional no cadastro

---

## [1.0.0] — 2026-05

### Adicionado
- Versão inicial da extensão com três arquivos: `manifest.json`, `popup.html`, `popup.js`
- Menu suspenso com leis fixas (CP, CPC, CC, CDC, LGPD, CF)
- Campo de número de artigo com suporte à tecla Enter
- Abertura de nova aba com destaque via fragmento de texto (`#:~:text=`)
