// background.js — v4.3: atalho na barra de endereço (palavra-chave "lei").
// Ex.: "lei cp 121", "lei cpp art 28-A", "lei 9099/95 art 89", "lei 15580/2026".
importScripts('descobrir-lei.js');

const AJUDA = 'Ex.: <match>cp 121</match> · <match>cpp art 28-A</match> · <match>9099/95 art 89</match>';

function xml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function leisSalvas() {
  return new Promise(res => chrome.storage.local.get(['leisSalvas'], r => res(r.leisSalvas || [])));
}

// Lei cadastrada cuja URL ou nome corresponde ao número/ano (ex.: ED ↔ 10.826/2003)
function acharCadastradaPorNumero(leis, numero, ano) {
  const fmt = formatarNumero(numero);
  return leis.find(l => {
    const u = (l.url || '').toLowerCase();
    return u.includes(`l${numero}`) || u.includes(`l${fmt}`) ||
           (l.nome || '').includes(`${fmt}/${ano}`);
  });
}

chrome.omnibox.onInputStarted.addListener(() => {
  chrome.omnibox.setDefaultSuggestion({ description: AJUDA });
});

chrome.omnibox.onInputChanged.addListener(async (texto) => {
  const cmd = interpretarComando(texto);
  if (!cmd) { chrome.omnibox.setDefaultSuggestion({ description: AJUDA }); return; }
  const art = cmd.artigo ? `, art. ${xml(cmd.artigo)}` : '';
  if (cmd.tipo === 'sigla') {
    const lei = (await leisSalvas()).find(l => l.sigla.toUpperCase() === cmd.sigla);
    chrome.omnibox.setDefaultSuggestion({
      description: lei ? `Abrir <match>${xml(lei.sigla)}</match>${art} (${xml(lei.nome)})`
                       : `Sigla <match>${xml(cmd.sigla)}</match> não cadastrada. Use número/ano, ex.: 9099/95 art 89`
    });
  } else {
    chrome.omnibox.setDefaultSuggestion({
      description: `Abrir Lei <match>${formatarNumero(cmd.numero)}/${cmd.ano}</match>${art} no Planalto`
    });
  }
});

chrome.omnibox.onInputEntered.addListener(async (texto, disposicao) => {
  const abrir = (url) => {
    if (disposicao === 'currentTab') chrome.tabs.update({ url });
    else chrome.tabs.create({ url, active: disposicao === 'newForegroundTab' });
  };
  const cmd = interpretarComando(texto);
  if (!cmd) return;
  const leis = await leisSalvas();

  if (cmd.tipo === 'sigla') {
    const lei = leis.find(l => l.sigla.toUpperCase() === cmd.sigla);
    if (lei) abrir(await resolverUrlArtigo(lei.url, cmd.artigo));
    return;
  }

  const cadastrada = acharCadastradaPorNumero(leis, cmd.numero, cmd.ano);
  if (cadastrada) { abrir(await resolverUrlArtigo(cadastrada.url, cmd.artigo)); return; }
  try {
    const { urlIndice, achado } = await buscarLeiNoPlanalto(cmd.numero, cmd.ano);
    abrir(achado ? await resolverUrlArtigo(achado.url, cmd.artigo) : urlIndice);
  } catch (e) {
    const u = urlIndiceAno(cmd.ano);
    if (u) abrir(u); // sem resposta: abre o índice do ano para o usuário procurar
  }
});
