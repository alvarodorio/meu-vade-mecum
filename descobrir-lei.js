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
  if (num > 0 && num <= 9 && !buscaStr.includes('º')) buscaStr += 'º';
  if (buscaStr.includes('-') || buscaStr.includes('º')) {
    return `${urlLei}#:~:text=${encodeURIComponent('Art. ' + buscaStr)}`;
  }
  // Traço (CP) e ponto (demais leis): o Chrome usa o primeiro que encontrar
  return `${urlLei}#:~:text=${encodeURIComponent(`Art. ${buscaStr} -`)}&text=${encodeURIComponent(`Art. ${buscaStr}.`)}`;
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
  module.exports = { urlIndiceAno, encontrarLeiNoIndice, sugestaoCadastro, formatarNumero, limparTexto, montarUrlArtigo, interpretarComando };
}
