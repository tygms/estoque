// Tela do Renato (design 03/12). Dados: backend Apps Script (CONTRATO.md). Nada de dado do comprador aqui.
import { abrirCamera } from './camera.js?v=202612081800';
import { lerCodigo, lerImagem, lerPonto } from './leitor.js?v=202612180300';
import { abreDetalhe, camposDaPlataforma, trocarNoCampo, evidenciasQueVao, aba, ABAS, expandir, bonito, acharLido, juntarLidos, lidosComPedido, pareceJadlog, TRANSPORTADORAS, transportadora, acharPeloNumero, rotuloAchado, produtoDoAchado, produtoPedidoNi, ticketsDoAchado, niAchado, somarLeituras, listaLidos, textoLido, pontoNaImagem, recorteNoToque, lidoNoPonto, foiArrasto, areaMarcada, textoDaArea, acharPacote, candidatos, codigoNi, niDoCaso, donoDoCodigo, grupoDaFila, tagUnificado, unificar, buscar, campoDoNome, corDaVariante, entradaFalta, faltaItem, faltaNaNi, ITEM_OUTRO, juntar, contaComoRespondida, naoChegouDeOutro, nomeDoAutor, procurarSeNaoChegouDeOutro, tagNaoChegouDeOutro, marcacoesFinais, modoItem, PACOTE, periodo, podeEnviarTodas, produtoDe, rotuloProduto, skuDaVenda, skuDaResposta, aplicarSku, faltaSku, faltaNaLista, resumoPainel, situacao, unidadesDe, opcoesPar, novidade, PERGUNTAS_DA_CAIXA, rotuloItem, perguntas, podeEnviar, resumoArquivos, rotuloPrazo, sessaoValida, falta, linkDoTicket, cliqueSimples, uidDaUrl } from './regras.js?v=202612212040';
import { haQuanto, QUEM, saidasPorDia, saidasReais, saldos } from '../regras.js?v=202612081800';

const API_REAL = 'https://script.google.com/macros/s/AKfycbxtEOzAMY1nbEFzHWWwwqafz8I38sEYDo7k69J7G4dbZhy1SGYMvHSwgcl8awXonbYz/exec';  // backend Apps Script
const API = location.hostname === 'localhost' ? '/api-teste' : API_REAL;  // teste local: servidor falso (scripts de teste)
const app = document.getElementById('app');
const status = document.getElementById('status');
// só elementos e textos na tela (03/12: null/[object …] apareciam escritos)
let volta = null;  // tela de dentro (analisar, retificar): Voltar leva à respondida, não à lista (operador 09/12)
const montar = (...xs) => (volta = null, app.replaceChildren(...xs.flat(Infinity).filter(x => x != null && x !== false && !(x instanceof Event))));
const CAMPOS = [
  // Padrão do operador (11/12): um vídeo prova o pacote; as imagens ficam todas para o problema.
  { id: 'video_abertura', texto: '1º Vídeo do pacote', dica: 'Etiqueta, pacote fechado e abertura. Um vídeo só, até 58 segundos.', modo: 'video' },
  { id: 'foto_close', texto: '2º Problema mais grave', dica: 'Foto bem perto. Não funciona? Grave um vídeo curto. Sem problema? Foto do produto.', modo: 'foto' },
  { id: 'foto_menor', texto: '3º Problema menor', dica: 'O segundo problema, ou o mesmo de outro ângulo.', modo: 'foto' },
  { id: 'foto_extra', texto: '4º Mais uma prova (opcional)', dica: 'Se tiver mais algum problema.', modo: 'foto' },
];
const NOMES_CAMPO = { foto_etiqueta: 'Etiqueta', video_abertura: 'Vídeo do pacote', foto_mesa: 'Mesa', foto_close: 'Problema mais grave', foto_menor: 'Problema menor',
  foto_extra: 'Mais uma prova', foto_caixa: 'Caixa', foto_produto: 'Produto' };
// senha vale 6 horas no aparelho, renovadas a cada uso (operador 04/12)
let senha = sessaoValida(guardado('senha_em')) ? (guardado('senha') || '') : '';
const DISP = guardado('disp') || (() => { const d = Math.random().toString(36).slice(2) + Date.now().toString(36); guardar('disp', d); return d; })();
let dados = { tickets: [], respondidos: [], respostas: {}, nao_identificadas: [] };
let filtro = 'todos';    // dentro de Conferir: todos / amanha / semana
let abaAtual = 'conferir';  // abas da junção 05/12
let atual = null;       // tela aberta (redesenho só nela)
let saindo = null;      // ticket que acabou de ser respondido: anima indo para Respondidas
const DESTRAVADOS = new Set();  // respondidas que o Renato abriu o cadeado para retificar
const RASCUNHOS = new Map();    // um rascunho por devolução, em memória (revisão 03/12: nada se perde entre redesenhos)
const CAPTURAS = new Map();     // arquivo capturado ainda não enviado (ex.: senha trocou): reenviado ao entrar de novo

function guardado(k, s = localStorage) { try { return s.getItem(k); } catch (e) { return null; } }
function guardar(k, v, s = localStorage) { try { v == null ? s.removeItem(k) : s.setItem(k, v); } catch (e) {} }
const h = (tag, attrs = {}, ...filhos) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e[k] = v : e.setAttribute(k, v);
  for (const f of filhos.flat(Infinity)) if (f != null && f !== false && !(f instanceof Event)) e.append(f.nodeType ? f : String(f)); return e; };
const quando = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };

// Voltar do Android e deslizar o dedo para o lado (operador 03/12): fecha câmera/janela ou volta à lista, sem sair do site.
let porVoltar = false, ignorar = 0;
const empilhar = () => history.pushState({ p: 1 }, '');
const desempilhar = () => { if (history.state && history.state.p) { ignorar++; history.back(); } };
let pacotePedido = new URLSearchParams(location.search).get('pacote');  // veio da pendência "Pacote sem pedido" do estoque (11/12)
let ticketPedido = uidDaUrl(location.search);  // card aberto em nova aba no computador (?t=<uid>, operador 17/12)
history.replaceState(null, '', location.pathname);
window.addEventListener('popstate', () => {
  if (ignorar) { ignorar--; return; }
  const cam = document.querySelector('.cam-fechar, .cam-erro button');
  if (cam) { porVoltar = true; cam.click(); return; }
  const m = document.querySelector('.modal'); if (m) { m.remove(); return; }
  if (volta) { empilhar(); volta(); return; }
  if (atual) telaLista();
});
// Operador 05/12: um gesto voltava duas telas (o celular já volta sozinho pelo gesto da borda, e este voltava de novo,
// saindo para o estoque). Agora só volta se o celular não voltou: espera um instante e confere.
let toque = null, ultimoPop = 0;
window.addEventListener('popstate', () => { ultimoPop = Date.now(); });
document.addEventListener('touchstart', e => { toque = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY, Date.now()] : null; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!toque || document.querySelector('.cam')) return;
  const [x0, y0, t0] = toque, dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; toque = null;
  if (x0 < 30 || !(dx > 90 && Math.abs(dy) < 60)) return;  // começou na borda: é o gesto do próprio celular
  setTimeout(() => { if (ultimoPop < t0 && history.state && history.state.p) history.back(); }, 350);
}, { passive: true });
// Câmera saltando ao lado da barra (lupa e Chegou pacote, operador 10/12): lê o código da etiqueta e põe na barra.
// Operador 17/12: tudo o que a câmera viu desde o "Chegou pacote" vai junto no pacote sem pedido (`lidos`); o Mac acha o pedido por eles.
let lidosDoPacote = [];
// Operador 17/12: `naoAcho` (Chegou pacote e lupa) põe na câmera o botão "Não acho o pedido", que abre a pergunta da transportadora.
const botaoLer = (inp, lista, aoLer, naoAcho) => {
  const comCamera = async () => {
    inp.blur(); empilhar();
    const r = await lerCodigo(textos => acharLido(lista(), textos), naoAcho ? { naoAcho: 'Não acho o pedido' } : {});
    if (porVoltar) porVoltar = false; else desempilhar();
    if (!r) return;
    lidosDoPacote = juntarLidos(lidosDoPacote, r.lidos);
    if (r.naoAcho && naoAcho) { if (r.codigo) inp.value = r.codigo; return naoAcho(r); }
    if (r.fechou) return;  // fechou sem achar: a barra fica como estava
    inp.value = r.codigo; aoLer(r);
  };
  const bt = h('button', { class: 'ler', 'aria-label': 'Ler código com a câmera', onclick: () => {
    if (!ehAdmin()) return comCamera();  // Renato: igual a antes
    const barra = bt.closest('.barra'), aberto = barra && barra.nextElementSibling;
    if (aberto && aberto.classList.contains('teste-imagem')) return aberto.remove();
    if (barra) barra.after(painelImagem(inp, lista, aoLer, comCamera)); else comCamera();
  } }, '📷');
  return bt;
};
// Teste do admin (operador 17/12): ler a etiqueta de uma imagem (print ou foto), sem a câmera do celular. Mesmo leitor (zxing).
// 2ª versão (operador 17/12): mostra a imagem e TODOS os códigos dela; tocar num ponto lê só aquele código. Nada busca sozinho.
function painelImagem(inp, lista, aoLer, comCamera) {
  const msg = h('p', { class: 'sub' }, 'Cole ou escolha a imagem da etiqueta.');
  const area = h('div', {});
  let url = null;  // a imagem anterior sai da memória
  const buscarEste = l => {
    const r = acharLido(lista(), [l.texto]), codigo = r.achados.length ? r.codigo : (l.codigo || l.texto);
    inp.value = codigo; aoLer({ ...r, codigo });
  };
  const linha = l => h('div', { class: 'lido' }, h('b', {}, l.formato || 'Código'),
    h('pre', {}, textoLido(l.texto)), l.codigo && l.codigo !== l.texto.toUpperCase() ? h('div', { class: 'sub' }, 'Busca: ' + l.codigo) : null,
    h('button', { class: 'sec', onclick: () => buscarEste(l) }, 'Buscar este'));
  const ler = async blob => {
    if (!blob || !/^image\//.test(blob.type)) { msg.textContent = 'Isto não é uma imagem.'; return; }
    msg.textContent = 'Lendo a imagem…'; area.replaceChildren();
    let todos = [];
    try { todos = listaLidos(await lerImagem(blob)); } catch (e) { msg.textContent = 'Não consegui abrir o leitor (' + e.message + ').'; return; }
    if (url) URL.revokeObjectURL(url);
    const img = h('img', { src: url = URL.createObjectURL(blob), alt: 'Etiqueta' });
    const caixa = h('div', { class: 'foto-teste' }, img), ponto = h('div', { class: 'sub' });
    const pc = (v, t) => (v / t * 100) + '%';
    img.onload = () => {
      const L = img.naturalWidth, A = img.naturalHeight;
      todos.forEach(l => { if (l.caixa) caixa.append(h('div', { class: 'caixa-lida', style:
        `left:${pc(l.caixa.x, L)};top:${pc(l.caixa.y, A)};width:${pc(l.caixa.l, L)};height:${pc(l.caixa.a, A)}` })); });
    };
    // 3ª versão (operador 17/12): arrastar marca a área (dedo ou mouse) e lê só ela; tocar lê um quadrado pequeno em volta.
    let vez = 0, ini = null, marca = null;
    const naImagem = e => pontoNaImagem(e.clientX, e.clientY, img.getBoundingClientRect(), img.naturalWidth, img.naturalHeight);
    const desenhar = r => {
      const L = img.naturalWidth, A = img.naturalHeight;
      if (!marca || !marca.isConnected) caixa.append(marca = h('div', { class: 'toque' }));
      marca.style.cssText = `left:${pc(r.x, L)};top:${pc(r.y, A)};width:${pc(r.l, L)};height:${pc(r.a, A)}`;
    };
    // Operador 17/12: cada área lida soma em "Leituras" (barra, depois QR…), com "Buscar este"; "Limpar" zera.
    let leituras = [];
    const listaLeituras = h('div', {});
    const mostrarLeituras = () => listaLeituras.replaceChildren(...(leituras.length ? [h('div', { class: 'filtros' }, h('b', {}, 'Leituras:'),
      h('button', { class: 'sec', onclick: () => { leituras = []; mostrarLeituras(); } }, 'Limpar')),
      ...leituras.map((l, i) => h('div', {}, h('div', { class: 'sub' }, `${i + 1}) ${l.formato || 'Código'}`), linha(l)))] : []));
    const lerArea = async (r, p) => {
      desenhar(r);
      const naCaixa = p && lidoNoPonto(todos, p);  // tocou num código que a imagem inteira já leu
      if (naCaixa) { ponto.replaceChildren(h('b', {}, textoDaArea([naCaixa]))); leituras = somarLeituras(leituras, [naCaixa]); mostrarLeituras(); return; }
      const minha = ++vez; ponto.replaceChildren('Lendo esta área…');
      let lidos = [];
      try { lidos = listaLidos(await lerPonto(blob, r)); } catch (e) {}
      if (minha !== vez) return;  // marcou outra área antes de acabar
      ponto.replaceChildren(h('b', {}, textoDaArea(lidos))); leituras = somarLeituras(leituras, lidos); mostrarLeituras();
    };
    caixa.style.touchAction = 'none';  // arrastar na foto não rola a página
    caixa.onpointerdown = e => {
      if (!img.naturalWidth || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); caixa.setPointerCapture(e.pointerId);
      ini = { cx: e.clientX, cy: e.clientY, p: naImagem(e), id: e.pointerId, arrastou: false };
    };
    caixa.onpointermove = e => {
      if (!ini || e.pointerId !== ini.id) return;
      e.preventDefault();
      if (!ini.arrastou && !foiArrasto(e.clientX - ini.cx, e.clientY - ini.cy)) return;
      ini.arrastou = true; desenhar(areaMarcada(ini.p, naImagem(e), img.naturalWidth, img.naturalHeight));
    };
    caixa.onpointerup = e => {
      if (!ini || e.pointerId !== ini.id) return;
      const L = img.naturalWidth, A = img.naturalHeight, comeco = ini; ini = null;
      if (comeco.arrastou) return lerArea(areaMarcada(comeco.p, naImagem(e), L, A));
      const q = recorteNoToque(comeco.p, L, A);
      lerArea({ x: q.x, y: q.y, l: q.lado, a: q.lado }, comeco.p);
    };
    caixa.onpointercancel = () => { ini = null; };
    msg.textContent = todos.length ? `${todos.length} ${todos.length > 1 ? 'códigos' : 'código'} na imagem.` : 'Não li nenhum código na imagem inteira.';
    area.replaceChildren(h('p', { class: 'sub' }, 'Arraste em volta do código para marcar a área (ou toque nele).'), caixa, ponto, listaLeituras, ...todos.map(linha));
  };
  const arquivo = h('input', { type: 'file', accept: 'image/*', hidden: '', onchange: () => { ler(arquivo.files[0]); arquivo.value = ''; } });
  const colar = h('textarea', { rows: '2', placeholder: 'Toque aqui e cole a imagem da etiqueta', onpaste: e => {
    e.preventDefault(); const it = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.type.startsWith('image/'));
    ler(it ? it.getAsFile() : null); } });
  return h('div', { class: 'teste-imagem card' }, h('b', {}, 'Teste do leitor (só admin)'),
    h('div', { class: 'filtros' }, h('button', { onclick: comCamera }, '📷 Câmera'), h('button', { class: 'sec', onclick: () => arquivo.click() }, '🖼️ Escolher imagem')),
    h('p', { class: 'sub' }, 'Colar imagem da etiqueta:'), colar, arquivo, msg, area);
}
async function camera(modo) { empilhar(); const cap = await abrirCamera(modo); if (porVoltar) porVoltar = false; else desempilhar(); return cap; }
const abrirTicket = t => { empilhar(); telaTicket(t); window.scrollTo(0, 0); };  // abre do topo (09/12: a confirmação do produto ficava escondida)
const voltarLista = () => { desempilhar(); telaLista(); };
// Operador 17/12: no computador o card é um link de verdade (botão do scroll, Ctrl/Cmd ou "abrir em nova aba");
// clique normal e toque no celular seguem abrindo na mesma página, como antes.
const cartao = (t, attrs, abrir, ...filhos) => { const href = linkDoTicket(t);
  return h(href ? 'a' : 'div', { ...attrs, ...(href ? { href, class: (attrs.class || '') + ' link' } : {}),
    onclick: e => { if (href && !cliqueSimples(e)) return; if (href) e.preventDefault(); abrir(); } }, ...filhos); };
function abrirModal(...conteudo) {
  empilhar();
  const fechar = abrindo => { m.remove(); if (abrindo !== true) desempilhar(); };  // true: a tela que abre fica no lugar da janela no Voltar (10/12: saía do site)
  const m = h('div', { class: 'modal', onclick: e => { if (e.target === m) fechar(); } }, h('div', { class: 'card' }, ...conteudo));
  document.body.append(m);
  return fechar;
}

async function post(acao, corpo = {}) {
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ acao, senha, dispositivo: DISP, ...corpo }) });
  const j = await r.json();
  if (j.erro === 'senha' || j.erro === 'bloqueado') { guardar('senha', null); guardar('senha_em', null); senha = ''; throw new Error(j.erro); }
  if (j.erro) throw new Error(j.erro);
  guardar('senha', senha); guardar('senha_em', String(Date.now()));
  return j;
}

function telaSenha(msg = '') {
  atual = null; topo(false); status.textContent = '';
  const inp = h('input', { type: 'tel', inputmode: 'numeric', maxlength: '6', placeholder: 'Senha do dia (6 números)' });
  montar(h('img', { src: 'logo.png?v=202612081800', alt: 'Logo', class: 'logo' }), h('div', { class: 'card' }, h('h2', {}, 'Entrar'),
    h('p', { class: 'sub' }, 'A senha do dia está no PDF das 6h. Admin: a sua senha do estoque.'), inp, msg && h('p', { class: 'erro' }, msg),
    h('button', { class: 'enviar', onclick: async () => { senha = inp.value.trim(); try { await carregar(); reenviarPendentes(); }
      catch (e) { telaSenha(e.message === 'bloqueado' ? 'Este celular foi bloqueado por senha errada. Peça o desbloqueio.' : 'Senha errada.'); } } }, 'Entrar')));
}

async function carregar() {
  status.textContent = 'Carregando…';
  const j = expandir(await post('listar', { v: 2 }));
  dados = procurarSeNaoChegouDeOutro(unificar({ respostas: {}, nao_identificadas: [], ...j, nao_identificadas: (j.nao_identificadas || []).filter(n => !(/^TESTE/i.test(n.rastreio || '') && Date.now() - new Date(n.em) > 864e5)) }));  // teste some em 1 dia
  status.textContent = ''; topo(true); telaLista();
  if (pacotePedido) {
    const n = niDoCaso(dados.nao_identificadas, pacotePedido), dono = n ? null : dados.tickets.find(t => niDoCaso([(dados.respostas[t.uid] || {}).unificado || {}], pacotePedido));
    pacotePedido = null;
    if (n) { empilhar(); telaNi(n); window.scrollTo(0, 0); }
    else if (dono) abrirTicket(dono);
    else status.textContent = 'Este pacote já saiu da lista.';
  }
  if (ticketPedido) {  // nova aba: abre a devolução com a lista embaixo (Voltar volta à lista, não ao início)
    const t = dados.tickets.find(x => x.uid === ticketPedido);
    ticketPedido = null;
    if (t) abrirTicket(t); else status.textContent = 'Esta devolução já saiu da lista.';
  }
}

const NOMES = { shopee: 'Shopee', tiktok: 'TikTok', mercadolivre: 'Mercado Livre', kwai: 'Kwai' };
const TAG = { nao_localizada: 'URGENTE', urgente: 'URGENTE', amanha: 'Para amanhã', semana: 'Esta semana', depois: 'Depois', a_caminho: 'A caminho',
  vencida: 'Vencida', ida: 'Devolução lacrada', extravio: 'Extraviada', respondida: 'Respondida', antes_central: 'Antes da central', fora: 'Devolução' };
const SIMPLES = ['vencida', 'ida', 'extravio', 'antes_central', 'fora'];  // etiqueta sem contador
// Pacote não achado e disputa aberta (operador 09/12): a resposta "não chegou" de antes não vale; volta para ele procurar.
// Operador 17/12: "não chegou" marcado por outro (admin, sistema) não conta como respondida; fica em Procurar.
const respondida = t => contaComoRespondida(t, dados.respostas[t.uid]);
// Urgente (operador 04/12): o dia de folga do Renato já passou; o prazo que aparece é o da plataforma. Texto do operador,
// para dar urgência à conferência.
const FATAL = 'PRAZO FATAL · já passou o dia e foi pedido adiamento';
const fatal = t => t.faixa === 'urgente' && !t.procurar && !respondida(t) ? h('div', { class: 'fatal' }, '⚠ ' + FATAL) : null;
// Etiqueta do prazo com contador ao vivo (operador 04/12): desce até zerar; atualiza a cada 30 s.
// Duas linhas (04/12: em uma só a etiqueta empurrava o card no Android): o dia/urgência em cima, o contador embaixo.
const prefixo = t => t.procurar ? 'Procurar' : ['urgente', 'nao_localizada'].includes(t.faixa) || !t.prazo ? TAG[t.faixa] : rotuloPrazo(t.prazo);
const etiqueta = (t, attrs = {}) => t.faixa === 'a_caminho' || SIMPLES.includes(t.faixa) ? h('span', { class: 'tag ' + t.faixa, ...attrs }, TAG[t.faixa])
  : h('span', { class: 'tag ' + (t.procurar ? 'semana' : t.faixa), ...attrs }, h('span', {}, prefixo(t)),
      h('span', { class: 'vivo', 'data-alvo': t.alvo || '' }, bonito(t.alvo ? falta(t.alvo) : t.contador)));
setInterval(() => document.querySelectorAll('.vivo[data-alvo]').forEach(e => { if (e.dataset.alvo) e.textContent = bonito(falta(e.dataset.alvo)); }), 30000);
const chegaram = () => dados.tickets.filter(t => t.faixa !== 'fora' && novidade(t.chegou_em) && !respondida(t));  // respondida sai do sino (operador 05/12)
// Não identificada vira "ticket" de histórico: rastreio no lugar do pedido.
// Operador 11/12: vinculado aparece pelo número do pedido (antes "Sem rastreio", não dava para achar); a busca acha pelo pedido,
// pelo código da etiqueta e pelo NI da pendência.
const nomeNi = n => n.vinculado && n.pedido ? n.pedido : n.rastreio || `Pacote sem código · ${quando(n.em)}`;
const sobreNi = n => n.vinculado ? [NOMES[n.plataforma], n.pedido ? (n.achado ? 'achado pelo código da etiqueta' : 'pacote vinculado à mão') : 'pacote sem pedido'].filter(Boolean).join(' · ') : 'Devolução não identificada';
const comoTicket = n => ({ uid: 'ni:' + (n.id || n.em), pedido: nomeNi(n), rastreio: n.rastreio, codigos: [n.pedido, codigoNi(n)].filter(Boolean), ni: n });

// Sino e lupa no topo (operador 03/12)
function topo(ligado) {
  const sino = document.getElementById('sino'), lupa = document.getElementById('lupa'), caixa = document.getElementById('estoque');
  sino.hidden = lupa.hidden = caixa.hidden = !ligado;
  const casa = document.getElementById('casa');  // admin volta ao estoque (login único, 05/12)
  casa.hidden = !ligado || dados.perfil !== 'admin';
  const graf = document.getElementById('dados'); graf.hidden = casa.hidden; graf.onclick = () => { empilhar(); telaDados(); };
  casa.onclick = () => { location.href = '../'; };
  if (!ligado) return;
  caixa.onclick = abrirEstoque;
  const n = chegaram().length, b = sino.querySelector('.badge');
  b.textContent = n; b.hidden = !n; sino.classList.toggle('tem', !!n);
  sino.onclick = () => { const fechar = abrirModal(h('b', {}, '🔔 Chegaram ontem'),
    chegaram().length ? chegaram().map(t => cartao(t, { class: 'aviso' }, () => { fechar(true); abrirDoPacote(t); },
      h('span', { class: 'ponto' }), `Pedido ${t.pedido} chegou`, h('div', { class: 'sub' }, `${NOMES[t.plataforma]} · ${skuDe(t)}`)))
      : h('p', { class: 'sub' }, 'Nenhum pacote novo de ontem.')); };
  lupa.onclick = () => {
    lidosDoPacote = [];  // o que a câmera da lupa ler vai para o pacote sem pedido, se cair no "Não acho o pedido"
    const todos = () => [...dados.tickets, ...dados.nao_identificadas.map(comoTicket)];
    const procurar = () => {
      const achados = buscar(todos(), inp.value);
      res.replaceChildren(...achados.slice(0, 20).map(t => cartao(t, { class: 'aviso' }, () => {
        fechar(true); t.ni ? telaNi(t.ni) : abrirDoPacote(t); },
        h('b', {}, t.pedido), ...etiquetas(t), h('div', { class: 'sub' }, t.ni ? [sobreNi(t.ni), skuDe(t)].filter(Boolean).join(' · ') : `${skuDe(t)} · ${NOMES[t.plataforma]} · ${respondida(t) ? 'respondida' : TAG[t.faixa]}`))));
      return achados.length;
    };
    const res = h('div', {}), inp = h('input', { type: 'text', placeholder: 'Número do pedido ou rastreio', oninput: procurar });
    const ler = botaoLer(inp, todos, r => {
      res.replaceChildren();
      const n = procurar();
      res.prepend(n ? h('div', { class: 'achou' }, n > 1 ? `Achei ${n}. Toque no certo:` : '✓ Achei! Toque para abrir:') : h('div', { class: 'nao-achou' }, '✗ Não achei este código. Tente outro da etiqueta.'));
    }, () => { fechar(true); telaPacote(inp.value.trim(), null, true); });  // operador 17/12: "Não acho o pedido" igual ao Chegou pacote
    const fechar = abrirModal(h('b', {}, '🔍 Buscar'), h('div', { class: 'barra' }, inp, ler), res);
    setTimeout(() => inp.focus(), 50);
  };
}

// Item da Central de Estoque (SKU base, operador 04/12): vem do ticket; quando não dá para saber (ex.: Alaxe
// "aleatória"), o Renato escolhe a variante que voltou.
function itemEscolhido(t, r) {
  const modo = modoItem(t);
  if (r.item_id === ITEM_OUTRO) return { item_id: '', item_nome: 'Outro produto (não é do estoque)' };
  const id = r.item_id || (modo === 'todos' ? '' : t.item_id) || '';  // erro de despacho: o esperado não vale
  const op = (t.item_opcoes || []).find(o => o.id === id);
  return { item_id: id, item_nome: op ? op.nome : (id === t.item_id ? t.item_nome || '' : '') };
}
// Operador 05/12: item conhecido só aparece escrito; "aleatória" mostra só as cores da família; erro de despacho mostra
// todos os itens da base e "Outro" (o cliente mandou um produto que não é nosso).
function campoItem(t, r, salvar) {
  const modo = modoItem(t);
  if (!modo) return null;
  if (modo === 'fixo') return h('div', { class: 'sub' }, 'Item do estoque: ', h('b', {}, t.item_nome || t.item_id));
  const ops = [...(t.item_opcoes || []), ...(modo === 'todos' ? [{ id: ITEM_OUTRO, nome: 'Outro (não é nosso)' }] : [])];
  const caixa = h('div', { class: 'itens' });
  const desenhar = () => caixa.replaceChildren(...ops.map(o => { const cor = corDaVariante(rotuloItem(o.nome, 'cores'));
    return h('button', { class: o.id === r.item_id ? 'on' : 'sec', onclick: () => { r.item_id = o.id; salvar(); desenhar(); } },
      cor ? h('span', { class: 'bola', style: 'background:' + cor }) : null, rotuloItem(o.nome, modo)); }));
  desenhar();
  return h('div', {}, h('b', {}, modo === 'cores' ? 'Qual cor voltou?' : 'Qual produto voltou?'), caixa);
}

// Caixinha 📦 (operador 04/12): o que o Renato mandou para o estoque e para troca; "Enviei ao fornecedor".
// Vai para a Central de Estoque às 22h. Respostas antigas sem produto ficam como "produto não informado".
function abrirEstoque() {
  // chave = item do estoque (SKU base); resposta antiga sem item usa o texto do anúncio
  const chave = o => o.item_id || `${o.produto || 'produto não informado'}|${o.variante || ''}`;
  const nome = o => o.item_nome || `${o.produto || 'produto não informado'}${o.variante ? ' · ' + o.variante : ''}`;
  const resp = [...Object.values(dados.respostas || {}).filter(o => !o.nao_recebido).flatMap(o => (o.unidades || []).length > 1
    ? o.unidades.filter(u => u.voltou !== 'nao').map(u => ({ ...o, ...u, quantidade: 1 })) : [o]), ...dados.nao_identificadas.filter(n => n.estoque)];
  const grupos = (lista) => lista.reduce((a, o) => { const k = chave(o); (a[k] ||= { nome: nome(o), qtd: 0, base: o }).qtd += Number(o.quantidade) || 1; return a; }, {});
  const voltou = grupos(resp.filter(o => o.estoque === 'sim'));
  const troca = grupos(resp.filter(o => o.estoque === 'nao'));
  const env = dados.envios || [], pubEm = (dados.estoque || {}).em || '';
  for (const e of env) for (const l of e.linhas || []) if (l.origem !== 'negado' && troca[chave(l)]) troca[chave(l)].qtd -= Number(l.qtd) || 0;
  const negados = ((dados.estoque || {}).negados || []).map(n => ({ ...n, qtd: n.qtd - env.filter(e => e.em > pubEm)
    .flatMap(e => e.linhas || []).filter(l => l.origem === 'negado' && l.item_id === n.item_id).reduce((a, l) => a + (Number(l.qtd) || 0), 0) })).filter(n => n.qtd > 0);
  const pend = Object.entries(troca).filter(([, g]) => g.qtd > 0);
  const lista = (gs) => gs.length ? gs.map(g => h('div', { class: 'campo' }, h('span', {}, g.nome, g.extra ? h('div', { class: 'sub' }, g.extra) : null), h('b', {}, String(g.qtd))))
    : h('p', { class: 'sub' }, 'Nada.');
  const enviar = () => {
    const forn = h('input', { type: 'text', placeholder: 'Nome do fornecedor' });
    const qs = [...pend.map(([k, g]) => ({ nome: g.nome, max: g.qtd, linha: { item_id: g.base.item_id || '', item_nome: g.base.item_nome || '', produto: g.base.produto || '', variante: g.base.variante || '', origem: 'troca' } })),
      ...negados.map(n => ({ nome: `${n.item_nome} (negado: ${(n.tentativas || []).join(', ')})`, max: n.qtd, linha: { item_id: n.item_id, item_nome: n.item_nome, origem: 'negado' } }))]
      .map(x => ({ ...x, inp: h('input', { type: 'tel', inputmode: 'numeric', placeholder: `até ${x.max}`, style: 'width:90px' }) }));
    const msg = h('p', { class: 'erro' });
    const bt = h('button', { class: 'enviar', onclick: async () => {
      const linhas = qs.map(x => ({ ...x.linha, qtd: parseInt(x.inp.value, 10) || 0, max: x.max })).filter(x => x.qtd > 0);
      if (!forn.value.trim()) { msg.textContent = 'Escreva o fornecedor.'; return; }
      if (!linhas.length) { msg.textContent = 'Coloque a quantidade de pelo menos um item.'; return; }
      if (linhas.some(x => x.qtd > x.max)) { msg.textContent = 'Quantidade maior do que tem para troca.'; return; }
      bt.disabled = true; bt.textContent = 'Enviando…';
      try {
        const id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const env1 = { id, fornecedor: forn.value.trim(), linhas: linhas.map(({ max, ...l }) => l) };
        const r = await post('envio_fornecedor', env1);
        (dados.envios = dados.envios || []).push({ ...env1, codigo: r.codigo, uid: id, em: new Date().toISOString() }); fechar2(); abrirEstoque();
      } catch (e) { msg.textContent = 'Não enviou (' + e.message + '). Tente de novo.'; bt.disabled = false; bt.textContent = 'Salvar envio'; }
    } }, 'Salvar envio');
    fechar(); const fechar2 = abrirModal(h('b', {}, '📦 Enviei ao fornecedor'), h('p', { class: 'sub' }, 'Um lançamento só para tudo o que foi nesta remessa. O código do envio aparece depois de salvar.'),
      forn, ...qs.map(x => h('div', { class: 'campo' }, h('span', {}, x.nome), x.inp)), msg, bt);
  };
  const fechar = abrirModal(h('b', {}, '📦 Estoque das devoluções'),
    h('h2', {}, 'Voltou ao estoque'), lista(Object.values(voltou)),
    h('h2', {}, 'Aguardando troca com fornecedor'), lista(pend.map(([, g]) => g)),
    negados.length ? [h('h2', {}, 'Negados pelo fornecedor (tentar outro)'), lista(negados.map(n => ({ nome: n.item_nome, qtd: n.qtd, extra: 'Já tentou: ' + (n.tentativas || []).join(', ') })))] : null,
    pend.length || negados.length ? h('button', { class: 'enviar', onclick: enviar }, 'Enviei ao fornecedor') : null,
    env.length ? [h('h2', {}, 'Enviados ao fornecedor'), ...[...env].reverse().slice(0, 10).map(e =>
      h('div', { class: 'aviso' }, h('b', {}, `${e.codigo || ''} ${e.fornecedor} · ${quando(e.em)}`), h('div', { class: 'sub' }, (e.linhas || []).map(l => `${l.qtd}× ${nome(l)}`).join(' · '))))] : null,
    h('p', { class: 'sub' }, 'Isto passa para a Central de Estoque todo dia às 22h.'));
}

const FILA = [['urgente', '⚠ Urgente'], ['prazo', 'Conferir no prazo'], ['procurar', '🔎 Procurar o pacote de novo'], ['caminho', 'A caminho — chegou? toque e confira'], ['vencida', 'Vencidas']];
function telaLista() {
  atual = null;
  const pend = dados.tickets.filter(t => (!respondida(t) && t.faixa !== 'respondida') || t.uid === saindo);
  const urgentes = pend.filter(t => aba(t) === 'conferir' && grupoDaFila(t) === 'urgente' && t.uid !== saindo);
  const conferir = pend.filter(t => t.faixa !== 'a_caminho');  // todas as abas menos A caminho
  const caminho = pend.filter(t => t.faixa === 'a_caminho');
  const feitas = [...dados.tickets.filter(t => respondida(t) && t.uid !== saindo).map(t => [dados.respostas[t.uid].em, t]),
    ...dados.nao_identificadas.map(n => [n.em, comoTicket(n)])].sort((a, b) => String(b[0]).localeCompare(String(a[0]))).map(x => x[1]);
  const daAba = id => conferir.filter(t => aba(t) === id);
  const visiveis = daAba('conferir').filter(t => filtro === 'todos' || ['procurar', 'vencida'].includes(grupoDaFila(t)) || (filtro === 'amanha' ? ['urgente', 'nao_localizada', 'amanha'].includes(t.faixa) : t.faixa !== 'depois'));
  const linha = t => cartao(t, { class: 'card' + (t.uid === saindo ? ' sai' : ''), 'data-uid': t.uid },
      () => t.ni ? (empilhar(), telaNi(t.ni)) : abrirTicket(t),
    h('div', {}, !t.ni && novidade(t.chegou_em) && !respondida(t) ? h('span', { class: 'ponto', title: 'chegou ontem' }) : null, h('b', {}, t.pedido), ...etiquetas(t),
      skuDe(t) ? h('div', { class: 'sku' }, skuDe(t)) : null, h('div', { class: 'sub' }, t.ni ? sobreNi(t.ni) : NOMES[t.plataforma]), t.ni ? null : fatal(t), !t.ni && naoChegouDeOutro(dados.respostas[t.uid]) ? h('div', { class: 'procurar' }, '🔎 ' + tagNaoChegouDeOutro(dados.respostas[t.uid]))
        : t.procurar && !respondida(t) ? h('div', { class: 'procurar' }, '🔎 Procurar o pacote de novo') : null, respondida(t) ? tagUni(t) : null,
      dados.perfil === 'admin' && !t.ni && respondida(t) ? h('div', { class: 'sub' }, 'por ' + nomeDoAutor(dados.respostas[t.uid])) : null, t.ni && t.ni.vinculado && t.ni.pedido ? h('div', { class: 'unificado' }, `🔗 Pacote sem ID vinculado · ${t.ni.rastreio ? 'rastreio ' + t.ni.rastreio : 'sem rastreio'}`) : null),
    t.ni ? h('span', { class: 'tag feito' }, t.ni.vinculado && t.ni.pedido ? '🔗 Vinculado' : '🔒 Sem ID')
      : respondida(t) ? h('span', { class: 'tag ' + situacao(dados.respostas[t.uid])[1] }, situacao(dados.respostas[t.uid])[0])
      : etiqueta(t));
  const f = (id, txt) => h('button', { class: filtro === id ? 'on' : 'sec', onclick: () => { filtro = id; telaLista(); } }, txt);
  const conta = id => id === 'respondidas' ? feitas.length : id === 'conferir' ? daAba('conferir').length : daAba(id).length;
  const abaBt = a => h('button', { class: (abaAtual === a.id ? 'on' : 'sec') + (a.id === 'respondidas' && saindo ? ' pulsa' : ''),
    onclick: () => { abaAtual = a.id; telaLista(); } }, `${a.nome} (${conta(a.id)})`);
  const AJUDA = {
    intactas: 'Pacote que nós enviamos e não foi entregue (motoboys, transportadora). Voltou? Confira sem abrir e mande ao estoque.',
    extraviadas: 'A plataforma não pagou o pacote perdido. Abra o chamado e anote o número.',
    antes: 'Devoluções de antes da central (até 03/12). Não contam como atraso. Se um desses pacotes aparecer, busque pelo pedido ou rastreio e confira normalmente.' };
  montar(
    h('div', { class: 'topo-acoes' }, h('button', { class: 'cor', onclick: () => { empilhar(); telaCor(); } }, '🔄 Enviado outra cor')),
    urgentes.length ? h('div', { class: 'card urgentes' }, h('b', {}, 'Urgentes: '), urgentes.map(t => t.pedido).join(', ')) : null,
    h('div', { class: 'topo-acoes' }, h('button', { onclick: () => { empilhar(); lidosDoPacote = []; telaPacote(); } }, '📦 Chegou pacote: ler ou digitar o código')),
    h('div', { class: 'filtros abas' }, ABAS.map(abaBt)),
    abaAtual === 'respondidas'
      ? h('div', { class: 'lista' }, feitas.length ? feitas.map(linha) : h('p', { class: 'sub' }, 'Nada respondido ainda.'))
      : abaAtual !== 'conferir'
      ? [h('p', { class: 'sub' }, AJUDA[abaAtual]), h('div', { class: 'lista' }, daAba(abaAtual).length ? daAba(abaAtual).map(linha) : h('p', { class: 'sub' }, 'Nada aqui.'))]
      : [h('div', { class: 'filtros' }, f('todos', 'Todos'), f('amanha', 'Hoje e amanhã'), f('semana', 'Esta semana')),
         h('div', { class: 'lista' }, visiveis.length || caminho.length ? FILA.map(([g, titulo]) => { const ts = g === 'caminho' ? caminho : visiveis.filter(t => grupoDaFila(t) === g); return ts.length ? [g === 'caminho' || caminho.length || visiveis.some(t => grupoDaFila(t) !== g) ? h('h2', {}, `${titulo} (${ts.length})`) : null, ...ts.map(linha)] : null; }) : h('p', { class: 'sub' }, 'Nada aqui.'))]);
  if (saindo) { saindo = null; setTimeout(() => { if (!atual) telaLista(); }, 700); }  // corre para Respondidas
  topo(true);
}

function rascunho(uid) {
  if (!RASCUNHOS.has(uid)) {
    let r = {}; try { r = JSON.parse(guardado('r:' + uid)) || {}; } catch (e) {}
    (r.arquivos || []).forEach(a => { if (a.estado === 'enviando' && !CAPTURAS.has(a.id)) a.estado = 'erro'; });
    RASCUNHOS.set(uid, r);
  }
  return RASCUNHOS.get(uid);
}
const salvarRascunho = uid => guardar('r:' + uid, JSON.stringify(RASCUNHOS.get(uid)));

const doEnvio = u => ({ voltou: u.voltou, marcacoes: u.marcacoes || {}, faltando: u.faltando || [], outro: u.outro || '', estoque: u.estoque || '', item_id: u.item_id || '', observacao: u.observacao || '' });
// Retificar (operador 09/12): sempre a partir da resposta guardada no servidor; nada muda nem é enviado até "Salvar a
// correção". Voltar descarta o que foi mexido e fecha o cadeado.
function retificar(t) {
  const o = dados.respostas[t.uid] || {};
  DESTRAVADOS.add(t.uid); RASCUNHOS.set(t.uid, {});
  if (o.nao_recebido || o.antes !== undefined) salvarRascunho(t.uid); else rascunhoDaResposta(t.uid, structuredClone(o));  // cópia: mexer no rascunho não muda a resposta na tela
  telaTicket(t);
}
function cancelarRetificar(t) {
  DESTRAVADOS.delete(t.uid); RASCUNHOS.set(t.uid, {}); salvarRascunho(t.uid);
  telaTravada(t); window.scrollTo(0, 0);
}
const retificando = t => respondida(t) && DESTRAVADOS.has(t.uid);
const voltarDoTicket = t => retificando(t) ? cancelarRetificar(t) : voltarLista();
function rascunhoDaResposta(uid, o) {
  const r = rascunho(uid);
  if (r.enviado_em || (r.arquivos || []).length) return r;
  Object.assign(r, { marcacoes: o.marcacoes || {}, faltando: o.faltando || [], outro: o.outro || '', estoque: o.estoque || '', item_id: o.item_id || '',
    observacao: o.observacao || '', ...(o.unidades ? { ...doEnvio(o.unidades[0]), extras: o.unidades.slice(1).map(doEnvio) } : {}), arquivos: (o.arquivos || []).map((id, i) => { const nome = (o.nomes || [])[i] || '';
      return { id: 's' + i, campo: campoDoNome(nome), tipo: /\.(webm|mp4|mov)$/i.test(nome) ? 'video/webm' : 'image/jpeg', estado: 'ok', file_id: id, nome }; }) });
  salvarRascunho(uid);
  return r;
}

// Envia um arquivo do rascunho; o item fica salvo desde o início ('enviando') e é atualizado pelo id.
async function subir(t, campo, cap, uid = t.uid) {
  const r = rascunho(uid);
  const item = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), campo, tipo: cap.tipo, estado: 'enviando' };
  (r.arquivos = r.arquivos || []).push(item); salvarRascunho(uid);
  CAPTURAS.set(item.id, { t, campo, cap, uid });
  await enviarCaptura(item.id);
}

async function enviarCaptura(id) {
  const { t, campo, cap, uid } = CAPTURAS.get(id);
  const item = (rascunho(uid).arquivos || []).find(a => a.id === id);
  const b64 = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(',')[1]); fr.readAsDataURL(cap.blob); });
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try { const j = await post('arquivo', { plataforma: t.plataforma, pedido: t.pedido, campo, tipo: cap.tipo, base64: b64 });
      Object.assign(item, { estado: 'ok', file_id: j.file_id, nome: j.nome }); CAPTURAS.delete(id); salvarRascunho(uid); return; }
    catch (e) { if (e.message === 'senha' || e.message === 'bloqueado') { salvarRascunho(uid); throw e; } }  // fica 'enviando' + captura guardada
  }
  item.estado = 'erro'; CAPTURAS.delete(id); salvarRascunho(uid);
}

function reenviarPendentes() { for (const id of [...CAPTURAS.keys()]) enviarCaptura(id).catch(() => {}); }

// "KMF4-C · 1 unidade" em todas as abas; respondida sem SKU: o SKU curto do item que o Renato disse (nunca o título do anúncio)
const skuDe = t => skuDaResposta(t, respondida(t) && t.sku_confirmar ? dados.respostas[t.uid] : null, dados.itens || []);
// Etiquetas (operador 11/12): de onde veio o pedido e, nos Flex, o desconto dos motoboys.
const etiquetas = t => [t.tag_canal ? h('span', { class: 'tag canal' }, t.tag_canal) : null, t.tag_desconto ? h('span', { class: 'tag desconto' }, t.tag_desconto) : null].filter(Boolean);
const cabecalho = t => h('div', { class: 'card' }, fatal(t), h('b', {}, `${t.pedido} · ${NOMES[t.plataforma]}`), ...etiquetas(t),
  h('div', { class: 'sku' }, skuDe(t)), (t.skus || []).length ? h('div', { class: 'sub' }, t.titulo ?? `${t.produto} ${t.variante || ''}`) : null,
  h('div', { style: 'margin-top:6px' }, etiqueta(t)));
const listaArquivos = nomes => nomes.length ? h('div', { class: 'thumbs' }, nomes.map(n => h('span', {}, `✓ ${NOMES_CAMPO[campoDoNome(n)] || ''} ${n}`)))
  : h('p', { class: 'sub' }, 'Sem arquivos.');

// Analisar resposta (operador 09/12, só admin): fotos e vídeo abrem aqui, sem passar pelo Drive nem abrir o cadeado.
const tagUni = t => { const x = tagUnificado(dados.respostas[t.uid]); return x ? h('div', { class: 'unificado' }, x) : null; };
const ehAdmin = () => dados.perfil === 'admin';
const MIDIA = new Map();  // file_id → { url, tipo } já baixado neste acesso
// Só foto e vídeo abrem na página (revisão 10/12): outro tipo de arquivo poderia rodar código com a senha do admin.
const tipoSeguro = t => /^(image\/(jpeg|png|webp|heic|heif)|video\/[a-z0-9.+-]+)$/i.test(t) ? t : 'application/octet-stream';
async function baixarMidia(id) {
  if (!MIDIA.has(id)) {
    const j = await post('ver_arquivo', { file_id: id });
    const bytes = Uint8Array.from(atob(j.base64), c => c.charCodeAt(0));
    MIDIA.set(id, { url: URL.createObjectURL(new Blob([bytes], { type: tipoSeguro(j.tipo) })), tipo: j.tipo });
  }
  return MIDIA.get(id);
}
function blocoMidia(id, nome) {
  const video = /\.(webm|mp4|mov|mkv|avi)$/i.test(nome), caixa = h('div', {});
  const abrir = async () => {
    caixa.replaceChildren(h('p', { class: 'sub' }, video ? 'abrindo o vídeo… (pode demorar)' : 'abrindo a foto…'));
    try {
      const m = await baixarMidia(id);
      caixa.replaceChildren(m.tipo.startsWith('video') ? h('video', { src: m.url, controls: '', playsinline: '', class: 'midia' })
        : h('img', { src: m.url, alt: nome, class: 'midia' }), h('a', { href: m.url, target: '_blank', class: 'sub' }, 'Abrir em tela cheia'));
    } catch (e) {
      if (e.message === 'senha' || e.message === 'bloqueado') return telaSenha('Sua senha venceu: entre de novo.');
      caixa.replaceChildren(h('p', { class: 'erro' }, 'Não abriu (' + e.message + ').'), h('button', { class: 'sec', onclick: abrir }, 'Tentar de novo'));
    }
  };
  if (video) caixa.append(h('button', { onclick: abrir }, '▶ Ver o vídeo')); else abrir();
  return h('div', { class: 'bloco-midia' }, h('b', {}, NOMES_CAMPO[campoDoNome(nome)] || 'Arquivo'), h('div', { class: 'sub' }, nome), caixa);
}
function cartaoMidia(ids, nomes, plataforma, pedido) {
  const pasta = h('span', { class: 'sub' }, ids.length ? 'procurando a pasta…' : '');
  if (ids.length) post('ver_pasta', { plataforma, pedido })
    .then(j => pasta.replaceWith(h('a', { href: j.url, target: '_blank', rel: 'noopener', class: 'abrir-pasta' }, '📁 Abrir a pasta no Drive')))
    .catch(() => { pasta.textContent = 'Pasta não encontrada no Drive.'; });
  return h('div', { class: 'card' }, h('b', {}, 'Fotos e vídeo'), ids.length ? ids.map((id, i) => blocoMidia(id, (nomes || [])[i] || `arquivo ${i + 1}`))
    : h('p', { class: 'sub' }, 'Sem arquivos.'), h('p', {}, pasta));
}
function telaAnalise(t) {
  atual = t.uid;
  const o = dados.respostas[t.uid] || {}, ids = o.arquivos || [];
  montar(
    h('button', { class: 'sec', onclick: () => telaTravada(t) }, '← Voltar'),
    cabecalho(t),
    h('div', { class: 'card' }, h('b', {}, 'O cliente disse'), h('p', {}, bonito(t.relato) || '—'),
      t.fotos_cliente ? h('p', { class: 'sub' }, 'Foto do cliente: ' + t.fotos_cliente) : null),
    h('div', { class: 'card' }, h('b', {}, `O Renato respondeu em ${quando(o.em)}`), linhasResposta(t, o)),
    o.unificado && o.em === o.unificado.em ? cartaoMidia(ids, o.nomes, 'nao_identificadas', o.unificado.id || '') : cartaoMidia(ids, o.nomes, t.plataforma, t.pedido));
  volta = () => telaTravada(t);
  window.scrollTo(0, 0);
}

// 📊 Dados (operador 09/12): só o admin recebe `dados.painel` do servidor.
let filtroDados = ['tudo', '', ''];
const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function telaDados() {
  atual = 'dados';
  const p = dados.painel, [qual, de, ate] = filtroDados;
  const voltar = h('button', { class: 'sec', onclick: () => voltarLista() }, '← Voltar');
  if (!p) return montar(voltar, h('div', { class: 'card' }, h('p', {}, 'Os dados ainda não chegaram. Tente de novo em até 15 minutos.')));
  const [ini, fim] = qual === 'datas' ? [de, ate] : periodo(qual);
  const r = resumoPainel(p.linhas, ini, fim, p.compras, p.custo_base), dia = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
  const bt = (id, txt) => h('button', { class: qual === id ? 'on' : 'sec', onclick: () => { filtroDados = [id, de, ate]; telaDados(); } }, txt);
  const data = (i, v) => h('input', { type: 'date', value: v, min: p.desde, 'aria-label': i === 1 ? 'De' : 'Até', onchange: e => { filtroDados[i] = e.target.value; telaDados(); } });
  // competência (operador 14/12): a linha fica no mês da devolução; o que foi gravado/corrigido depois leva a etiqueta
  const marcasData = l => [l.corrigido_em && `corrigido em ${dia(l.corrigido_em)}`, !l.corrigido_em && l.lancado_em && `lançado em ${dia(l.lancado_em)}`].filter(Boolean);
  const lista = ls => [...ls].sort((a, b) => String(b.data).localeCompare(String(a.data))).map(l => h('div', { class: 'aviso' },
    h('div', { class: 'linha' }, h('span', {}, h('b', {}, l.pedido), l.antesDaTriagem ? h('span', { class: 'tag desconto' }, 'antes da triagem') : null,
      ...marcasData(l).map(x => h('span', { class: 'tag desconto' }, x))),
      h('b', {}, l.valor == null ? 'sem valor' : reais((l.valor || 0) + (l.taxa || 0) + (l.taxa_venda || 0)))),
    h('div', { class: 'sub' }, [dia(l.data), NOMES[l.loja], (l.qtd > 1 ? l.qtd + '× ' : '') + (l.produto || 'produto não identificado')].filter(Boolean).join(' · ')),
    l.detalhe ? h('div', { class: 'sub' }, l.detalhe + (l.confirmado === false ? ' · ' + porQueFalta(l) : l.confirmado ? ' · confirmado' : '')) : null,
    l.taxa || l.taxa_venda ? h('div', { class: 'sub' }, [l.valor ? `Produto ${reais(l.valor)}` : '',
      l.taxa ? `Prejuízo da devolução ${reais(l.taxa)}` + (l.frete ? `: frete ${reais(l.frete)} · taxas ${reais(Math.max(0, l.taxa - l.frete))}` : '') : '',
      l.taxa_venda ? `Taxas da venda ${reais(l.taxa_venda)}` : ''].filter(Boolean).join(' · ')) : null,
    l.lucro != null && l.card === 'compensacao' ? h('div', { class: 'sub' }, `Venda compensada ${reais(l.lucro)}${l.frete ? ` · Frete ${reais(l.frete)}` : ''}${l.mercadoria ? ` · Mercadoria ${reais(l.mercadoria)} (vai para o estoque)` : ''}`) : null,
    l.recebido != null && l.custo && l.mercadoriaCusto == null ? h('div', { class: 'sub' }, `Ficou na conta ${reais(l.recebido)} · produto não identificado: falta o custo da mercadoria`) : null,
    l.recebido != null && l.custo && l.mercadoriaCusto != null ? h('div', { class: 'sub' }, `Ficou na conta ${reais(l.recebido)} − mercadoria ${l.unidades} un. pelo custo ${reais(l.mercadoriaCusto)} − taxas ${reais((l.taxa || 0) + (l.taxa_venda || 0))} = resultado ${reais(l.resultado)} · erro de despacho: ${l.erro_despacho || 'não marcado'}`) : null,
    l.flexFrete ? h('div', { class: 'sub' }, `Frete Flex pago que não rendeu ${reais(l.flexFrete)} (informativo, fora do total)`) : null,
    l.link ? h('a', { href: l.link, target: '_blank', rel: 'noopener', class: 'sub' }, 'Ver o pedido na loja ↗') : null));
  const bloco = (titulo, valor, linhas, sub, cor = '') => h('details', { class: 'card dado ' + cor }, h('summary', {}, h('span', {}, titulo, sub ? h('div', { class: 'sub' }, sub) : null), h('b', {}, reais(valor))),
    linhas.length ? lista(linhas) : h('p', { class: 'sub' }, 'Nada aqui.'));
  const porQueFalta = l => /motoboys/i.test(l.detalhe || '') ? (/frete/i.test(l.detalhe || '') ? 'a receber: o frete entra quando a equipe creditar na fatura' : 'a receber: entra quando o desconto aparecer na fatura dos motoboys')
    : /disputa/i.test(l.detalhe || '') ? 'a receber: entra quando a plataforma creditar o valor' : 'a receber';
  const PAGOU = { 'SHP-COLETA': 'Shopee pagou (coleta)', 'SHP-FLEX': 'Motoboys pagaram (Shopee Flex)', 'SHP-TURBO': 'Shopee pagou (Turbo)', ML: 'Mercado Livre pagou (coleta)',
    'ML-FLEX': 'Motoboys pagaram (Mercado Livre Flex)', 'ML-FULL': 'Mercado Livre pagou (Full)', 'TTK-COLETA': 'TikTok pagou', 'KWAI-COLETA': 'Kwai pagou' };
  const ROTULO = { shopee: 'Shopee', tiktok: 'TikTok', mercadolivre: 'Mercado Livre', kwai: 'Kwai', 'SHP-COLETA': 'Shopee coleta', 'SHP-FLEX': 'Shopee Flex (motoboys)',
    'SHP-TURBO': 'Shopee Turbo', ML: 'Mercado Livre coleta', 'ML-FLEX': 'Mercado Livre Flex (motoboys)', 'ML-FULL': 'Mercado Livre Full', 'TTK-COLETA': 'TikTok coleta', 'KWAI-COLETA': 'Kwai coleta' };
  const CANAIS = ['SHP-COLETA', 'SHP-FLEX', 'SHP-TURBO', 'ML', 'ML-FLEX', 'ML-FULL', 'TTK-COLETA', 'KWAI-COLETA'];
  const comDados = g => [...CANAIS.filter(k => g[k]), ...Object.keys(g).filter(k => !CANAIS.includes(k))];
  const porGrupo = (titulo, g, ordem, cor, total, nota, nomes = ROTULO) => h('div', { class: 'card ' + (cor || '') }, h('div', { class: 'linha' }, h('b', {}, titulo), total != null ? h('b', {}, reais(total)) : null),
    nota ? h('div', { class: 'sub' }, nota) : null,
    ...ordem.map(k => h('details', { class: 'grp' }, h('summary', {}, h('span', {}, `${nomes[k] || ROTULO[k] || k} (${(g[k] || { linhas: [] }).linhas.length})`), h('b', {}, reais((g[k] || {}).total || 0))),
      (g[k] || { linhas: [] }).linhas.length ? lista(g[k].linhas) : h('p', { class: 'sub' }, 'Nada aqui.'))));
  const r2c = v => Math.round(v * 100) / 100;
  const tagsDe = (...t) => t.filter(Boolean).map(x => h('span', { class: 'tag desconto' }, x));
  const cab = (l, valor, ...tags) => h('div', { class: 'linha' }, h('span', {}, h('b', {}, l.pedido), ...tagsDe(...tags)), h('b', {}, valor));
  const desc = l => h('div', { class: 'sub' }, [dia(l.data), ROTULO[l.canal] || NOMES[l.loja], (l.qtd > 1 ? l.qtd + '× ' : '') + (l.produto || 'produto não identificado')].filter(Boolean).join(' · '));
  const item = (rot, v) => h('div', { class: 'linha sub' }, h('span', {}, rot), h('span', {}, v));
  const link = l => l.link ? h('a', { href: l.link, target: '_blank', rel: 'noopener', class: 'sub' }, 'Ver o pedido na loja ↗') : null;
  // Um pedido de prejuízo (operador 11/12): mercadoria voltou? · mercadoria · frete · taxas · total, um embaixo do outro
  const linhaPrej = l => {
    const semDev = l.custo && l.recebido != null, voltou = !l.custo, taxas = r2c((l.taxa || 0) + (l.taxa_venda || 0) - (l.frete || 0));
    const total = (l.valor || 0) + (l.taxa || 0) + (l.taxa_venda || 0);
    return h('div', { class: 'aviso' }, cab(l, '', semDev && 'reembolso sem devolução', l.antesDaTriagem && 'antes da triagem', l.frete_flex_fatura && 'frete já pago na fatura Flex', ...marcasData(l)), desc(l),
      item('Mercadoria voltou?', voltou ? 'Sim' : 'Não'),
      !voltou ? item('Prejuízo da mercadoria (custo)', l.valor == null ? 'falta o custo' : reais(l.valor)) : null,
      l.recebido ? item('Ficou na conta (já descontado)', reais(l.recebido)) : null,
      item('Prejuízo do frete', reais(l.frete || 0)), item('Prejuízo das taxas', reais(Math.max(0, taxas))),
      h('div', { class: 'linha' }, h('b', {}, 'Prejuízo total do pedido'), h('b', {}, l.valor == null ? 'falta o custo' : reais(total))),
      l.erro_despacho && l.erro_despacho !== 'não marcado' ? item('Erro de despacho', l.erro_despacho) : null,
      !semDev && !voltou && l.detalhe ? h('div', { class: 'sub' }, l.detalhe) : null, flexInfo(l), link(l));
  };
  const linhaPendente = x => h('div', { class: 'aviso' }, h('div', { class: 'linha' }, h('span', {}, h('b', {}, x.pedido), ...tagsDe('devolução pendente')), h('b', {}, 'pendente')),
    h('div', { class: 'sub' }, 'O Renato conferiu e a peça já está no estoque; falta a loja fechar' + (x.situacao ? ': ' + x.situacao : '')));
  const linhaComp = l => h('div', { class: 'aviso' }, cab(l, reais(l.valor || 0), l.confirmado === false && 'a receber'), desc(l),
    l.lucro != null ? item('Venda compensada', reais(l.lucro)) : null, l.frete ? item('Frete', reais(l.frete)) : null,
    l.mercadoria ? item('Mercadoria perdida (vai para o estoque, pelo custo)', reais(l.mercadoria)) : null,
    h('div', { class: 'sub' }, (l.detalhe || '').split(' — ')[0] + (l.confirmado === false ? ' · ' + porQueFalta(l) : '')), link(l));
  const linhaEstoque = l => h('div', { class: 'aviso' }, cab(l, l.valor == null ? 'sem valor' : reais(l.valor)), desc(l), l.flexFrete ? h('div', { class: 'sub' }, `Frete Flex pago que não rendeu ${reais(l.flexFrete)} (informativo)`) : null);
  // Quadro (operador 11/12): linhas que abrem os pedidos, informações e o total embaixo
  const quadro = (titulo, grupos, infos, rotTotal, total, cor) => h('div', { class: 'card quadro ' + (cor || '') }, h('b', {}, titulo),
    ...grupos.map(g => g.secao ? h('div', { class: 'secao-q' }, g.secao) : h('details', { class: 'grp' + (g.fora ? ' fora' : '') }, h('summary', {}, h('span', {}, `${g.nome} (${g.linhas.length})`), h('b', {}, reais(g.valor || 0))),
      g.linhas.length ? g.linhas : h('p', { class: 'sub' }, 'Nada aqui.'))),
    ...infos.filter(Boolean).map(([a, b]) => h('div', { class: 'linha sub' }, h('span', {}, a), h('span', {}, b))),
    h('div', { class: 'linha total' }, h('b', {}, rotTotal), h('b', {}, reais(total))));
  const flexInfo = l => l.flexFrete ? item('Frete Flex pago que não rendeu (informativo, fora do total)', reais(l.flexFrete)) : null;
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = m => /^\d{4}-\d{2}$/.test(m) ? `${MES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}` : m;
  const linhaFlex = l => h('div', { class: 'aviso' }, cab(l, reais(l.valor || 0), l.ja_no_prejuizo && 'já no prejuízo absorvido'), desc(l),
    l.detalhe ? h('div', { class: 'sub' }, l.detalhe) : null);
  const quadroFlex = f => h('div', { class: 'card quadro laranja' }, h('b', {}, 'Prejuízo absorvido Flex'),
    h('div', { class: 'sub' }, 'Frete pago aos motoboys (R$ 8 Shopee, R$ 11 Mercado Livre) em pedido do Flex que foi entregue e depois devolvido: o frete que não rendeu. '
      + 'Só um recorte informativo: o financeiro já lança o gasto total do Flex no mês, então este valor NÃO soma no prejuízo absorvido nem no resultado.'),
    ...(f.meses.length ? f.meses.map(m => h('details', { class: 'grp' }, h('summary', {}, h('span', {}, `${nomeMes(m.mes)} (${m.linhas.length})`), h('b', {}, reais(m.total))),
      m.semanas.map(s => h('details', { class: 'grp' }, h('summary', {}, h('span', {}, `Semana de ${dia(s.ini)} (${s.linhas.length})`), h('b', {}, reais(s.total))), s.linhas.map(linhaFlex)))))
      : [h('p', { class: 'sub' }, 'Nada no período.')]),
    h('div', { class: 'linha total' }, h('b', {}, 'Frete Flex que não rendeu no período'), h('b', {}, reais(f.total))),
    h('div', { class: 'secao-q' }, 'A receber dos motoboys (só evidência, sem abater)'),
    ...[['Compensações de crédito (desconto na fatura)', f.aReceber.compensacoes, linhaComp],
      ['Fretes a creditar (frete pago na fatura de pedido que não saiu)', f.aReceber.fretes, linhaFlex]].map(([t, g, fn]) =>
      h('details', { class: 'grp fora' }, h('summary', {}, h('span', {}, `${t} (${g.linhas.length})`), h('b', {}, reais(g.total))), g.linhas.length ? g.linhas.map(fn) : h('p', { class: 'sub' }, 'Nada aqui.'))),
    h('div', { class: 'linha sub' }, h('span', {}, 'Os ativos em trânsito com os motoboys estão mais abaixo. Um pedido aparece num lugar só. Quando o cliente recebeu, usou e devolveu, e nós pagamos o Flex, não há crédito: é só prejuízo.')));
  const pecas = c => `${c.pecas} ${c.pecas === 1 ? 'peça' : 'peças'}${c.semValor ? ` · ${c.semValor} sem valor (produto a identificar)` : ''}`;
  montar(voltar, h('h2', {}, '📊 Dados'),
    h('div', { class: 'filtros' }, bt('semana', 'Semana'), bt('mes', 'Mês'), bt('mes_passado', 'Mês passado'), bt('tudo', 'Tudo (desde ' + dia(p.desde) + ')'), bt('datas', 'Datas')),
    qual === 'datas' ? h('div', { class: 'campo' }, data(1, de), data(2, ate)) : null,
    h('h2', {}, 'Créditos e débitos'),
    quadro('Prejuízos absorvidos', ['shopee', 'tiktok', 'mercadolivre'].map(k => ({ nome: NOMES[k], linhas: [...((r.prejuizo.grupos[k] || {}).linhas || []).map(linhaPrej),
        ...(p.esperando_loja || []).filter(x => x.loja === k).map(linhaPendente)], valor: (r.prejuizo.grupos[k] || {}).total || 0 })),
      [r.prejuizo.semDevolucao.linhas.length ? ['Dos quais, reembolsos sem devolução', reais(r.prejuizo.semDevolucao.total)] : null,
       (p.esperando_loja || []).length ? ['Taxa de devolução pendente (a loja ainda não fechou)', `${p.esperando_loja.length} pedidos`] : null],
      'Prejuízo absorvido total', r.prejuizo.total, 'ruim'),
    // Prejuízo absorvido Flex (operador 14/12): o frete Flex dos pedidos entregues e devolvidos, por mês e semana. Só um recorte
    quadroFlex(r.prejuizoFlex),
    quadro('Compensações em crédito', [...comDados(r.compensacao.grupos).map(k => ({ nome: PAGOU[k] || k, linhas: r.compensacao.grupos[k].linhas.map(linhaComp), valor: r.compensacao.grupos[k].total })),
        r.compensacao.aReceber.length ? { nome: 'A receber (ainda não confirmado)', linhas: r.compensacao.aReceber.map(linhaComp), valor: r.compensacao.aConfirmar, fora: true } : null].filter(Boolean),
      [], 'Compensação creditada', r.compensacao.confirmada, 'bom'),
    h('div', { class: 'card dado ' + (r.balanco < 0 ? 'ruim' : 'bom') }, h('div', { class: 'linha' },
      h('span', {}, 'Resultado das devoluções no período', h('div', { class: 'sub' }, 'Compensação creditada menos o prejuízo absorvido no período')), h('b', {}, reais(r.balanco)))),
    bloco('Devoluções sem custo', 0, r.semCusto.linhas, `${r.semCusto.linhas.length} devoluções em que a loja não cobrou nada`),
    h('h2', {}, 'Mercadoria (CMV: custo da mercadoria vendida)'),
    quadro('CMV recuperado', [
        { secao: 'Voltou ao estoque' },
        ...comDados(r.estoque.grupos).map(k => ({ nome: ROTULO[k] || k, linhas: r.estoque.grupos[k].linhas.map(linhaEstoque), valor: r.estoque.grupos[k].total })),
        { secao: 'Compensação de mercadorias perdidas' },
        ...comDados(r.compensacaoFlex.grupos).map(k => ({ nome: PAGOU[k] || k, linhas: r.compensacaoFlex.grupos[k].linhas.map(linhaComp), valor: r.compensacaoFlex.grupos[k].total }))],
      [], 'Total de CMV recuperado', r2c(r.estoque.total + r.compensacaoFlex.total), 'verde'),
    // Ativos em trânsito (operador 12/12): mercadoria parada fora de casa, pelo custo; tudo isso tem de ser cobrado para voltar a girar
    h('h2', {}, 'Ativos em trânsito (a recuperar)'),
    bloco('Clientes devolvendo', r.cliente.total, r.cliente.linhas, pecas(r.cliente), 'laranja'),
    bloco('Esperando troca do fornecedor', r.troca.total, r.troca.linhas, pecas(r.troca), 'bom'),
    bloco('Com os motoboys, a devolver', r.motoboy.total, r.motoboy.linhas, pecas(r.motoboy), 'bom'),
    bloco('Com as plataformas, a devolver', r.plataforma.total, r.plataforma.linhas, pecas(r.plataforma), 'bom'),
    h('div', { class: 'card dado bom' }, h('div', { class: 'linha' }, h('span', {}, h('b', {}, 'Total de ativos a recuperar'), h('div', { class: 'sub' }, 'Correr atrás para voltar ao estoque ou virar crédito')),
      h('b', {}, reais(r2c(r.cliente.total + r.troca.total + r.motoboy.total + r.plataforma.total))))),
    bloco('Antes da triagem (não conferido)', r.antesTriagem.total, r.antesTriagem.linhas, 'Custo da loja antes de 04/12 em pedido que a gente não conferiu. Fora do resultado.'),
    h('p', { class: 'sub' }, `Atualizado em ${quando(p.em)}. Toque em um card para ver os pedidos.`));
}

// Respondida: cadeado; o Renato vê como respondeu e pode retificar (operador 03/12).
const NAO_NOSSO = { item_id: '', item_nome: 'Não é o nosso produto' };
const simNao = v => v === 'sim' ? 'Sim' : v === 'nao' ? 'Não' : '—';
const arquivosResposta = (t, o) => o.nao_recebido || ['ida', 'extravio'].includes(t.grupo) ? null : [h('p', { class: 'sub' }, 'Fotos e vídeo enviados'),
  (o.nomes || []).length ? listaArquivos(o.nomes) : h('p', {}, `${(o.arquivos || []).length} arquivo(s)`)];
function linhasResposta(t, o) {
  if ((o.unidades || []).length > 1) return o.unidades.map((u, i) => [h('h2', {}, rotuloProduto(t, i)), u.voltou === 'nao' ? h('p', {}, 'Não voltou.') : linhasResposta(produtoDe(t, i), u)]);
  const m = o.marcacoes || {}, sn = simNao;
  if (o.antes !== undefined) return [  // veio da não identificada: só o que o Renato registrou lá
    h('p', {}, `Destino: ${o.estoque === 'sim' ? 'Volta ao estoque' : 'Troca com fornecedor'}`), o.item_nome ? h('p', {}, `Produto: ${o.quantidade || 1}× ${o.item_nome}`) : null,
    o.observacao ? h('p', {}, o.observacao) : null];
  return o.nao_recebido ? h('p', {}, 'Resposta: este pacote NÃO chegou ao galpão.') : ['ida', 'extravio'].includes(t.grupo) ? [
        ...perguntas(t.grupo).map(p => h('p', {}, `${p.texto} ${sn(m[p.id])}`)),
        t.grupo === 'ida' && m.chegou === 'sim' ? h('p', {}, `Destino: ${o.estoque === 'sim' ? 'Volta ao estoque' : 'Troca com fornecedor'}`) : null,
        o.item_nome ? h('p', {}, `Item do estoque: ${o.item_nome}`) : null,
        o.observacao ? h('p', { class: 'sub' }, (t.grupo === 'extravio' ? 'Chamado: ' : 'Obs.: ') + o.observacao) : null] : [
        m.nosso ? h('p', {}, `É o nosso produto? ${sn(m.nosso)}`) : null,
        ...(m.nosso === 'nao' ? [m.nosso_obs ? h('p', {}, 'O que voltou: ' + bonito(m.nosso_obs)) : null, h('p', {}, 'Destino: nenhum (não é o nosso produto)')] : [
        (o.faltando || []).length || o.outro ? h('p', {}, 'Faltou: ' + [...(o.faltando || []), o.outro].filter(Boolean).map(bonito).join(', ')) : h('p', {}, 'Faltou: nada'),
        ...perguntas(t.grupo, t.inspecao, o).filter(p => !PERGUNTAS_DA_CAIXA.includes(p.id) || m[p.id]).map(p => h('p', {}, `${p.texto} ${sn(m[p.id])}${(m[p.id + '_opc'] || []).length ? ' · ' + m[p.id + '_opc'].map(bonito).join(', ') : ''}${m[p.id + '_obs'] ? ' · ' + m[p.id + '_obs'] : ''}`)),
        h('p', {}, `Destino: ${o.estoque === 'sim' ? 'Volta ao estoque' : o.estoque === 'nao' ? 'Troca com fornecedor' : '—'}`),
        o.item_nome ? h('p', {}, `Item do estoque: ${o.item_nome}`) : null]), o.observacao ? h('p', { class: 'sub' }, 'Obs.: ' + o.observacao) : null];
}
function telaTravada(t) {
  atual = t.uid;
  const o = dados.respostas[t.uid] || {};
  montar(
    h('button', { class: 'sec', onclick: () => voltarLista() }, '← Voltar'),
    cabecalho(t),
    h('div', { class: 'card travada' }, h('div', { class: 'cadeado' }, '🔒'), h('b', {}, `Respondida em ${quando(o.em)}`), tagUni(t), o.antes && o.antes.nao_recebido ? h('p', { class: 'sub' }, `Antes: em ${quando(o.antes.em)}, marcado como não chegou.`) : null,
      arquivosResposta(t, o), linhasResposta(t, o)),
    ehAdmin() ? h('button', { class: 'enviar', onclick: () => telaAnalise(t) }, '🔎 Analisar resposta') : null,
    ehAdmin() && o.unificado ? h('button', { class: 'sec enviar', onclick: () => { telaNi(o.unificado); volta = () => telaTravada(t); } }, '🔗 Ver ou corrigir a unificação') : null,
    h('button', { class: 'sec enviar', onclick: () => retificar(t) },
      '🔓 Retificar (abrir o cadeado)'));
}

// Venda sem SKU (operador 09/12): o que o Renato confirmou fica no rascunho (`confirma` = lista de produtos). Ao retificar, confirma de novo.
function comSku(t) {
  if (!t.sku_confirmar) return t;
  t = t.sku_base || t;
  return aplicarSku(t, rascunho(t.uid).confirma, dados.itens || []);
}
const SEM_SKU = 'Confirme qual é o produto e quantas unidades.';
function cartaoSku(t, de_novo) {
  if (!t.sku_confirmar) return null;
  const r = rascunho(t.uid), s = t.sku_confirmar, guardar1 = () => salvarRascunho(t.uid);
  const confirmar = lista => { r.confirma = lista; r.escolher = false; delete r.item_id; r.extras = []; guardar1(); de_novo(); window.scrollTo(0, 0); };
  if (t.sku_ok) return h('div', { class: 'card' }, h('b', {}, '✅ ' + skuDaVenda(t)), h('p', { class: 'sub' }, t.pendencia
      ? 'Responda a ficha e envie. Este pacote vai para o administrador decidir.' : 'Produto confirmado por você.'),
    h('button', { class: 'sec', onclick: () => { r.linhasSku = r.confirma.map(x => ({ ...x, sug: undefined })); r.confirma = null; r.escolher = true; guardar1(); de_novo(); } }, 'Trocar produto ou quantidade'));
  if (s.sku && !r.escolher) return h('div', { class: 'card urgentes' }, h('b', {}, '❓ Confirme o produto'), h('p', { class: 'sub' }, 'O sistema não tem certeza. Olhe o produto antes de confirmar.'),
    h('p', {}, 'Sugestão: ', h('b', {}, skuDaVenda({ skus: [s] }))),
    h('button', { class: 'enviar', onclick: () => confirmar([{ item_id: s.item_id, un: s.un, sug: true }]) }, '✓ Sim, é esse'),
    h('button', { class: 'sec enviar', onclick: () => { r.escolher = true; guardar1(); de_novo(); } }, 'Não, escolher outro'));
  // Um produto por bloco; "Adicionar mais um produto" quando o pacote trouxe coisas diferentes.
  const ls = r.linhasSku = (r.linhasSku || []).length ? r.linhasSku : [{}];
  const caixa = h('div', {}), msg = h('p', { class: 'erro' });
  const desenhar = () => { msg.textContent = ''; caixa.replaceChildren(...ls.map((l, i) => {
    const sel = seletorItem(); sel.value = l.item_id || '';
    sel.onchange = () => { l.item_id = sel.value; guardar1(); desenhar(); };
    return h('div', { class: 'bloco-sku' }, ls.length > 1 ? h('div', { class: 'linha-sku' }, h('b', {}, `Produto ${i + 1}`), h('button', { class: 'sec', onclick: () => { ls.splice(i, 1); guardar1(); desenhar(); } }, 'Tirar')) : null, sel,
      l.item_id === ITEM_OUTRO ? h('input', { type: 'text', maxlength: '60', placeholder: 'Modelo do produto (ex.: Controle 360 preto)', value: l.modelo || '', oninput: e => { l.modelo = e.target.value; guardar1(); } }) : null,
      h('p', { class: 'sub' }, 'Quantas unidades desse produto?'), h('input', { type: 'tel', inputmode: 'numeric', maxlength: '2', placeholder: 'Unidades', value: l.un ?? '', oninput: e => { l.un = e.target.value; guardar1(); } }));
  })); };
  desenhar();
  return h('div', { class: 'card urgentes' }, h('b', {}, '❓ Qual produto voltou?'), caixa,
    h('button', { class: 'sec enviar', onclick: () => { ls.push({}); guardar1(); desenhar(); } }, '➕ Adicionar mais um produto'), msg,
    h('button', { class: 'enviar', onclick: () => { const f = faltaNaLista(ls); if (f) { msg.textContent = f; return; } confirmar(ls.map(x => ({ ...x }))); } }, '✓ Confirmar'));
}

function telaTicket(t, erro = '') {
  if (respondida(t) && !DESTRAVADOS.has(t.uid)) return telaTravada(t);
  t = comSku(t);
  if (['ida', 'extravio'].includes(t.grupo)) return telaSimples(t, erro);
  atual = t.uid;
  const r = rascunho(t.uid);
  const salvar = () => salvarRascunho(t.uid);
  const arqs = c => (r.arquivos || []).filter(a => a.campo === c);
  const sn = (obj, chave, redesenhar) => h('div', { class: 'sn' }, ...['sim', 'nao'].map(v =>
    h('button', { class: obj[chave] === v ? 'on' : 'sec', onclick: () => { obj[chave] = v; salvar(); redesenhar(); } }, v === 'sim' ? 'Sim' : 'Não')));
  const de_novo = () => telaTicket(t);
  const concluir = payload => { dados.respostas[t.uid] = { ...payload, por: dados.perfil || 'renato', em: new Date().toISOString() };
    if (!dados.respondidos.includes(t.uid)) dados.respondidos.push(t.uid);
    DESTRAVADOS.delete(t.uid); saindo = t.uid; voltarLista(); };
  const nUn = unidadesDe(t);
  r.extras = (r.extras || []).slice(0, nUn - 1); while (r.extras.length < nUn - 1) r.extras.push({});
  const us = [r, ...r.extras];  // produto 1 = o próprio rascunho; os outros em extras
  for (const u of us) { u.marcacoes = u.marcacoes || {}; u.faltando = u.faltando || [];
    if (u !== r) for (const k of PACOTE) { if (r.marcacoes[k] === undefined) delete u.marcacoes[k]; else u.marcacoes[k] = r.marcacoes[k]; } }
  const campoFoto = c => h('div', { class: 'campo' }, h('div', {}, h('b', {}, c.texto), c.dica ? h('div', { class: 'sub' }, c.dica) : null,
      h('div', { class: 'thumbs' }, arqs(c.id).map(a => h('span', {}, a.estado === 'ok' ? '✓ ' + a.nome : a.estado === 'erro' ? '✗ Falhou (toque para refazer)' : '… Enviando')))),
    h('button', { onclick: async () => { const cap = await camera(c.modo); if (!cap) return;
      r.arquivos = trocarNoCampo(r.arquivos, c.id, t.plataforma);  // Shopee: uma prova por campo; a nova troca a anterior (14/12)
      const p = subir(t, c.id, cap); de_novo();
      try { await p; } catch (e) { return telaSenha('Senha do dia mudou: digite a nova. Nada se perdeu: o arquivo é reenviado ao entrar.'); }
      if (atual === t.uid && !document.querySelector('.cam')) de_novo(); } }, '📷'));
  // Uma unidade: o que faltou + conferência + destino (operador 09/12: kit de 2 = Produto 1 e Produto 2).
  const cartoes = (u, i) => cartoesDe(u, i, produtoDe(t, i));
  const cartoesDe = (u, i, p1) => [
    nUn > 1 ? h('div', { class: 'card unidade' }, h('b', {}, `${rotuloProduto(t, i)} (${i + 1} de ${nUn})`),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', ...(u.voltou === 'nao' ? { checked: '' } : {}),
        onchange: e => { u.voltou = e.target.checked ? 'nao' : 'sim'; salvar(); de_novo(); } }), 'Este produto NÃO voltou no pacote')) : null,
    ...(u.voltou === 'nao' && nUn > 1 ? [] : [
    // Operador 09/12: em todo ticket. Não é o nosso → nem estoque nem troca; só o que voltou.
    h('div', { class: 'card' }, h('div', { class: 'campo', style: 'border-top:0' }, h('b', {}, 'O que voltou é o nosso produto?'), sn(u.marcacoes, 'nosso', de_novo)),
      u.marcacoes.nosso === 'nao' ? [h('p', { class: 'erro' }, 'Não vai para o estoque nem para troca.'),
        h('textarea', { rows: '2', placeholder: 'O que voltou no lugar? (opcional)', oninput: e => { u.marcacoes.nosso_obs = e.target.value; salvar(); } }, u.marcacoes.nosso_obs || '')] : null),
    ...(u.marcacoes.nosso === 'nao' ? [] : [
    h('div', { class: 'card' }, h('b', {}, 'O que faltou?'), h('p', { class: 'sub' }, 'Marque tudo o que NÃO voltou.'),
      ...(p1.kit || []).map(item => { const tem = entradaFalta(item, u.faltando), par = (p1.kit_pares || []).includes(item) ? opcoesPar(item) : null;
        const trocar = novo => { u.faltando = [...u.faltando.filter(x => x !== tem), ...(novo ? [novo] : [])]; salvar(); de_novo(); };
        return h('div', {}, h('label', { class: 'chk' },
          h('input', { type: 'checkbox', ...(tem ? { checked: '' } : {}), onchange: e => trocar(e.target.checked ? item : null) }), bonito(item)),
          par && tem ? h('div', { class: 'sn', style: 'margin:0 0 8px 28px' }, ...[[par.um, 'Só um voltou'], [par.nenhum, 'Nenhum voltou']].map(([v, txt]) =>
            h('button', { class: tem === v ? 'on' : 'sec', onclick: () => trocar(v) }, txt))) : null); }),
      h('input', { type: 'text', placeholder: (p1.kit || []).length ? 'Outro item que faltou' : 'Escreva o que faltou', value: u.outro || '',
        oninput: e => { u.outro = e.target.value; salvar(); } })),
    h('div', { class: 'card' }, h('b', {}, 'Como está o produto?'), h('p', { class: 'sub' }, 'Responda Sim ou Não em cada pergunta.'), ...perguntas(t.grupo, p1.inspecao, u, p1.kit).filter(p => !i || !PACOTE.includes(p.id)).map(p => h('div', { class: 'campo' }, p.texto, sn(u.marcacoes, p.id, de_novo),
        // inspeção marcada "sim": observação opcional (ex.: porta USB torta), operador 04/12
        // teste com "Não" (operador 14/12): abre o formulário do defeito, como a inspeção com "Sim"
        abreDetalhe(p, u.marcacoes[p.id]) ? h('div', { class: 'opcoes' }, (p.opcoes || []).length ? h('p', { class: 'sub' }, p.defeito ? 'Qual é o defeito? Marque:' : 'Marque o que encontrou:') : null,
          ...(p.opcoes || []).map(o => h('label', { class: 'chk' }, h('input', { type: 'checkbox', ...((u.marcacoes[p.id + '_opc'] || []).includes(o) ? { checked: '' } : {}),
            onchange: e => { const a = u.marcacoes[p.id + '_opc'] || []; u.marcacoes[p.id + '_opc'] = e.target.checked ? [...a, o] : a.filter(x => x !== o); salvar(); } }), bonito(o))),
          h('input', { type: 'text', placeholder: 'Observação (opcional)', value: u.marcacoes[p.id + '_obs'] || '',
            oninput: e => { u.marcacoes[p.id + '_obs'] = e.target.value; salvar(); } })) : null)),
      h('div', { class: 'campo' }, h('b', {}, 'Para onde vai?'), h('div', { class: 'sn' }, ...[['sim', 'Volta ao estoque'], ['nao', 'Troca com fornecedor']].map(([v, txt]) =>
        h('button', { class: u.estoque === v ? 'on' : 'sec', onclick: () => { u.estoque = v; salvar(); de_novo(); } }, txt)))),
      campoItem(p1, u, salvar),
      h('textarea', { rows: '2', placeholder: 'Observação (opcional)', oninput: e => { u.observacao = e.target.value; salvar(); } }, u.observacao || ''))])])];
  const naoChegou = h('button', { class: 'sec enviar', onclick: async () => {
    if (naoChegou.textContent !== 'Toque de novo para confirmar') { naoChegou.textContent = 'Toque de novo para confirmar'; return; }  // um toque só enviava (09/12)
    naoChegou.disabled = true; naoChegou.textContent = 'Enviando…';
    const payload = { uid: t.uid, plataforma: t.plataforma, pedido: t.pedido, nao_recebido: true, marcacoes: {}, faltando: [],
      outro: '', estoque: '', observacao: 'Renato: pacote não chegou ao galpão', arquivos: [], nomes: [] };
    try { await post('responder', payload); concluir(payload); }
    catch (e) { telaTicket(t, 'Não enviou (' + e.message + ').'); } } }, 'Este pacote NÃO chegou');
  const enviar = h('button', { class: 'enviar', onclick: async () => {
    const ok = evidenciasQueVao(r.arquivos, t.plataforma);  // Shopee: só as 3 provas (operador 14/12)
    if (faltaSku(t)) return telaTicket(t, SEM_SKU);
    const v = podeEnviarTodas(t, resumoArquivos(r.arquivos || []), us.map(u => ({ voltou: u.voltou, faltando: u.faltando, outro: u.outro, estoque: u.estoque, marcacoes: u.marcacoes })));
    if (!v.ok) return telaTicket(t, v.motivo);
    if (us.some((u, i) => u.voltou !== 'nao' && u.marcacoes.nosso !== 'nao' && faltaItem(produtoDe(t, i), u))) return telaTicket(t, modoItem(t) === 'cores' ? 'Escolha a cor que voltou.' : 'Escolha qual produto voltou.');
    enviar.disabled = true; enviar.textContent = 'Enviando…';
    const unidades = us.map((u, i) => u.voltou === 'nao' ? { voltou: 'nao', marcacoes: {}, faltando: [], outro: '', estoque: '', observacao: u.observacao || '' }
      : u.marcacoes.nosso === 'nao' ? { voltou: 'sim', marcacoes: marcacoesFinais(produtoDe(t, i), u), faltando: [], outro: '', estoque: '', observacao: u.observacao || '', ...NAO_NOSSO }
      : { voltou: 'sim', marcacoes: marcacoesFinais(produtoDe(t, i), u), faltando: u.faltando, outro: u.outro || '', estoque: u.estoque, observacao: u.observacao || '', ...itemEscolhido(produtoDe(t, i), u) });
    const payload = { uid: t.uid, plataforma: t.plataforma, pedido: t.pedido, ...(nUn > 1 ? { ...juntar(unidades), unidades }
      : { marcacoes: unidades[0].marcacoes, faltando: unidades[0].faltando, outro: unidades[0].outro, estoque: unidades[0].estoque, observacao: unidades[0].observacao }), arquivos: ok.map(a => a.file_id), nomes: ok.map(a => a.nome),
      produto: t.produto || '', variante: t.variante || '', quantidade: t.quantidade || 1, ...(unidades.length < 2 && r.marcacoes.nosso === 'nao' ? NAO_NOSSO : itemEscolhido(t, r)) };
    try { await post('responder', payload); r.enviado_em = new Date().toISOString(); salvar(); concluir(payload); }  // rascunho fica: dá para retificar
    catch (e) { if (e.message === 'senha' || e.message === 'bloqueado') telaSenha('Senha do dia mudou: digite a nova. O que você preencheu está salvo.');
      else telaTicket(t, 'Não enviou (' + e.message + '). Tente de novo.'); } } }, respondida(t) ? 'Salvar a correção' : 'Enviar');
  montar(
    h('button', { class: 'sec', onclick: () => voltarDoTicket(t) }, '← Voltar'),
    h('div', { class: 'faixa' }, '🎥 GRAVE O VÍDEO ANTES DE ABRIR O PACOTE'),
    cabecalho(t), cartaoSku(t, de_novo),
    h('div', { class: 'card' }, h('b', {}, 'O cliente disse'), h('p', {}, bonito(t.relato) || '—'),
      t.fotos_cliente ? h('p', { class: 'sub' }, 'Foto do cliente: ' + t.fotos_cliente) : null,
      t.feito ? [h('b', {}, 'O que já fizemos'), h('p', {}, t.feito)] : null,
      h('b', {}, 'O que provar ou testar'), h('p', {}, t.testar)),
    h('div', { class: 'card' }, h('b', {}, 'Fotos e vídeo'), h('button', { class: 'sec', style: 'margin:6px 0', onclick: () => modalModelos() }, 'Ver como fazer'),
      t.plataforma === 'shopee' ? h('p', { class: 'sub' }, 'Shopee: 3 provas por disputa, uma em cada campo. Tirar de novo troca a anterior.') : null,
      ...CAMPOS.filter(c => camposDaPlataforma(t.plataforma).includes(c.id)).map(campoFoto)),
    faltaSku(t) ? h('p', { class: 'sub' }, 'Confirme o produto lá em cima: aí aparecem as perguntas dele.') : us.map((u, i) => cartoes(u, i)),
    erro ? h('p', { class: 'erro' }, bonito(erro)) : null,
    t.faixa !== 'a_caminho' ? naoChegou : null,
    enviar);
  if (retificando(t)) volta = () => cancelarRetificar(t);
}

// Devolução lacrada e extraviada (junção 05/12): uma pergunta, sem as fotos da conferência.
function telaSimples(t, erro = '') {
  t = comSku(t);
  atual = t.uid;
  const r = rascunho(t.uid); r.marcacoes = r.marcacoes || {};
  const salvar = () => salvarRascunho(t.uid), de_novo = () => telaSimples(t);
  const sn = chave => h('div', { class: 'sn' }, ...['sim', 'nao'].map(v =>
    h('button', { class: r.marcacoes[chave] === v ? 'on' : 'sec', onclick: () => { r.marcacoes[chave] = v; salvar(); de_novo(); } }, v === 'sim' ? 'Sim' : 'Não')));
  const ida = t.grupo === 'ida', p = perguntas(t.grupo)[0];
  const enviar = h('button', { class: 'enviar', onclick: async () => {
    const v = podeEnviar(t, { pendentes: 0, marcacoes: r.marcacoes, estoque: r.estoque, observacao: r.observacao });
    if (!v.ok) return telaSimples(t, v.motivo);
    const voltou = ida && r.marcacoes.chegou === 'sim';
    if (voltou && faltaSku(t)) return telaSimples(t, SEM_SKU);
    if (voltou && (t.produtos || []).length < 2 && faltaItem(t, r)) return telaSimples(t, modoItem(t) === 'cores' ? 'Escolha a cor que voltou.' : 'Escolha qual produto voltou.');
    enviar.disabled = true; enviar.textContent = 'Enviando…';
    const payload = { uid: t.uid, plataforma: t.plataforma, pedido: t.pedido, marcacoes: r.marcacoes, faltando: [], outro: '',
      estoque: voltou ? r.estoque : '', observacao: (r.observacao || '').trim(), arquivos: [], nomes: [],
      ...(voltou ? { produto: t.produto || '', variante: t.variante || '', quantidade: t.quantidade || 1, ...itemEscolhido(t, r),
        ...((t.produtos || []).length > 1 ? { unidades: t.produtos.map(p => ({ voltou: 'sim', estoque: r.estoque, item_id: p.item_id || '', item_nome: p.item_nome || p.rotulo })) } : {}) } : {}) };
    try { await post('responder', payload); r.enviado_em = new Date().toISOString(); salvar(); dados.respostas[t.uid] = { ...payload, por: dados.perfil || 'renato', em: r.enviado_em };
      DESTRAVADOS.delete(t.uid); saindo = t.uid; voltarLista(); }
    catch (e) { if (e.message === 'senha' || e.message === 'bloqueado') telaSenha('Senha do dia mudou: digite a nova. O que você preencheu está salvo.');
      else telaSimples(t, 'Não enviou (' + e.message + '). Tente de novo.'); } } }, respondida(t) ? 'Salvar a correção' : 'Enviar');
  montar(
    h('button', { class: 'sec', onclick: () => voltarDoTicket(t) }, '← Voltar'),
    cabecalho(t), ida ? cartaoSku(t, de_novo) : null,
    h('div', { class: 'card' }, h('b', {}, ida ? 'O que aconteceu' : 'Pacote extraviado'), h('p', {}, bonito(t.relato) || '—'),
      t.feito ? h('p', { class: 'sub' }, t.feito) : null, h('b', {}, 'O que fazer'), h('p', {}, t.testar)),
    h('div', { class: 'card' }, h('div', { class: 'campo' }, p.texto, sn(p.id)),
      ida && r.marcacoes.chegou === 'sim' ? [
        h('div', { class: 'campo' }, h('b', {}, 'Para onde vai?'), h('div', { class: 'sn' }, ...[['sim', 'Volta ao estoque'], ['nao', 'Troca com fornecedor']].map(([v, txt]) =>
          h('button', { class: r.estoque === v ? 'on' : 'sec', onclick: () => { r.estoque = v; salvar(); de_novo(); } }, txt)))),
        (t.produtos || []).length > 1 ? h('div', { class: 'sub' }, 'Dentro do pacote: ', h('b', {}, t.produtos.map(p => p.rotulo).join(' + '))) : campoItem(t, r, salvar)] : null,
      !ida && r.marcacoes.chamado_aberto === 'sim' ? h('input', { type: 'text', placeholder: 'Número do chamado', value: r.observacao || '',
        oninput: e => { r.observacao = e.target.value; salvar(); } }) : null,
      ida ? h('textarea', { rows: '2', placeholder: 'Observação (opcional)', oninput: e => { r.observacao = e.target.value; salvar(); } }, r.observacao || '') : null),
    erro ? h('p', { class: 'erro' }, bonito(erro)) : null,
    enviar);
  if (retificando(t)) volta = () => cancelarRetificar(t);
}

// Busca na hora (operador 17/12): o backend acha o pedido no índice do Mac. Falhou (internet) = não achou; repete sem perguntar de novo.
const ACHADOS = new Map();
async function acharNoIndice(codigo, lidos = []) {
  const k = JSON.stringify([codigo || '', lidos]);
  if (ACHADOS.has(k)) return ACHADOS.get(k);
  let a = null;
  try { const j = await post('achar_codigo', { codigo: codigo || '', lidos }); a = j.nada || !j.pedido ? null : j; } catch (e) { return null; }
  ACHADOS.set(k, a);
  return a;
}
// Achou no índice: o pedido na lista abre a conferência; fora da lista, registra o pacote já ligado a ele.
function blocoAchado(a, codigo, extra = {}) {
  const donos = ticketsDoAchado(dados.tickets, a);
  return [h('div', { class: 'achou' }, rotuloAchado(a, dados.itens)),
    ...(donos.length ? donos.map(t => cartao(t, { class: 'card dono' }, () => abrirDoPacote(t), h('b', {}, t.pedido), h('div', { class: 'sku' }, skuDe(t)),
      h('div', { class: 'sub' }, [NOMES[t.plataforma], t.uid.startsWith('ida:') ? 'devolução lacrada' : '', respondida(t) ? 'já respondido' : ''].filter(Boolean).join(' · '))))
      : [h('p', { class: 'sub' }, 'Registre o pacote: ele já vai ligado a este pedido.'), h('button', { class: 'enviar', onclick: () => telaNaoIdentificada(codigo, { ...extra, achado: a }) }, 'Registrar este pacote')])];
}

// Não identificada: foto da caixa e do produto em campos próprios; depois de enviada fica no histórico (Respondidas).
// Chegou pacote (operador 09/12): digita o código, o sistema acha o pedido; não achou → registra e vira pendência da administração.
// naoAchou (lupa, 17/12): veio do "Não acho o pedido" da câmera; abre direto na pergunta da transportadora.
function telaPacote(inicial = '', achadosIniciais = null, naoAchou = false) {
  atual = 'pacote';
  const inp = h('input', { type: 'text', class: 'codigo', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'Pedido, devolução ou rastreio', value: inicial }), res = h('div', {});
  const naoAchei = txt => h('button', { class: 'sec enviar', onclick: () => telaNaoIdentificada(inp.value.trim()) }, txt);
  const procurar = lidos => {
    const q = inp.value.trim(), achados = lidos || acharPacote(dados.tickets, q);
    if (q.replace(/[^a-z0-9]/gi, '').length < 5) busca++;
    if (q.replace(/[^a-z0-9]/gi, '').length < 5) return res.replaceChildren(h('p', { class: 'sub' }, 'Digite pelo menos 5 letras ou números.'), naoAchei('O pacote não tem código'));
    res.replaceChildren(...(achados.length ? [h('div', { class: 'achou' }, achados.length > 1 ? `Achei ${achados.length}. Toque no certo:` : '✓ Achei! Toque para conferir:'),
      ...achados.map(t => cartao(t, { class: 'card dono' }, () => abrirDoPacote(t), h('b', {}, t.pedido), h('div', { class: 'sku' }, skuDe(t)),
        h('div', { class: 'sub' }, [NOMES[t.plataforma], t.uid.startsWith('ida:') ? 'devolução lacrada' : '', respondida(t) ? 'já respondido' : ''].filter(Boolean).join(' · ')))),
      donoDoCodigo(dados.tickets, q) ? null : naoAchei('Nenhum destes')]
      // Operador 17/12: não achou → pergunta a transportadora e mostra onde está o número na etiqueta.
      : perguntaTransportadora()).filter(Boolean));
    if (!achados.length) noIndice();
  };
  // Operador 17/12: não achou na lista → pergunta ao sistema na hora (índice do Mac); achou, troca a pergunta pelo pedido.
  let busca = 0, espera = null;
  const perguntaTransportadora = () => [h('div', { class: 'nao-achou' }, '✗ Não achei nenhum pedido com esta etiqueta. De qual transportadora é a etiqueta?'),
    h('div', { class: 'transportadoras' }, TRANSPORTADORAS.map(tr => h('button', { onclick: () => telaTransportadora(tr.id, inp.value.trim()) }, tr.nome)))];
  const noIndice = () => {
    const minha = ++busca, q = inp.value.trim(), lidos = [...lidosDoPacote];
    clearTimeout(espera);
    if (q.replace(/[^a-z0-9]/gi, '').length < 8 && !lidos.length) return;
    espera = setTimeout(async () => {
      const a = await acharNoIndice(q, lidos);
      if (a && minha === busca && atual === 'pacote') res.replaceChildren(...blocoAchado(a, q));
    }, 400);
  };
  // Câmera: "Não acho o pedido" fecha e abre a pergunta da transportadora com o que foi lido (operador 17/12).
  const naoAchoNaCamera = () => { res.replaceChildren(...perguntaTransportadora()); noIndice(); };
  inp.addEventListener('input', () => procurar());
  const ler = botaoLer(inp, () => dados.tickets, r => procurar(r.achados), naoAchoNaCamera);
  montar(h('button', { class: 'sec', onclick: () => voltarLista() }, '← Voltar'),
    h('div', { class: 'card' }, h('b', {}, '📦 Chegou pacote'), h('p', { class: 'sub' }, 'Toque na câmera para ler o código da etiqueta, ou digite.'), h('div', { class: 'barra' }, inp, ler), res));
  procurar(achadosIniciais && achadosIniciais.length ? achadosIniciais : undefined); if (naoAchou) naoAchoNaCamera();
  else setTimeout(() => inp.focus(), 50);  // vindo da câmera, sem teclado por cima da pergunta
  window.scrollTo(0, 0);
}
// Operador 17/12: exemplo pronto da etiqueta da transportadora, com a parte do número marcada; o Renato digita e procura.
function telaTransportadora(id, codigo = '') {
  const tr = transportadora(id);
  if (!tr || tr.pular) return telaNaoIdentificada(codigo, { deTransportadora: true });  // Nenhuma dessas: igual a hoje; o Voltar volta à pergunta
  atual = 'transportadora';
  const num = h('input', { type: 'text', class: 'codigo', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Só os números' }), erro = h('p', { class: 'erro', hidden: '' });
  const procurar = async () => {
    const n = num.value.trim();
    if (!n) { erro.textContent = 'Escreva o número.'; erro.hidden = false; return; }
    const achados = acharPeloNumero(dados.tickets, n);
    if (achados.length) return telaPacote(n, achados);
    // Operador 17/12: pergunta ao sistema na hora (sem esperar 15 min)
    bt.disabled = true; bt.textContent = 'Procurando…';
    const a = await acharNoIndice(n, lidosDoPacote);
    if (atual !== 'transportadora') return;
    const donos = ticketsDoAchado(dados.tickets, a);
    if (donos.length) return telaPacote(n, donos);
    telaNaoIdentificada(codigo, { transportadora: tr.id, pedido: n, ...(a ? { achado: a } : { naoAchou: true }) });
  };
  const bt = h('button', { class: 'enviar', onclick: procurar }, 'Procurar');
  num.addEventListener('keydown', e => { if (e.key === 'Enter') procurar(); });
  // Operador 17/12: Voltar volta à pergunta da transportadora (trocar iMile ↔ Jadlog ↔ Nenhuma dessas), também no Voltar do celular.
  const voltarPergunta = () => telaPacote(codigo, null, true);
  montar(h('button', { class: 'sec', onclick: voltarPergunta }, '← Voltar'),
    h('div', { class: 'card' }, h('b', {}, `Etiqueta ${tr.nome}`),
      tr.imagem ? h('img', { class: 'exemplo', src: tr.imagem + '?v=202612180100', alt: `Exemplo de etiqueta ${tr.nome} com o número marcado` }) : null,
      h('p', {}, tr.texto), num, erro, bt,
      h('button', { class: 'sec enviar', onclick: () => telaNaoIdentificada(codigo, { transportadora: tr.id }) }, 'Não tem este número')));
  volta = voltarPergunta;
  setTimeout(() => num.focus(), 50); window.scrollTo(0, 0);
}
const abrirDoPacote = t => { telaTicket(t); window.scrollTo(0, 0); };

// Enviado outra cor (operador 09/12): quem despacha marca dia, cor pedida e cor enviada; o estoque muda na hora (servidor do estoque).
const API_ESTOQUE = location.hostname === 'localhost' ? '/api-teste-estoque' : 'https://script.google.com/macros/s/AKfycbx7lL3V6Q-HZq0x0SKEjXfhGTDTtnn78f8CTotzV72eD95AcAV9WBo2lKE6rrjoS-PbUw/exec';
async function postEstoque(acao, corpo = {}) {
  const j = await (await fetch(API_ESTOQUE, { method: 'POST', body: JSON.stringify({ acao, senha, dispositivo: DISP, ...corpo }) })).json();
  if (j.erro) throw Object.assign(new Error(j.erro), { dados: j });
  return j;
}
// Mesmo formato da tela do estoque (operador 09/12): cor pedida → dias em que saiu → cor que foi → quantas.
async function telaCor(pediuId = '', aviso = '') {
  atual = 'cor';
  const voltar = h('button', { class: 'sec', onclick: () => voltarLista() }, '← Voltar');
  if (!pediuId && !aviso) montar(voltar, h('div', { class: 'card' }, h('b', {}, '🔄 Enviado outra cor'), h('p', { class: 'sub' }, 'Carregando…')));
  let d; try { d = await postEstoque('cor_listar', { v: 2 }); } catch (e) { if (atual !== 'cor') return;
    return montar(voltar, h('div', { class: 'card' }, h('p', { class: 'erro' }, 'Não abriu (' + e.message + ').'), h('button', { onclick: () => telaCor() }, 'Tentar de novo'))); }
  if (atual === 'cor') pintarCor(d, pediuId, aviso);
}
function pintarCor(d, pediuId, aviso = '') {
  const por = Object.fromEntries(d.itens.map(i => [i.id, i])), nome = i => i ? `${i.produto} · ${i.variante}` : '?', pediu = por[pediuId];
  const s = saldos(d.itens, d.contagens, d.compras, d.ajustes, [...d.saidas, ...(d.saidas_antes || [])], d.movimentos), diaBr = x => x === d.hoje ? 'Hoje' : `${x.slice(8)}/${x.slice(5, 7)}`;
  const dias = pediu ? saidasPorDia(saidasReais(d.saidas, d.ajustes), d.trocas_cor, pediu.id).slice(0, 15) : [];
  const cartao = x => {
    const id = 'cor-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), livre = x.qtd - x.trocadas;
    let foi = null, certo = false;
    const qtd = h('input', { type: 'tel', inputmode: 'numeric', placeholder: `Quantas (até ${livre})` }), ops = h('div', { class: 'itens' }), msg = h('p', { class: 'erro', hidden: '' });
    const pintar = () => ops.replaceChildren(...d.itens.filter(i => i.produto === pediu.produto && i !== pediu).map(c => h('button', { class: c === foi ? 'on' : 'sec', onclick: () => { foi = c; pintar(); } }, `${c.variante} (${s[c.id]})`)));
    pintar();
    const bt = h('button', { class: 'enviar', onclick: async () => {
      const q = /^\d+$/.test(qtd.value.trim()) ? Number(qtd.value) : 0, diz = t => { msg.textContent = t; msg.hidden = false; };
      if (!foi) return diz('Escolha a cor que foi.');
      if (!q) return diz('Escreva quantas.');
      if (q > livre) return diz(`Nesse dia só faltam ${livre}.`);
      bt.disabled = true; bt.textContent = 'Salvando…'; msg.hidden = true;
      try { await postEstoque('troca_cor', { id, dia: x.dia, pediu: pediu.id, foi: foi.id, qtd: q, certo }); await telaCor(pediu.id, `✓ Salvo: ${q}× ${pediu.variante} → ${foi.variante}. O estoque já mudou.`); window.scrollTo(0, 0); }
      catch (e) { if (e.message === 'ja_lancada') { const j = e.dados; certo = true; bt.disabled = false; bt.textContent = 'É outra: salvar mesmo assim';
          return diz(`⚠ ${QUEM[j.quem] || j.quem} já lançou ${j.qtd}× ${pediu.variante} → ${(por[j.foi] || {}).variante} desse dia, ${haQuanto(j.em)}. Se é a mesma, não salve de novo.`); }
        diz('Não salvou (' + e.message + '). Tente de novo.'); bt.disabled = false; bt.textContent = 'Salvar troca'; } } }, 'Salvar troca');
    return h('div', { class: 'card' }, h('b', {}, `${diaBr(x.dia)} · saíram ${x.qtd}`), x.trocadas > 0 ? h('span', { class: 'tag' }, `${x.trocadas} já trocada${x.trocadas > 1 ? 's' : ''}`) : null,
      x.pedidos.length ? h('details', {}, h('summary', { class: 'sub' }, `${x.pedidos.length} pedido(s)`), h('div', { class: 'sub' }, x.pedidos.join(' · '))) : null,
      livre > 0 ? [h('p', {}, 'Que cor foi no lugar?'), ops, qtd, msg, bt] : null);
  };
  // Histórico no topo (operador 09/12): quem lançou e há quanto tempo, para ninguém lançar a mesma troca duas vezes.
  const feitas = [...d.trocas_cor].sort((a, b) => (a.em < b.em ? 1 : -1)).slice(0, 12);
  const linhaFeita = t => h('div', { class: 'campo' }, h('span', {}, h('b', {}, `${haQuanto(t.em)} · ${QUEM[t.quem] || t.quem}`), h('div', { class: 'sub' }, `${t.qtd}× ${nome(por[t.pediu])} → ${(por[t.foi] || {}).variante || '?'} (dia ${diaBr(t.dia)})`)),
    t.quem === 'renato' || ehAdmin() ? h('button', { class: 'sec', onclick: async e => { const b = e.currentTarget; if (b.dataset.certo !== 'sim') { b.dataset.certo = 'sim'; b.textContent = 'Toque de novo'; return; }
      b.disabled = true; try { await postEstoque('troca_cor_excluir', { id: t.id }); telaCor(pediuId, '✓ Desfeito.'); } catch (x) { b.disabled = false; b.textContent = 'Erro'; } } }, 'Desfazer') : null);
  const historico = h('div', { class: 'card historico' }, h('b', {}, '🕐 Últimas trocas'), feitas.length ? feitas.slice(0, 3).map(linhaFeita) : h('p', { class: 'sub' }, 'Nenhuma troca lançada ainda.'),
    feitas.length > 3 ? h('details', {}, h('summary', { class: 'sub' }, `Ver mais ${feitas.length - 3}`), feitas.slice(3).map(linhaFeita)) : null);
  montar(h('button', { class: 'sec', onclick: () => voltarLista() }, '← Voltar'), aviso ? h('div', { class: 'achou' }, aviso) : null, h('h2', {}, '🔄 Enviado outra cor'), historico,
    h('p', { class: 'sub' }, 'Quando a cor pedida acabou e foi outra no lugar. Marque o dia em que as etiquetas saíram.'), h('b', {}, 'Cor que o cliente pediu'),
    h('div', { class: 'itens' }, d.itens.map(i => h('button', { class: i === pediu ? 'on' : 'sec', onclick: () => pintarCor(d, i.id) }, `${nome(i)} (${s[i.id]})`))),
    pediu ? [h('h2', {}, `Dias em que saiu ${nome(pediu)}`), dias.length ? dias.map(cartao) : h('p', { class: 'sub' }, 'Nenhuma saída dessa cor.')] : null);
}

function telaNaoIdentificada(codigo = '', extra = {}) {
  const id = 'NI' + Date.now();
  atual = 'ni';
  const t = { uid: 'ni:' + id, plataforma: 'nao_identificadas', pedido: id };
  const r = rascunho(t.uid); r.arquivos = r.arquivos || [];
  const rast = h('input', { type: 'text', placeholder: 'Rastreio ou nº do pedido (se tiver)', autocapitalize: 'characters', autocomplete: 'off', value: codigo });
  // operador 09/12: código de um pedido nosso → abre a conferência dele, não vira pacote solto
  // Operador 17/12 (Jadlog): a barra e o QR não trazem o pedido; o "Pedido" vem só impresso. Campo opcional, não trava o envio.
  const pedEtq = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Só os números, ex.: 3320162435620', value: extra.pedido || '' });
  const dicaJadlog = h('p', { class: 'sub', hidden: '' }, 'Etiqueta da Jadlog: o número vem escrito ao lado da palavra "Pedido".');
  dicaJadlog.hidden = !(pareceJadlog(codigo) || lidosDoPacote.some(pareceJadlog));
  // Operador 17/12: o sistema procura na hora (índice do Mac); achou → o pacote vai ligado ao pedido; não achou → pacote sem pedido.
  let achado = extra.achado || null, busca = 0;
  const faixaAchado = h('div', { class: 'achou', hidden: '' }), naoAchou = h('p', { class: 'sub', hidden: '' }, 'Não achei: cadastre como pacote sem pedido.');
  let aplicarProduto = () => {};  // operador 17/12: o produto do pedido achado já vem marcado (definido depois do seletor)
  const pintarAchado = () => { faixaAchado.hidden = !achado; faixaAchado.textContent = achado ? rotuloAchado(achado, dados.itens) : ''; naoAchou.hidden = !!achado || !extra.naoAchou; aplicarProduto(); };
  pintarAchado();
  const procurarNoIndice = () => {
    if (extra.achado) return;
    const minha = ++busca, cods = [rast.value.trim(), pedEtq.value.trim()].filter(x => x.replace(/[^a-z0-9]/gi, '').length >= 8);
    if (!cods.length || dono()) { achado = null; return pintarAchado(); }
    setTimeout(async () => { if (minha !== busca) return;
      const a = await acharNoIndice(cods[0], [...cods.slice(1), ...lidosDoPacote]);
      if (minha !== busca || atual !== 'ni') return;
      achado = a && !ticketsDoAchado(dados.tickets, a).length ? a : null; pintarAchado(); }, 600);
  };
  const campoPedEtq = h('div', {}, h('b', {}, 'Número impresso na etiqueta (Pedido, Ref. ou Waybill), se tiver'), dicaJadlog, pedEtq);
  const dono = () => donoDoCodigo(dados.tickets, rast.value) || donoDoCodigo(dados.tickets, pedEtq.value), aviso = h('div', { class: 'dono', hidden: '' });
  let semCodigo = false;
  pedEtq.addEventListener('input', () => rast.dispatchEvent(new Event('input')));
  rast.addEventListener('input', () => { const d = dono(); aviso.hidden = !d; campoPedEtq.hidden = !!d && !pedEtq.value.trim();
    dicaJadlog.hidden = !(pareceJadlog(rast.value) || lidosDoPacote.some(pareceJadlog));
    aviso.replaceChildren(...(d ? [h('b', {}, `✓ Este pacote é do pedido ${d.pedido}`), h('div', { class: 'sub' }, [skuDe(d), NOMES[d.plataforma], respondida(d) ? 'já respondido' : ''].filter(Boolean).join(' · ')),
      h('button', { class: 'enviar', onclick: () => telaTicket(d) }, 'Abrir este pedido')] : [])); procurarNoIndice(); });
  const desc = h('textarea', { rows: '3', placeholder: 'Como chegou e qual item é' });
  // operador 09/12: produto, quantidade e destino obrigatórios (o estoque dá entrada por aqui)
  const itens = dados.itens || [], prod = seletorItem();
  const qtd = h('input', { type: 'tel', inputmode: 'numeric', value: '1', 'aria-label': 'Quantidade', style: 'width:90px' });
  // Operador 17/12: pacote achado fora da lista com o produto do pedido no índice → o produto e a quantidade já vêm marcados; o Renato
  // confere com o pacote na mão. "Não é este produto" abre a lista normal (e o Mac fica sabendo que não confere).
  let prodPedido = null, trocou = false, marcado = '';
  const linhaProd = h('div', { class: 'campo', hidden: '' });
  aplicarProduto = () => {
    prodPedido = produtoDoAchado(achado, itens);
    const usar = !!prodPedido && !trocou;
    if (usar) { prod.value = marcado = prodPedido.item_id; qtd.value = String(prodPedido.quantidade); }
    else if (marcado && prod.value === marcado && !trocou) { prod.value = marcado = ''; qtd.value = '1'; }
    prod.hidden = usar; linhaProd.hidden = !usar;
    linhaProd.replaceChildren(...(usar ? [h('span', {}, h('b', {}, 'Produto do pedido: '), `${prodPedido.nome} · ${prodPedido.quantidade} un`,
      h('div', { class: 'sub' }, 'Confira com o pacote. Se for outro, toque em "Não é este produto".')),
      h('button', { class: 'sec', onclick: () => { trocou = true; prod.value = marcado = ''; qtd.value = '1'; aplicarProduto(); prod.focus(); } }, 'Não é este produto')] : []));
  };
  aplicarProduto();
  let destino = '';
  const destinos = [['sim', 'Volta ao estoque'], ['nao', 'Troca com fornecedor']].map(([v, txt]) => { const b = h('button', { class: 'sec', onclick: () => {
    destino = v; destinos.forEach(x => { x.className = x === b ? 'on' : 'sec'; }); } }, txt); return b; });
  const erro = h('p', { class: 'erro', hidden: '' });
  const campo = (c, txt) => {
    const lista = h('div', { class: 'thumbs' });
    const mostrar = () => lista.replaceChildren(...r.arquivos.filter(a => a.campo === c).map(a =>
      h('span', {}, a.estado === 'ok' ? '✓ ' + a.nome : a.estado === 'erro' ? '✗ Falhou' : '… Enviando')));
    return h('div', { class: 'campo' }, h('div', {}, txt, lista), h('button', { onclick: async () => { const cap = await camera('foto'); if (!cap) return;
      const p = subir(t, c, cap); mostrar(); await p.catch(() => {}); mostrar(); } }, '📷'));
  };
  const enviar = h('button', { class: 'enviar', onclick: async () => {
    const ok = r.arquivos.filter(a => a.estado === 'ok');
    const falta = faltaNaNi({ campos: ok.map(a => a.campo), pendentes: r.arquivos.filter(a => a.estado === 'enviando').length, descricao: desc.value.trim(),
      item_id: prod.value, quantidade: qtd.value.trim(), estoque: destino }, itens.length > 0);
    if (falta) { erro.textContent = falta; erro.hidden = false; return; }
    if (dono()) { erro.textContent = `Este pacote é do pedido ${dono().pedido}. Toque em "Abrir este pedido".`; erro.hidden = false; aviso.scrollIntoView({ block: 'center' }); return; }
    if (!rast.value.trim() && !semCodigo) { semCodigo = true; erro.textContent = 'Faltou o código de rastreio. Procure na etiqueta e na caixa (toque na câmera para ler). Se não tem mesmo, toque em Enviar de novo.'; erro.hidden = false; return; }
    const item = itens.find(i => i.id === prod.value);
    enviar.disabled = true; enviar.textContent = 'Enviando…';
    const n = { id, rastreio: rast.value.trim(), descricao: desc.value.trim(), item_id: item ? item.id : '',
      item_nome: item ? item.nome : prod.value === ITEM_OUTRO ? 'Outro produto (não é do estoque)' : '', quantidade: Number(qtd.value.trim()), estoque: destino,
      arquivos: ok.map(a => a.file_id), nomes: ok.map(a => a.nome), lidos: lidosComPedido(lidosDoPacote, pedEtq.value), pedido_etiqueta: pedEtq.value.trim(), transportadora: extra.transportadora || '',
      ...niAchado(achado, produtoPedidoNi(prodPedido, item ? item.id : prod.value)) };  // achado no índice (17/12): vai ligado ao pedido; o Mac abre/junta o caso no ciclo
    try { await post('nao_identificada', n); dados.nao_identificadas.push({ ...n, em: new Date().toISOString(), ...(achado ? { vinculado: true } : {}) }); lidosDoPacote = [];
      abaAtual = 'respondidas'; voltarLista(); }
    catch (e) { erro.textContent = 'Não enviou (' + e.message + '). Tente de novo.'; erro.hidden = false; enviar.disabled = false; enviar.textContent = 'Enviar'; } } }, 'Enviar');
  if (!extra.naoAchou) procurarNoIndice();
  // Operador 17/12: veio da pergunta da transportadora → Voltar volta para ela (ou para a etiqueta escolhida), não ao Chegou pacote vazio.
  const voltarNi = extra.transportadora ? () => telaTransportadora(extra.transportadora, codigo)
    : extra.deTransportadora ? () => telaPacote(codigo, null, true) : () => telaPacote(rast.value);
  montar(h('button', { class: 'sec', onclick: voltarNi }, '← Voltar'),
    h('div', { class: 'card' }, faixaAchado, naoAchou, h('b', {}, achado ? 'Registrar o pacote' : 'Devolução não identificada'),
      h('p', { class: 'sub' }, achado ? 'Registre o pacote: ele já vai ligado a este pedido.' : 'Não achei o pedido. Registre o pacote: a administração procura de quem é.'),
      h('b', {}, 'Código de rastreio ou nº do pedido'), h('p', { class: 'sub' }, 'Ajuda a conferir no Correio de onde veio.'),
      h('div', { class: 'barra' }, rast, botaoLer(rast, () => dados.tickets, () => rast.dispatchEvent(new Event('input')))), aviso, campoPedEtq, campo('foto_caixa', 'Foto da caixa'), campo('foto_produto', 'Foto do produto'), desc, linhaProd, prod,
      h('div', { class: 'campo' }, 'Quantidade', qtd), h('div', { class: 'campo' }, h('b', {}, 'Para onde vai?'), h('div', { class: 'sn' }, ...destinos)), erro, enviar));
  if (extra.transportadora || extra.deTransportadora) volta = voltarNi;  // Voltar do celular igual ao botão
}

// Lista de produtos da base, por família (não identificada: o Renato informa, o admin corrige).
function seletorItem() {
  const grupos = {};
  for (const i of dados.itens || []) (grupos[i.nome.split(' · ')[0].replace(/ \([^)]*\)$/, '')] ||= []).push(i);
  return h('select', {}, h('option', { value: '' }, 'Qual produto voltou?'),
    ...Object.entries(grupos).map(([g, xs]) => h('optgroup', { label: g }, ...xs.map(i => h('option', { value: i.id }, i.nome)))),
    h('option', { value: ITEM_OUTRO }, 'Outro (não é do estoque)'));
}

// Admin vincula/edita a não identificada ao pedido e ao produto (operador 09/12); o estoque corrige sozinho em até 15 min.
function cartaoVinculo(n, editando = false) {
  // Salvo: o formulário fecha e vira a bolinha verde; "Retificar" abre de novo (operador 09/12).
  if (n.vinculado && !editando) {
    const c = h('div', { class: 'card vinculo-ok' }, h('div', { class: 'bolinha', 'aria-hidden': 'true' }, '✓'),
      h('div', {}, h('b', {}, 'Vínculo salvo'), h('div', { class: 'sub' }, [n.pedido && `Pedido ${n.pedido}`, `${n.quantidade || 1}× ${n.item_nome}`,
        n.estoque === 'sim' ? 'Volta ao estoque' : n.estoque === 'nao' ? 'Troca com fornecedor' : 'Fora do estoque'].filter(Boolean).join(' · '))),
      h('button', { class: 'sec', onclick: () => c.replaceWith(cartaoVinculo(n, true)) }, 'Retificar'));
    return c;
  }
  const loja = h('select', {}, Object.entries(NOMES).map(([k, v]) => h('option', { value: k }, v)));
  loja.value = n.plataforma || 'shopee';
  const ped = h('input', { type: 'text', placeholder: 'Pedido ou rastreio', value: n.vinculado ? n.pedido || '' : n.rastreio || '' });
  const prod = seletorItem(); prod.value = n.item_id || (n.item_nome ? ITEM_OUTRO : '');
  // Achar o pedido (operador 11/12): mostra de quem é o número digitado e, sem número, os pedidos do mesmo produto. Tocar escolhe.
  const sug = h('div', {});
  const cartaoPedido = t => h('div', { class: 'card dono', onclick: () => { ped.value = t.pedido; if (NOMES[t.plataforma]) loja.value = t.plataforma; if (!prod.value && t.item_id) prod.value = t.item_id; sugerir(); } },
    h('b', {}, t.pedido), h('div', { class: 'sku' }, skuDe(t)), h('div', { class: 'sub' }, [NOMES[t.plataforma], t.procurar ? 'Renato está procurando' : respondida(t) ? 'já conferido' : TAG[t.faixa]].filter(Boolean).join(' · ')));
  const sugerir = () => {
    const q = ped.value.trim(), certo = donoDoCodigo(dados.tickets, q), xs = q ? (certo ? [certo] : acharPacote(dados.tickets, q)) : candidatos(dados.tickets, prod.value, respondida);
    sug.replaceChildren(...(certo ? [h('div', { class: 'achou' }, '✓ O pacote vai para este pedido. Confira e toque em Salvar.'), cartaoPedido(certo)]
      : xs.length ? [h('p', { class: 'sub' }, q ? 'Toque no pedido certo:' : 'Pode ser um destes (mesmo produto). Toque no certo:'), ...xs.map(cartaoPedido)]
      : q.length >= 5 ? [h('div', { class: 'nao-achou' }, '✗ Este pedido não está na lista das devoluções. Confira o número.')] : []));
  };
  ped.addEventListener('input', sugerir); prod.addEventListener('change', sugerir); sugerir();
  const ler = botaoLer(ped, () => dados.tickets, r => { if (r.achados.length === 1) ped.value = r.achados[0].pedido; sugerir(); });
  const qtd = h('input', { type: 'tel', inputmode: 'numeric', value: String(n.quantidade || 1), 'aria-label': 'Quantidade', style: 'width:90px' });
  let destino = n.estoque || '';
  const destinos = [['sim', 'Volta ao estoque'], ['nao', 'Troca com fornecedor']].map(([v, txt]) => { const b = h('button', { class: v === destino ? 'on' : 'sec', onclick: () => {
    destino = v; destinos.forEach(x => { x.className = x === b ? 'on' : 'sec'; }); } }, txt); return b; });
  const msg = h('p', { class: 'erro', hidden: '' }), diz = t => { msg.textContent = t; msg.hidden = false; };
  const bt = h('button', { class: 'enviar', onclick: async () => {
    const outro = prod.value === ITEM_OUTRO, item = (dados.itens || []).find(i => i.id === prod.value);
    if (!outro && !item) return diz('Escolha o produto.');
    if (!/^[1-9]\d{0,3}$/.test(qtd.value.trim())) return diz('Escreva a quantidade.');
    if (!outro && !destino) return diz('Marque para onde vai.');
    const dono = donoDoCodigo(dados.tickets, ped.value);
    const v = { id: n.id, plataforma: (dono && NOMES[dono.plataforma] && dono.plataforma) || loja.value, pedido: dono ? dono.pedido : ped.value.trim().toUpperCase(), item_id: item ? item.id : '',
      item_nome: item ? item.nome : 'Outro produto (não é do estoque)', quantidade: Number(qtd.value.trim()), estoque: outro ? '' : destino };
    bt.disabled = true; bt.textContent = 'Salvando…';
    try { await post('ni_vincular', v); if (dono) guardar('pacote:' + codigoNi(n), '1', sessionStorage); Object.assign(n, v, { vinculado: true }); telaNi(n); document.querySelector('.vinculo-ok')?.scrollIntoView({ block: 'center' }); }
    catch (e) { diz('Não salvou (' + e.message + '). Tente de novo.'); bt.disabled = false; bt.textContent = 'Salvar'; } } }, 'Salvar');
  return h('div', { class: 'card' }, h('b', {}, n.vinculado ? '✏️ Retificar o vínculo' : '🔗 Vincular ao pedido e ao produto'),
    h('div', { class: 'campo' }, 'Loja', loja), h('b', {}, 'De qual pedido é?'), h('div', { class: 'barra' }, ped, ler), sug, prod, h('div', { class: 'campo' }, 'Quantidade', qtd),
    h('div', { class: 'campo' }, h('b', {}, 'Para onde vai?'), h('div', { class: 'sn' }, ...destinos)),
    h('p', { class: 'sub' }, 'Sem pedido? Deixe em branco. O estoque atualiza em até 15 minutos.'), msg, bt);
}

function telaNi(n) {
  atual = 'ni';
  const ids = n.arquivos || [];
  montar(h('button', { class: 'sec', onclick: () => voltarLista() }, '← Voltar'),
    h('div', { class: 'card travada' }, h('div', { class: 'cadeado' }, '🔒'), h('b', {}, nomeNi(n)), n.vinculado && n.pedido ? h('div', { class: 'unificado' }, '🔗 Pacote sem ID vinculado a este pedido') : null,
      h('div', { class: 'sub' }, n.rastreio ? `Código de rastreio: ${n.rastreio}` : 'Sem código de rastreio'),
      h('div', { class: 'sub' }, n.vinculado ? `✓ Vinculada${n.pedido ? ' ao pedido ' + n.pedido : ''}` : 'Devolução não identificada'), h('p', { class: 'sub' }, `Registrada em ${quando(n.em)}`),
      h('p', {}, n.descricao || '—'), n.item_nome ? h('p', {}, `Produto: ${n.quantidade || 1}× ${n.item_nome}`) : null,
      n.estoque ? h('p', {}, `Destino: ${n.estoque === 'sim' ? 'Volta ao estoque' : 'Troca com fornecedor'}`) : null,
      ehAdmin() ? null : listaArquivos(n.nomes || [])),
    ehAdmin() ? cartaoMidia(ids, n.nomes, 'nao_identificadas', n.id || '') : null,
    ehAdmin() && n.id ? cartaoVinculo(n) : null);
}

function modalModelos() {
  const fechar = abrirModal(h('b', {}, 'Como fazer'),
    ...['1. Grave o vídeo com o pacote fechado: etiqueta de perto por 3 segundos, os dois lados e a abertura. Termine com tudo na mesa.',
        '2. Responda a ficha: Sim ou Não.', '3. Marcou um problema? Mostre ele bem de perto. O mais grave vem primeiro.',
        'Faltou peça: foto da caixa aberta, com o lugar vazio.', 'Não funciona: vídeo curto, com você tentando usar.'].map(txt =>
      h('p', {}, txt)),
    h('button', { class: 'enviar', onclick: () => fechar() }, 'Entendi'));
}

senha ? carregar().catch(() => telaSenha()) : telaSenha();
