// descobrir-lei.js — v4.2: descoberta de leis ordinárias no índice anual do Planalto.
// Funções puras (testáveis em Node) + buscarLeiNoPlanalto(), que faz a única requisição de rede.
// Rede só quando o usuário clica em "Buscar no Planalto"; uma requisição por busca.

const PLANALTO_BASE = 'https://www.planalto.gov.br/ccivil_03/';

// URL da página-índice de leis ordinárias de um ano (padrões variam por faixa de anos).
function urlIndiceAno(ano) {
  ano = parseInt(ano, 10);
  if (!ano || ano < 1800 || ano > 2100) return null;
  const faixas = [[2023, 2026], [2019, 2022], [2015, 2018], [2011, 2014], [2007, 2010]];
  for (const [ini, fim] of faixas) {
    if (ano >= ini && ano <= fim) return `${PLANALTO_BASE}_Ato${ini}-${fim}/${ano}/Lei/_leis${ano}.htm`;
  }
  // Mandatos futuros seguem o padrão quadrienal a partir de 2023
  if (ano > 2026) {
    const ini = 2023 + Math.floor((ano - 2023) / 4) * 4;
    return `${PLANALTO_BASE}_Ato${ini}-${ini + 3}/${ano}/Lei/_leis${ano}.htm`;
  }
  if (ano === 2006) return `${PLANALTO_BASE}_Ato2004-2006/2006/Lei/_quadro2006.htm`;
  if (ano >= 2004) return `${PLANALTO_BASE}_Ato2004-2006/${ano}/Lei/_quadro.htm`;
  if (ano === 2003 || ano === 2002) return `${PLANALTO_BASE}Leis/${ano}/_Quadro-${ano}.htm`;
  if (ano === 2001) return `${PLANALTO_BASE}Leis/LEIS_2001/_Quadro-2001.htm`;
  if (ano >= 1988) return `${PLANALTO_BASE}Leis/QUADRO/${ano}.htm`;
  if (ano >= 1981) return `${PLANALTO_BASE}Leis/QUADRO/1981-1987.htm`;
  if (ano >= 1960) return `${PLANALTO_BASE}Leis/QUADRO/1960-1980.htm`;
  return `${PLANALTO_BASE}Leis/QUADRO/anterior_1960.htm`;
}

function limparTexto(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ')
    .trim();
}

// Procura no HTML do índice o link da lei de número `numero` (aceita "10826" ou "10.826").
// Retorna { url, rotulo, ementa } ou null.
function encontrarLeiNoIndice(html, numero, urlIndice) {
  const alvo = String(numero).replace(/\D/g, '');
  if (!alvo) return null;
  const reLink = /<a\b[^>]*href\s*=\s*["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = reLink.exec(html)) !== null) {
    const rotulo = limparTexto(m[2]);
    const num = rotulo.match(/^(?:Lei\s*(?:n\S*\s*)?)?(\d[\d.]*)/i);
    if (!num || num[1].replace(/\D/g, '') !== alvo) continue;
    if (/veto/i.test(rotulo)) continue;

    // Ementa: texto depois do link, até o fim da linha da tabela
    const resto = html.slice(reLink.lastIndex);
    const fimLinha = resto.search(/<\/tr>/i);
    let ementa = limparTexto(fimLinha >= 0 ? resto.slice(0, fimLinha) : resto.slice(0, 1500));
    ementa = ementa
      .replace(/Publicad[ao] no D\.?O\.?U\.? de [\d.]+(?:\s*\([^)]*\))?/gi, '')
      .replace(/Mensagem de veto/gi, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,\d()]+/, '')  // sobra de data quebrada por tags (ex.: ".12.2026 Institui...")
      .trim();

    return { url: new URL(m[1], urlIndice).href, rotulo, ementa };
  }
  return null;
}

function formatarNumero(numero) {
  const d = String(numero).replace(/\D/g, '');
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Sugestão de cadastro a partir do resultado
function sugestaoCadastro(numero, ano, achado) {
  const d = String(numero).replace(/\D/g, '');
  return {
    sigla: `L${d}`,
    nome: `Lei ${formatarNumero(d)}/${ano}`,
    url: achado.url
  };
}

// Única função com rede. O Planalto serve windows-1252 na maioria das páginas.
async function buscarLeiNoPlanalto(numero, ano) {
  const urlIndice = urlIndiceAno(ano);
  if (!urlIndice) throw new Error('Ano inválido.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let resp;
  try {
    resp = await fetch(urlIndice, { signal: ctrl.signal });
  } catch (e) {
    throw new Error('O Planalto não respondeu. Tente de novo em alguns minutos.');
  } finally {
    clearTimeout(timer);
  }
  if (!resp.ok) throw new Error(`Índice do ano ${ano} indisponível (HTTP ${resp.status}).`);
  const buf = await resp.arrayBuffer();
  let html = new TextDecoder('windows-1252').decode(buf);
  if (/charset\s*=\s*["']?utf-8/i.test(html.slice(0, 2000))) html = new TextDecoder('utf-8').decode(buf);
  const achado = encontrarLeiNoIndice(html, numero, urlIndice);
  return { urlIndice, achado };
}

// URL do artigo com Text Fragment (compartilhada por popup e omnibox)
function montarUrlArtigo(urlLei, artigoStr) {
  if (!artigoStr) return urlLei;
  let buscaStr = artigoStr.toString().trim();
  const faixa = buscaStr.match(/^(\d+(?:-[A-Z])?)\s+a\s+/i); // "337-A a 337-D" → primeiro
  if (faixa) buscaStr = faixa[1];
  const num = parseInt(buscaStr, 10);
  // Artigos 1 a 9: o Planalto escreve "Art. 1º", "Art. 1o" (letra o) ou "Art. 1°" conforme a lei
  if (num > 0 && num <= 9 && /^\d$/.test(buscaStr)) {
    return `${urlLei}#:~:text=${['º', 'o', '°'].map(o => encodeURIComponent(`Art. ${buscaStr}${o}`)).join('&text=')}`;
  }
  // Na sintaxe de Text Fragment o hífen é especial (prefixo-/-sufixo): precisa ir como %2D,
  // senão "Art. 28-A" e "Art. 121 -" invalidam o fragmento (bug achado em 11/12/2026).
  const enc = (x) => encodeURIComponent(x).replace(/-/g, '%2D');
  if (/^\d{4}$/.test(buscaStr)) buscaStr = `${buscaStr.slice(0, -3)}.${buscaStr.slice(-3)}`; // "Art. 1.072."
  if (buscaStr.includes('º')) {
    return `${urlLei}#:~:text=${enc('Art. ' + buscaStr)}`;
  }
  // Artigo com letra (121-A): exige a pontuação do título. Text Fragment ignora maiúsculas,
  // e sem isso "Art. 121-A" casa antes com citações como "art. 121-A deste Código".
  if (buscaStr.includes('-')) {
    return `${urlLei}#:~:text=${enc(`Art. ${buscaStr}.`)}&text=${enc(`Art. ${buscaStr} -`)}`;
  }
  // Traço (CP) e ponto (demais leis): o Chrome usa o primeiro que encontrar
  return `${urlLei}#:~:text=${enc(`Art. ${buscaStr} -`)}&text=${enc(`Art. ${buscaStr}.`)}`;
}

// ── Localização precisa do título do artigo (v4.3.1) ──────────────────────────
// Text Fragment ignora maiúsculas: "Art. 312." casa antes com a citação "art. 312." de outro
// artigo. Aqui lemos a própria página e ancoramos no título real (A maiúsculo, fora de trecho
// riscado), usando como sufixo as palavras que vêm logo depois dele no texto.

function textoVisivelDaLei(html) {
  return limparTexto(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(strike|s|del)\b[\s\S]*?<\/\1>/gi, ' ')   // redações revogadas (riscadas)
      .replace(/<\/?(sup|sub|span|font|b|i|u|em|strong|a)\b[^>]*>/gi, '') // tags de texto: sem espaço ("1<sup>o</sup>")
      .replace(/<\/?(p|div|br|td|tr|li|table|h\d|blockquote)\b[^>]*>/gi, ' ¶ ') // fim de bloco: o sufixo não pode atravessar
      .replace(/&ordm;/gi, 'º').replace(/&deg;/gi, '°').replace(/&ndash;/gi, '–')
  );
}

// Retorna { ancora } ou { inicio, sufixo } ou null
function localizarTitulo(html, artigoStr) {
  const art = String(artigoStr).trim().toUpperCase().replace(/º|°/g, '');
  const m0 = art.match(/^(\d+)(?:-([A-Z]))?$/);
  if (!m0) return null;
  const [, num, letra] = m0;

  // 1) Âncora do próprio Planalto (name="art312", "art396a")
  const nomeAncora = `art${num}${letra ? letra.toLowerCase() : ''}`;
  const reAncora = new RegExp(`<a\\b[^>]*\\bname\\s*=\\s*["']?(${nomeAncora})["'\\s>]`, 'i');
  const anc = html.match(reAncora);
  if (anc) return { ancora: anc[1] };

  // 2) Título no texto visível: "Art. 312." · "Art. 121 -" · "Art. 5º Todos" · "Art. 1o O" · "Art. 28-A."
  const texto = textoVisivelDaLei(html);
  // Leis longas escrevem "Art. 2.046." (ponto de milhar)
  const numRe = num.length > 3 ? `${num.slice(0, -3)}\\.?${num.slice(-3)}` : num;
  const corpo = letra ? `${numRe}-${letra}` : numRe;
  const reTitulo = new RegExp(`Art\\. ?${corpo}(?:º|°|o)?(?: ?[.–-])?(?= )`, 'g');
  let m;
  while ((m = reTitulo.exec(texto)) !== null) {
    // "Art. 12" não pode ser o começo de "Art. 120": garantido pelo (?= ) e pela pontuação
    const depois = texto.slice(m.index + m[0].length).trim();
    const bloco = depois.split('¶')[0].trim();
    const palavras = bloco.split(' ').filter(Boolean).slice(0, 4);
    if (palavras.length < 1) continue;
    return { inicio: m[0], sufixo: palavras.join(' ') };
  }
  return null;
}

function urlComLocalizacao(urlLei, loc) {
  if (!loc) return null;
  if (loc.ancora) return `${urlLei}#${loc.ancora}`;
  const enc = (x) => encodeURIComponent(x).replace(/-/g, '%2D');
  return `${urlLei}#:~:text=${enc(loc.inicio)},-${enc(loc.sufixo)}`;
}

const _cacheHtml = {};
async function baixarHtml(url) {
  if (_cacheHtml[url]) return _cacheHtml[url];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const resp = await fetch(url, { signal: ctrl.signal });
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    let html = new TextDecoder('windows-1252').decode(buf);
    if (/charset\s*=\s*["']?utf-8/i.test(html.slice(0, 3000))) html = new TextDecoder('utf-8').decode(buf);
    _cacheHtml[url] = html;
    return html;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Melhor URL possível para o artigo; se a página não responder, cai no link simples.
async function resolverUrlArtigo(urlLei, artigoStr) {
  if (!artigoStr) return urlLei;
  let buscaStr = String(artigoStr).trim();
  const faixa = buscaStr.match(/^(\d+(?:-[A-Z])?)\s+a\s+/i);
  if (faixa) buscaStr = faixa[1];
  try {
    const html = await baixarHtml(urlLei);
    const precisa = html && urlComLocalizacao(urlLei, localizarTitulo(html, buscaStr));
    if (precisa) return precisa;
  } catch (e) { /* segue para o link simples */ }
  return montarUrlArtigo(urlLei, buscaStr);
}

// Interpreta o texto digitado após a palavra-chave "lei" na barra de endereço.
//   "cp 121" · "cpp art 28-A" · "9099/95 art 89" · "9099 1995 89" · "15580/2026"
function interpretarComando(texto) {
  const t = String(texto || '').trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const artigoDe = (resto) => {
    const m = (resto || '').match(/^(?:art(?:igo)?s?\.?\s*)?(\d+(?:-[A-Za-z])?)/i);
    return m ? m[1].replace(/-([a-z])$/, (_, l) => '-' + l.toUpperCase()) : null;
  };
  const anoCompleto = (a) => {
    let n = parseInt(a, 10);
    if (a.length <= 2) n += (n <= 30 ? 2000 : 1900);
    return n;
  };
  // Lei por número: "9099/95", "9.099/1995", "9099 1995"
  let m = t.match(/^(?:lei\s+)?(\d[\d.]*)\s*(?:\/|\s)\s*(\d{2}|\d{4})\b\s*(.*)$/i);
  if (m && m[1].replace(/\D/g, '').length >= 3) {
    return { tipo: 'numero', numero: m[1].replace(/\D/g, ''), ano: anoCompleto(m[2]), artigo: artigoDe(m[3]) };
  }
  // Lei por sigla cadastrada: "cp 121", "cpp art 28-A", "eca"
  m = t.match(/^([A-Za-zÀ-ú][\wÀ-ú]*)\s*(.*)$/);
  if (m) return { tipo: 'sigla', sigla: m[1].toUpperCase(), artigo: artigoDe(m[2]) };
  return null;
}

if (typeof module !== 'undefined') {
  module.exports = { urlIndiceAno, encontrarLeiNoIndice, sugestaoCadastro, formatarNumero, limparTexto, montarUrlArtigo, interpretarComando, localizarTitulo, urlComLocalizacao, textoVisivelDaLei };
}
