// Central de Estoque — tela (plano 04/12). Dados: backend Apps Script (backend/CONTRATO.md). Regras: regras.js.
import { pesquisaNovas, pesquisaNovidade, pesquisaPerguntas, abaPesquisa, lembretePesquisa, gruposMargem, gruposPrioridade, LEMBRETE_PESQ, itemDoMotivo, movSemItem, baldes, aPagar, distribuirCaixa, podeContar, numero, inteiro, agoraSP, mesDe, bonifCompra, saldos, bonifMes, fechamento, sessaoValida, reduzirDims, pedidoDaRef, destinoDoPerfil, valorNoMes, comprasAPagar, descontosEquipe, outrosSemItem, saidasPorDia, saidasReais, haQuanto, QUEM, outrasCores, coresNegativas, pendentesEntrada, idPendente, destinoNaoMesmo, ABA_DO_STATUS, ABA_DA_SITUACAO, tituloVinculado, similarDireto, reperguntarEm, somarDias, ESTOQUE_DIAS, pdfAnalise, simulacaoRenegociacao, somaComprovante, tagPagoJunto, listaPagoJunto, erroPagarJunto } from './regras.js?v=202612290431';
import { categoriaPacote, CATS_PACOTE, TITULO_PACOTE, pesquisaTratada, ladoLacrada, topicosLacradas, idChamado, STATUS_CHAMADO, contarChamado, referenciaDesconto, pacoteChamado, LADOS, FILTROS_LACRADA, filtrarLacradas, historicoAviso, contadorAviso, linksAviso, letraOpcao, valorDecisao, topicosPesquisaParada, REGRAS_PEND, TIPOS_PEND, tipoItemPend, quandoContaPend, textoCobranca, semRepetirLacradas, unidadesPend, contagemPend, totalNovas, rotuloContador, lotesVisto, idVisto } from './pendencias.js?v=202612290404';
import { errosAbertos, errosNovos, porSistema, vezesErro, historicoErro, ondeErro, quandoErro } from './erros.js?v=202612142330';
import { FILTROS_MOTOBOY, contarMotoboys, filtrarMotoboys, tituloMotoboy, situacaoMotoboy, linhaTempoMotoboy, conciliacaoLacradas, avisoLacrada, foraDoPainel } from './motoboys.js?v=202612291437';

const API_REAL = 'https://script.google.com/macros/s/AKfycbx7lL3V6Q-HZq0x0SKEjXfhGTDTtnn78f8CTotzV72eD95AcAV9WBo2lKE6rrjoS-PbUw/exec';
const API = location.hostname === 'localhost' ? '/api-teste' : API_REAL;  // teste local: backend/teste/servidor.mjs (Code.gs no simulador)
const app = document.getElementById('app');
const status = document.getElementById('status');
const montar = (...xs) => { app.replaceChildren(...xs.flat(2).filter(x => x != null && x !== false)); window.scrollTo(0, 0); };
const h = (tag, attrs = {}, ...filhos) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; k.startsWith('on') ? e[k] = v : e.setAttribute(k, v === true ? '' : v); }
  for (const f of filhos.flat(Infinity)) if (f != null && f !== false) e.append(f.nodeType ? f : String(f)); return e; };
function guardado(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function guardar(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = m => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
const quando = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)} ${iso.slice(11, 16)}` : '';
// No teste local (localhost) os lançamentos saem com id teste-… para o `est apagar-testes` limpar.
const novoId = p => `${location.hostname === 'localhost' ? 'teste-' : ''}${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// Sessão: victor 12 h, admin 30 dias (contadas do primeiro acesso no aparelho; o servidor também vence a senha).
let senha = guardado('senha') || '', perfil = guardado('perfil') || '';
if (!sessaoValida(perfil, Number(guardado('desde') || 0), Date.now())) { senha = ''; perfil = ''; }
const DISP = guardado('disp') || (() => { const d = Math.random().toString(36).slice(2) + Date.now().toString(36); guardar('disp', d); return d; })();
let dados = null;
const admin = () => perfil === 'admin';

// Voltar do Android: volta ao início em vez de sair do site.
let ignorar = 0;
const empilhar = () => history.pushState({ p: 1 }, '');
history.replaceState(null, '');
window.addEventListener('popstate', () => {
  if (ignorar) { ignorar--; return; }
  const m = document.querySelector('.modal'); if (m) { m.remove(); return; }
  if (dados) telaInicio();
});
const ir = tela => () => { empilhar(); tela(); };  // sem argumentos: o clique não vira parâmetro da tela
const voltarInicio = () => { if (history.state && history.state.p) { ignorar++; history.back(); } telaInicio(); };
function abrirModal(...conteudo) {
  empilhar();
  const fechar = () => { m.remove(); if (history.state && history.state.p) { ignorar++; history.back(); } };
  const m = h('div', { class: 'modal', onclick: e => { if (e.target === m) fechar(); } }, h('div', { class: 'card' }, ...conteudo));
  document.body.append(m);
  return fechar;
}

// limite (ms, opcional): desiste do pedido parado na internet lenta (AbortError), para a tela poder dizer que não foi
async function post(acao, corpo = {}, limite = 0) {
  const c = limite ? new AbortController() : null, relogio = c && setTimeout(() => c.abort(), limite);
  let j;
  try { j = await (await fetch(API, { method: 'POST', body: JSON.stringify({ acao, senha, dispositivo: DISP, ...corpo }), signal: c ? c.signal : undefined })).json(); }
  finally { clearTimeout(relogio); }
  if (['senha', 'bloqueado', 'senha_vencida'].includes(j.erro)) { sair(); throw new Error(j.erro); }
  if (j.erro) throw Object.assign(new Error(j.erro), { dados: j });
  return j;
}
function sair() { senha = ''; perfil = ''; dados = null; guardar('senha', null); guardar('perfil', null); guardar('desde', null); }
document.getElementById('sair').onclick = () => { sair(); telaEntrar(); };
// Devoluções também no topo, ao lado de Sair (operador 05/12); o botão da lista continua.
const irDevolucoes = (pacote = '') => { guardar('senha_em', String(Date.now())); location.href = 'devolucoes/' + (pacote && `?pacote=${encodeURIComponent(pacote)}`); };
document.getElementById('devol').onclick = () => irDevolucoes();
document.getElementById('sino').onclick = () => abrirSino();

// ---------- Sininho (operador 12/12): avisos dos robôs e da Central; a bolinha verde ✓ confirma e o aviso some ----------
const confirmados = new Set();
const avisosSino = () => ((dados && dados.sino) || []).filter(a => !confirmados.has(a.chave));
function lidosSino() { try { return new Set(JSON.parse(guardado('sino_lidos') || '[]')); } catch (e) { return new Set(); } }
function pintarSino() {
  const b = document.getElementById('sino');
  b.hidden = !dados; if (b.hidden) return;
  if (!admin()) { const n = avisosVictor().length; b.querySelector('.n').textContent = n ? String(n) : ''; return; }  // 14/12: sininho do Victor
  const av = avisosSino(), ne = errosNovosN(); b.querySelector('.n').textContent = av.length + (ne ? 1 : 0) ? String(av.length + (ne ? 1 : 0)) : '';
  const lidos = lidosSino(), novos = av.filter(a => a.importante && !lidos.has(a.chave));
  if (!novos.length) return;
  guardar('sino_lidos', JSON.stringify([...lidos, ...novos.map(a => a.chave)].slice(-300)));
  b.classList.remove('balanca'); void b.offsetWidth; b.classList.add('balanca');  // o sino balança e desce a faixa
  const f = h('div', { class: 'faixa', onclick: () => { f.remove(); abrirSino(); } }, h('b', {}, '🔔 '), novos[0].codigo ? `#${novos[0].codigo} ` : '', novos[0].texto,
    novos.length > 1 ? h('div', { class: 'sub' }, `e mais ${novos.length - 1} aviso(s)`) : null);
  document.body.append(f); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('desce')));
  setTimeout(() => { f.classList.remove('desce'); setTimeout(() => f.remove(), 600); }, 7000);
}
// Sininho do Victor (operador 14/12, no lugar de "Pesquisa de produto (N)" e do botão Pendências): as pendências dele, cada
// uma com "Abrir" e a bolinha verde ✓ "já resolvi" (some deste aparelho; volta se a pendência mudar).
function okVictor() { try { return new Set(JSON.parse(guardado('sino_victor_ok') || '[]')); } catch (e) { return new Set(); } }
function avisosVictor() {
  if (!dados || admin()) return [];
  const ok = okVictor(), its = porId(), ps = dados.pesquisa || [], out = [];
  pesquisaPerguntas(ps).forEach(c => out.push({ chave: `perg:${c.id}:${c.pergunta_desde}`, texto: `❓ Pergunta do admin · ${tituloVinculado(c).titulo}: ${c.pergunta}`, abrir: () => telaPesquisa('abertos') }));
  // 14/12: aguardando estoque → 30 dias depois, perguntar ao fornecedor se chegou
  const hoje = hojeSP();
  ps.forEach(c => { if (c.situacao === 'aguardando_estoque' && c.situacao_desde && hoje >= somarDias(c.situacao_desde, ESTOQUE_DIAS))
    out.push({ chave: `estoque:${c.id}:${c.situacao_desde}`, texto: `🔔 Perguntar ao fornecedor se chegou · ${tituloVinculado(c).titulo}`, abrir: () => telaPesquisa('estoque') }); });
  ps.forEach(c => { if (perguntaVictor(c) || abaP(c) !== 'abertos') return;
    const lem = lembretePesq(c);
    if (lem && lem.estado === 'cobrar') out.push({ chave: `cobrar:${c.id}:${lem.vez}`, texto: `🔔 Cobrar o fornecedor (${lem.vez}ª vez) · ${tituloVinculado(c).titulo}`, abrir: () => telaPesquisa('abertos') });
    if (reperguntarEm(c.resposta)) out.push({ chave: `reperg:${c.id}:${c.resposta.id}`, texto: `🔔 Perguntar de novo ao fornecedor (estava sem estoque) · ${tituloVinculado(c).titulo}`, abrir: () => telaPesquisa('abertos') }); });
  (dados.trocas || []).filter(t => t.status !== 'resolvido').forEach(t => out.push({ chave: `troca:${t.id}`, texto: `🔁 Troca com fornecedor · ${t.codigo ? t.codigo + ' · ' : ''}${t.fornecedor || 'Fornecedor'}`, abrir: telaPendencias }));
  negativas().forEach(i => out.push({ chave: `cor:${i.id}`, texto: `🎨 Cor negativa no estoque · ${nomeItem(its[i.id] || i)}`, abrir: telaPendencias }));
  return out.filter(a => !ok.has(a.chave));
}
let irSino = () => {};
function abrirSinoVictor() {
  const lista = h('div', {});
  const pintar = () => { const av = avisosVictor();
    lista.replaceChildren(...(av.length ? av.map(a => h('div', { class: 'aviso-sino' },
      h('button', { class: 'ok-verde', 'aria-label': 'Já resolvi', onclick: () => {
        guardar('sino_victor_ok', JSON.stringify([...okVictor(), a.chave].slice(-500))); pintar(); pintarSino(); } }, '✓'),
      h('span', {}, a.texto, ' ', h('button', { class: 'sec', onclick: () => irSino(a) }, 'Abrir')))) : [h('p', { class: 'sub' }, 'Nenhuma pendência. Tudo em dia.')])); };
  pintar();
  const fechar = abrirModal(h('b', {}, '🔔 Pendências'), h('p', { class: 'sub' }, 'Toque na bolinha verde (ok / já resolvi) e a pendência some.'), lista);
  irSino = a => { fechar(); setTimeout(() => { empilhar(); a.abrir(); }, 0); };
}
// Aviso unificado do pedido (operador 14/12): contador vermelho; tocar abre cada notificação com o horário (a mais nova em cima)
function textoAviso(a) {
  const hist = historicoAviso(a), lista = h('div', { class: 'hist-aviso', hidden: true }, ...hist.map(t => h('div', { class: 'sub' }, t)));
  return h('span', hist.length ? { class: 'unif', onclick: () => { lista.hidden = !lista.hidden; } } : {},
    a.codigo ? h('b', { class: 'cod-aviso' }, `#${a.codigo} `) : null, hist.length ? h('b', { class: 'cont-aviso' }, contadorAviso(a)) : null,
    hist.length ? ' ' : '', a.importante ? '⚠️ ' : '', a.texto, lista, botoesAviso(a));
}
// Operador 17/12: no computador, abre o pedido na loja e a validação do Renato em aba nova (o clique não abre o histórico)
function botoesAviso(a) {
  const ls = linksAviso(a);
  return ls.length ? h('div', { class: 'links-aviso' }, ...ls.map(l => h('a', { class: 'bt-link', href: l.url, target: '_blank', rel: 'noopener', onclick: e => e.stopPropagation() }, l.rotulo + ' ↗'))) : null;
}
// ---------- 🛠️ Erros do sistema (operador 14/12): o registro único do Mac; o sininho mostra só o contador dos novos ----------
const errosResolvidos = new Set();
const listaErros = () => ((dados && dados.robos) || {}).erros_sistema || [];
const errosNovosN = () => (admin() ? errosNovos(listaErros(), guardado('erros_visto') || '', errosResolvidos).length : 0);
let fecharSino = null;
function telaErros() {
  guardar('erros_visto', new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 16));  // hora de São Paulo, como o Mac grava
  pintarSino();
  const corpo = h('div', {});
  const pintar = () => corpo.replaceChildren(...(listaErros().length ? porSistema(listaErros(), errosResolvidos).map(g => h('div', { class: 'card' },
    h('b', {}, `${g.nome} (${g.abertos})`),
    ...g.erros.map(e => { const feito = e.status === 'resolvido' || errosResolvidos.has(e.id), hist = historicoErro(e);
      const lista = h('div', { class: 'hist-aviso', hidden: true }, ...hist.map(t => h('div', { class: 'sub' }, t)));
      return h('div', { class: 'aviso-sino', style: feito ? 'opacity:.55' : null },
        feito ? h('span', { class: 'sub' }, '✓') : h('button', { class: 'ok-verde', 'aria-label': 'Resolvido', onclick: async ev => { ev.currentTarget.disabled = true;
          try { await post('pv_controle', { chave: 'aviso_ok', valor: `erro:${e.id}` }); errosResolvidos.add(e.id); pintar(); pintarSino(); }
          catch (err) { ev.currentTarget.disabled = false; } } }, '✓'),
        h('span', hist.length > 1 ? { class: 'unif', onclick: () => { lista.hidden = !lista.hidden; } } : {},
          h('b', { class: 'cod-aviso' }, `#${e.id} `), vezesErro(e) ? h('b', { class: 'cont-aviso' }, vezesErro(e)) : null, ' ',
          feito ? h('s', {}, e.erro) : e.erro,
          h('div', { class: 'sub' }, `onde: ${ondeErro(e)}`),
          e.detalhe ? h('div', { class: 'sub' }, e.detalhe) : null,
          (e.pedidos || []).length ? h('div', { class: 'sub' }, `pedidos: ${e.pedidos.join(', ')}`) : null,
          h('div', { class: 'sub' }, `${e.n || e.vezes || 1}× · primeira ${quandoErro(e.primeira_vez)} · última ${quandoErro(e.ultima_vez)}${feito ? ' · resolvido' : ''}`),
          lista)); }))) : [h('p', { class: 'sub' }, 'Nenhum erro registrado. Tudo em dia.')]));
  pintar();
  montar(h('h2', {}, '🛠️ Erros do sistema'),
    h('p', { class: 'sub' }, 'Cada erro ou dificuldade de robô, rodada e agente, agrupado por sistema. Erro repetido é um só, com o contador: toque no texto para ver cada vez que aconteceu. Toque na bolinha verde quando mandar corrigir (o Mac marca em até 15 min; se voltar a acontecer, reabre). Para pedir a correção, cite o código (#E…).'),
    corpo, h('button', { class: 'sec', onclick: voltarInicio }, 'Voltar'));
}
// ---------- 🛵 Motoboys (operador 14/12): status de cada pedido da Entrega Direta; o Mac junta as leituras que já existem ----------
const campoMotoboys = () => ((dados && dados.robos) || {}).motoboys || null;
let filtroMoto = 'falha', buscaMoto = '';
function telaMotoboys() {
  const m = campoMotoboys(), cont = contarMotoboys(m), corpo = h('div', {});
  const busca = h('input', { type: 'search', placeholder: 'Buscar pedido ou rastreio', value: buscaMoto,
    oninput: e => { buscaMoto = e.target.value; pintar(); } });
  const filtros = h('div', { class: 'filtros' });
  const pintar = () => {
    filtros.replaceChildren(...FILTROS_MOTOBOY.map(([k, t]) => h('button', { class: filtroMoto === k ? 'on' : 'sec',
      onclick: () => { filtroMoto = k; pintar(); } }, `${t} (${cont[k] || 0})`)));
    const lista = filtrarMotoboys(m, filtroMoto, buscaMoto);
    corpo.replaceChildren(...(lista.length ? lista.map(p => {
      const tempo = linhaTempoMotoboy(p), hist = h('div', { class: 'hist-aviso', hidden: true }, ...tempo.map(t => h('div', { class: 'sub' }, t)));
      return h('div', { class: 'card' }, h('b', {}, tituloMotoboy(p)),
        h('div', {}, p.marca ? h('b', { class: 'erro' }, p.marca) : situacaoMotoboy(p)),
        p.descritivo ? h('div', {}, h('b', {}, '→ '), p.descritivo) : null,
        avisoLacrada(p) ? h('div', { class: p.fora_lacrada ? 'erro' : 'sub' }, avisoLacrada(p)) : null,
        ...(p.marcas || []).map(t => h('div', { class: 'sub' }, `• ${t}`)),
        ...(p.fatura || []).map(t => h('div', { class: 'sub' }, `🧾 ${t}`)),
        tempo.length ? h('button', { class: 'sec', onclick: () => { hist.hidden = !hist.hidden; } }, `Linha do tempo (${tempo.length})`) : null, hist);
    }) : [h('p', { class: 'sub' }, m ? 'Nenhum pedido neste filtro.' : 'O Mac ainda não mandou o campo dos motoboys.')]));
  };
  pintar();
  montar(h('h2', {}, '🛵 Motoboys'),
    h('p', { class: 'sub' }, `Cada pedido da Entrega Direta (Shopee e ML Flex) acompanhado sozinho pelas leituras do robô (15h e 21h45), das exportações e das faturas. Falha na entrega aparece marcada; se depois constar entregue, a marca sai e fica na linha do tempo.${m ? ` ${m.total} pedidos acompanhados · atualizado ${quando(m.em)}.` : ''}${m && m.fora ? ` ${m.fora} pedido(s) não couberam: use a busca.` : ''}`),
    m && m.lacradas ? h('p', { class: 'sub' }, conciliacaoLacradas(m)) : null,
    foraDoPainel(m) ? h('p', { class: 'sub' }, foraDoPainel(m)) : null,
    h('p', { class: 'sub' }, `Índice para acompanhar: a cobrança é feita pela devolução lacrada e pelos Chamados de lacradas. Falhas de antes de ${m && m.corte ? m.corte.slice(8, 10) + '/' + m.corte.slice(5, 7) : '02/11'} sem tratativa ficam no Histórico. Pacote a voltar: 15 dias úteis da falha (sem sábado, domingo e feriado).`),
    filtros, busca, corpo, h('button', { class: 'sec', onclick: voltarInicio }, 'Voltar'));
}
function abrirSino() {
  if (!admin()) return abrirSinoVictor();
  const lista = h('div', {});
  const pintar = () => { const av = avisosSino(), ne = errosNovosN();
    const linhaErros = ne ? h('div', { class: 'aviso-sino' }, h('span', {}, `🛠️ ${ne} erro(s) novo(s) do sistema `,
      h('button', { class: 'sec', onclick: () => { if (fecharSino) fecharSino(); setTimeout(() => { empilhar(); telaErros(); }, 0); } }, 'Abrir'))) : null;
    lista.replaceChildren(...(linhaErros ? [linhaErros] : []), ...(av.length || linhaErros ? av.map(a => h('div', { class: 'aviso-sino' + (a.importante ? ' imp' : '') },
      h('button', { class: 'ok-verde', 'aria-label': 'Confirmar', onclick: async e => { e.currentTarget.disabled = true;
        // 14/12: no unificado o Mac fecha o grupo inteiro do pedido
        try { await post('pv_controle', { chave: 'aviso_ok', valor: a.chave }); confirmados.add(a.chave); pintar(); pintarSino(); }
        catch (err) { e.currentTarget.disabled = false; } } }, '✓'),
      textoAviso(a))) : [h('p', { class: 'sub' }, 'Nenhum aviso. Tudo em dia.')])); };
  pintar();
  fecharSino = abrirModal(h('b', {}, '🔔 Avisos'), h('p', { class: 'sub' }, 'Toque na bolinha verde quando resolver: o aviso some. Para mandar uma anotação, cite o código (#A…).'), lista);
}

// ---------- ⚙️ Controles (operador 12/12): um botão por robô; chave azul ligada, como no iPhone. O Mac aplica em até 15 min ----------
function telaControles() {
  const ult = k => ((dados.controles || []).find(c => c.chave === k) || {}).valor;
  const rb = dados.robos || {}, rodando = k => ((rb.robos || {})[k] || {});
  const chave = (ligada, aoTrocar) => { const b = h('button', { class: 'chave-ios' + (ligada ? ' on' : ''), role: 'switch', 'aria-checked': String(!!ligada),
    onclick: async () => { const nova = !b.classList.contains('on'); b.disabled = true;
      try { await aoTrocar(nova); b.classList.toggle('on', nova); b.setAttribute('aria-checked', String(nova)); }
      catch (e) { abrirModal(h('p', { class: 'erro' }, 'Não gravou: ' + e.message)); } b.disabled = false; } }); return b; };
  const enviar = (k, v) => post('pv_controle', { chave: k, valor: v }).then(r => { dados.controles = (dados.controles || []).filter(c => c.chave !== k).concat([{ chave: k, valor: v, em: r.em }]); });
  const situacao = k => { const r = rodando(k), pedido = ult('rodar') === k && !r.estado;
    return r.estado === 'rodando' ? `rodando desde ${String(r.desde).slice(11, 16)}` : r.estado ? `${r.estado === 'erro' ? '⚠️ ' : '✓ '}${String(r.fim || '').slice(8, 10)}/${String(r.fim || '').slice(5, 7)} ${String(r.fim || '').slice(11, 16)} · ${r.resumo || ''}` : pedido ? 'pedido: começa em até 15 min' : ''; };
  const horas = k => { const caixa = h('div', { class: 'horas' }); let hs = (ult('horarios_' + k) ?? ((rb.horarios || {})[k] || []).join(',')).split(',').filter(Boolean);
    const salvar = () => enviar('horarios_' + k, hs.join(','));
    const pintar = () => { const nova = h('input', { type: 'time' });
      caixa.replaceChildren(h('span', { class: 'sub' }, 'Horários:'), ...hs.map(x => h('button', { class: 'sec', title: 'tirar', onclick: async () => { hs = hs.filter(y => y !== x); await salvar(); pintar(); } }, x + ' ✕')),
        nova, h('button', { class: 'sec', onclick: async () => { if (!nova.value || hs.includes(nova.value)) return; hs = [...hs, nova.value].sort(); await salvar(); pintar(); } }, '+')); };
    pintar(); return caixa; };
  const rodarAgora = (k, rot) => { const st = h('div', { class: 'sub', style: 'padding-left:12px' }, situacao(k));
    const r = rodando(k).estado === 'rodando';
    return [h('div', { class: 'opcao-robo' }, h('span', {}, rot), chave(r, async liga => { if (!liga) { if (r) throw new Error('já está rodando; termina sozinha'); return; }
      await enviar('rodar', k); st.textContent = 'pedido: começa em até 15 min'; })), st, horas(k)]; };
  const robo = (titulo, ligada, aoTrocar, ...dentro) => h('details', { class: 'robo' },
    h('summary', {}, h('span', {}, '▸ ' + titulo), aoTrocar ? chave(ligada, aoTrocar) : null), ...dentro);
  const autoPos = ult('auto_posvenda') ? ult('auto_posvenda') === 'ligar' : rb.auto_posvenda === true;  // sem saber o estado, mostra desligada
  const pesq = ult('pesquisa') ? ult('pesquisa') === 'ativar' : rb.pesquisa_pausada === false;
  const vic = (ult('coleta_victor') || rb.coleta_victor) === 'sim';
  montar(h('h2', {}, '⚙️ Controles'),
    h('p', { class: 'sub' }, 'Chave no topo: rodadas automáticas nos horários de sempre (desligada economiza token). Dentro: rodar uma vez agora ou em horários extras. O Mac aplica em até 15 min.'),
    h('div', { class: 'card' },
      robo('🧠 Pós-venda', autoPos, v => enviar('auto_posvenda', v ? 'ligar' : 'desligar'), ...rodarAgora('posvenda', 'Rodar agora (coleta, respostas automáticas e Central)')),
      robo('🔎 Pesquisa de mercado', pesq, v => enviar('pesquisa', v ? 'ativar' : 'pausar'), h('p', { class: 'sub', style: 'padding-left:12px' }, 'Ligada: segue produto a produto, como sempre, até desligar.')),
      robo('🏷️ Etiquetas', false, null, ...rodarAgora('coleta', 'Coleta completa'),
        h('div', { class: 'opcao-robo' }, h('span', { class: 'sub' }, 'No fim da coleta, mandar o PDF do Victor'), chave(vic, v => enviar('coleta_victor', v ? 'sim' : 'nao'))),
        ...rodarAgora('fechamento', 'Fechamento do dia'), ...rodarAgora('victor', 'Só o PDF do Victor'))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

const MSG = { senha: 'Senha errada.', bloqueado: 'Este celular foi bloqueado por senha errada. Peça o desbloqueio.',
  senha_vencida: 'A senha venceu. Peça uma nova.' };
function telaEntrar(msg = '') {
  dados = null; document.getElementById('sair').hidden = document.getElementById('devol').hidden = document.getElementById('sino').hidden = true; status.textContent = '';
  const inp = h('input', { type: 'tel', inputmode: 'numeric', maxlength: '6', placeholder: 'Senha (6 números)' });
  const bt = h('button', { class: 'enviar', onclick: async () => {
    senha = inp.value.trim(); bt.disabled = true;
    try {
      const r = await post('entrar');
      // Login único (05/12): a senha do dia do Renato abre direto a área Devoluções (sessão de lá: 6 h).
      if (destinoDoPerfil(r.perfil)) { guardar('senha', senha); guardar('senha_em', String(Date.now())); location.href = destinoDoPerfil(r.perfil); return; }
      perfil = r.perfil;
      guardar('senha', senha); guardar('perfil', perfil); guardar('desde', String(Date.now()));
      await carregar(); telaInicio();
    } catch (e) { telaEntrar(MSG[e.message] || 'Sem conexão. Tente de novo.'); }
  } }, 'Entrar');
  inp.onkeydown = e => { if (e.key === 'Enter') bt.click(); };
  montar(h('img', { src: 'logo.png?v=202612041400', alt: 'Logo', class: 'logo' }),
    h('div', { class: 'card' }, h('h2', {}, 'Entrar'), h('p', { class: 'sub' }, 'Estoque e Devoluções: a sua senha abre a sua área.'), inp, msg && h('p', { class: 'erro' }, msg), bt));
}

async function carregar() {
  status.textContent = 'carregando…';
  dados = await post('listar', { v: 3 });
  perfil = dados.perfil; dados.bloco = dados.pacotes;
  await Promise.race([pesqPronta, new Promise(r => setTimeout(r, 5000))]); juntarPesq();  // 29/12
  status.textContent = '';
  document.getElementById('sair').hidden = false;
  document.getElementById('devol').hidden = !admin();
  pintarSino();
}
const mesAgora = () => mesDe(agoraSP());
const itensAtivos = () => dados.itens.filter(i => i.ativo);
const fisicos = () => itensAtivos().filter(i => !(i.kit || []).length);  // kit não tem estoque próprio
const porId = () => Object.fromEntries(dados.itens.map(i => [i.id, i]));
const nomeItem = i => i ? `${i.produto}${i.variante ? ' · ' + i.variante : ''}` : '';
const custosAPagar = () => (dados.custos || []).filter(c => c.prazo === 'sim' && !c.pago_em);

// ---------- Início ----------
function cifrao(valor = bonifMes(dados.compras, mesAgora()).total) {
  const p = dados.cfg.pessoas || [];
  const nomes = p[0] && p[1] ? `${p[0]} e ${p[1]}` : '2 pessoas';
  return h('div', { class: 'cifrao', id: 'cifrao' }, h('span', { class: 'ic' }, '💲'),
    h('div', {}, h('div', { class: 'sub' }, `Bonificação de ${nomeMes(mesAgora())}`),
      h('div', { class: 'v', id: 'cifrao-v' }, reais(valor)),
      h('div', { class: 'sub', id: 'cifrao-m' }, `${reais(valor / 2)} para cada (${nomes})`)));
}

const todasSaidas = () => [...(dados.saidas || []), ...(dados.saidas_antes || [])];  // saidas_antes: soma por item do que a tela não mostra
const saldoAgora = () => saldos(fisicos(), dados.contagens, dados.compras, dados.ajustes, todasSaidas(), dados.movimentos || []);
const negativas = () => coresNegativas(fisicos(), saldoAgora());
// Pacote devolvido sem pedido ou não achado há 15 dias (operador 09/12). Resolvido aqui some na hora; o Mac confirma em até 15 min.
const pacotesFeitos = new Set();
// Vínculo salvo na página das devoluções (11/12): sessionStorage, para sumir daqui antes de o Mac confirmar.
const pacoteVinculado = caso => { try { return !!sessionStorage.getItem('pacote:' + caso.split(':').pop()); } catch (e) { return false; } };
const pacotesAbertos = () => (dados.pacotes || []).filter(p => !pacotesFeitos.has(p.caso) && !pacoteVinculado(p.caso));
// Lacradas (operador 14/12): dois tópicos (motoboys × plataforma), caixa em cada uma e "selecionar todas"; os selecionados viram UM
// chamado com número único. Motoboys: cobrança da Yasmin na fatura (o Mac põe na planilha; nada é enviado). Plataforma: chamado lá.
const selLacradas = new Set(), ladoEscolhido = {}, statusChamado = {};
let filtroLac = 'todas';
function painelLote(lado, itens) {
  const caixas = () => [...app.querySelectorAll(`input[data-lado="${lado}"]`)];
  const todas = h('input', { type: 'checkbox', onchange: e => { itens.forEach(p => e.target.checked ? selLacradas.add(p.caso) : selLacradas.delete(p.caso));
    caixas().forEach(c => { c.checked = e.target.checked; }); } });
  const num = h('input', { type: 'text', placeholder: lado === 'plataforma' ? 'Número do chamado na plataforma' : 'Número do chamado (vazio = gerado)' });
  let certo = false;
  const [bt, msg] = botaoSalvar('Abrir 1 chamado com os selecionados', async () => {
    const sel = itens.filter(p => selLacradas.has(p.caso));
    if (!sel.length) throw new Error('marque ao menos um pedido');
    const id = idChamado(lado), numero = num.value.trim() || (lado === 'motoboys' ? id : '');
    if (!numero) throw new Error('escreva o número do chamado da plataforma');
    if (!certo) { certo = true; msg.textContent = `Abrir o chamado ${lado} nº ${numero} com ${sel.length} pedido(s)? Toque de novo para confirmar.`; throw NAO; }
    for (const p of sel) {  // um registro por pedido, todos com o mesmo chamado
      await post('pv_gravar', { caso_id: p.caso, dados: { pacote: { acao: 'lacrada', lado, chamado: id, numero } } });
      pacotesFeitos.add(p.caso); selLacradas.delete(p.caso);
    }
    telaPendencias(); });
  return h('div', { class: 'card' }, h('b', {}, `${LADOS[lado]} (${itens.length})`),
    h('label', { class: 'chk' }, todas, ' Selecionar todas'), num, bt, msg);
}
function cartaoLacrada(p) {
  const lado = ladoLacrada(p, ladoEscolhido), caixa = h('input', { type: 'checkbox', 'data-lado': lado, checked: selLacradas.has(p.caso),
    onchange: e => { e.target.checked ? selLacradas.add(p.caso) : selLacradas.delete(p.caso); } });
  const bLado = (l, txt) => h('button', { class: lado === l ? 'on' : 'sec', onclick: () => { ladoEscolhido[p.caso] = l; selLacradas.delete(p.caso); telaPendencias(); } }, txt);
  return h('div', { class: 'card' }, h('label', { class: 'chk' }, caixa, ' ', h('b', {}, p.titulo)),
    // 15/12: motoboys = cobrança automática da Yasmin (chamado nº, cobrado N vezes), fora do contador
    lado === 'motoboys' && h('div', {}, h('span', { class: 'tag' }, `🤖 ${textoCobranca(p, dados.pacotes)}`)), h('div', { class: 'sub' }, p.texto),
    h('div', { class: 'sub' }, `Envio: ${p.envio || 'não identificado'} · sugerido: ${p.lado === 'motoboys' ? 'motoboys' : 'plataforma'}`),
    h('div', { class: 'filtros' }, bLado('motoboys', 'Responsabilidade motoboys'), bLado('plataforma', 'Responsabilidade plataforma')));
}
function cartaoLote(p) {
  const n = contarChamado({ pedidos: (p.pedidos || []).map(x => ({ ...x, status: statusChamado[p.chamado + x.caso] || x.status })) });
  return h('div', { class: 'card' }, h('b', {}, `${p.titulo} · ${quando(p.em)}`),
    h('div', { class: 'sub' }, `${(p.pedidos || []).length} pedidos · ` + STATUS_CHAMADO.map(([k, t]) => `${t.toLowerCase()} ${n[k]}`).join(' · ')),
    p.lado === 'motoboys' ? h('div', { class: 'sub' }, '🤖 Em cobrança automática: a mensagem diária da Yasmin cobra até o pacote retornar (não conta nas pendências).')
      : h('div', { class: 'sub' }, 'Chamado aberto na plataforma: aguardando a resposta (não conta nas pendências).'),
    (p.pedidos || []).map(x => { const msg = h('span', { class: 'sub' });
      const gravar = async (st, ref) => { s.disabled = true; msg.textContent = ' salvando…';
        try { await post('pv_gravar', { caso_id: x.caso, dados: { pacote: pacoteChamado(p.chamado, st, ref) } });
          statusChamado[p.chamado + x.caso] = st; msg.textContent = ' salvo'; ref_.hidden = true; } catch (err) { msg.textContent = ' não salvou: ' + (err.message || err); }
        s.disabled = false; };
      // 15/12: "Descontou" nos motoboys pede a fatura (e a data do pagamento, opcional); sem número vale a do chamado
      const fat = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Fatura nº', size: 8 });
      const dia = h('input', { type: 'date', title: 'Data do pagamento (opcional)' });
      const ref_ = h('span', { hidden: true }, fat, dia, h('button', { onclick: () => gravar('descontou', referenciaDesconto(fat.value, dia.value)) }, 'Salvar'));
      const s = h('select', { onchange: e => { const st = e.target.value;
        if (st === 'descontou' && p.lado === 'motoboys') { ref_.hidden = false; msg.textContent = ''; fat.focus(); return; }
        ref_.hidden = true; gravar(st); } },
        STATUS_CHAMADO.map(([k, t]) => h('option', { value: k, selected: (statusChamado[p.chamado + x.caso] || x.status) === k }, t)));
      const cob = p.lado === 'motoboys' && x.cobrancas ? ` · cobrado ${x.cobrancas} ${Number(x.cobrancas) === 1 ? 'vez' : 'vezes'}` : '';  // 15/12
      return h('div', { class: 'linha' }, h('span', {}, `Pedido ${x.pedido}${cob}`), h('span', {}, s, ref_, msg)); }));
}
// Pesquisa parada à espera do operador (14/12): a esteira seguiu; o Mac tira daqui quando ele decide ou o produto é retomado.
// 15/12: em tópicos (problema, produto do fornecedor com a página do PDF, anúncios do ML com os links do ML e do Nubimetrics,
// a busca inteira no ML e o que decidir), como as perguntas do chat.
function cartaoPesqParada(p) {
  const t = topicosPesquisaParada(p), link = ([rot, url]) => h('a', { href: url, target: '_blank', rel: 'noopener' }, rot);
  const topico = (rot, ...v) => h('div', { style: 'margin-top:6px' }, h('b', {}, `${rot}: `), ...v);
  return h('div', { class: 'card' }, h('b', {}, p.titulo), h('div', { class: 'sub' }, `${p.folha ? 'Folha' : 'Produto'} parado desde ${dataBr(p.em)}`),
    t.problema && topico('Problema', t.problema),
    t.produto && topico('Produto do fornecedor', t.produto.texto,
      // 15/12: só a página, dentro do app (recorte do produto pequeno; toque abre a página inteira); o link do Drive fica de reserva
      t.produto.imagem && imagemPrivada(t.produto.imagem.recorte || t.produto.imagem.pagina, 'max-width:220px;max-height:220px;margin-top:4px;border-radius:4px', t.produto.imagem.pagina),
      t.produto.pdf && h('div', {}, '📄 ', t.produto.pdf.link ? link([`Catálogo inteiro no Drive: ${t.produto.pdf.texto}`, t.produto.pdf.link]) : `Catálogo: ${t.produto.pdf.texto} (só no Mac)`)),
    t.anuncios.length > 0 && topico('Anúncios do Mercado Livre', h('ul', { style: 'list-style:none;padding-left:0' }, t.anuncios.map(a =>
      h('li', { style: 'display:flex;gap:8px;align-items:flex-start;margin:6px 0' },
        a.foto ? h('img', { src: a.foto, alt: '', loading: 'lazy', style: 'width:56px;height:56px;object-fit:contain;flex:none;background:#fff;border-radius:4px' })
          : h('div', { style: 'width:56px;height:56px;flex:none' }),
        h('div', {}, a.texto,
          a.titulo && h('div', { class: 'sub' }, a.titulo),
          (a.links.length > 0 || a.caminho) && h('div', {}, ...a.links.flatMap((l, i) => [i ? ' · ' : '', link(l)]),
            a.caminho && h('span', { class: 'sub' }, `${a.links.length ? ' · ' : ''}${a.caminho}`))))))),
    t.busca && h('div', { style: 'margin-top:6px' }, '🔎 ', link(t.busca)),
    t.referencia && topico('Referência e margem', t.referencia),
    t.decidir && topico('O que decidir', t.decidir),
    pesqLista.decisao(p, t.opcoes));
}
// Pesquisa aguardando, sem limite (operador 29/12): a lista e a decisão moram em pesquisa_lista.js, carregado à parte. Se ele não
// vier (arquivo que faltou, internet), só essa lista avisa; login e o resto do app seguem.
let pesqLista = { juntar: (pacotes, indice) => [...(pacotes || []), ...(indice || []).map(x => ({ tipo: 'pesquisa', caso: `pesquisa:${x[0]}`, id: x[0] }))],
  corpo: itens => [h('p', { class: 'erro' }, `${itens.length} pesquisas esperam você, mas a lista não abriu.`), h('button', { class: 'enviar', onclick: () => location.reload() }, 'Tentar de novo')],
  decisao: () => null, respondida: () => false, marcas: () => [], limpar: () => {}, retomar: () => {}, doComeco: () => {} };
const pesqPronta = import('./pesquisa_lista.js?v=202612290404').then(m => {
  pesqLista = m.criarListaPesquisa({ h, post, dataBr: d => dataBr(d), cartaoInteiro: cartaoPesqParada, gruposMargem, letraOpcao, valorDecisao, idVisto, aoMudar: () => atualizarPend() });
  if (dados) { juntarPesq(); if (document.getElementById('pend-total')) telaPendencias(); }  // chegou depois da tela
}).catch(e => console.error('pesquisa_lista.js', e));
const juntarPesq = () => { if (!admin()) return; dados.pacotes = pesqLista.juntar(dados.bloco, dados.pesq); pesqLista.limpar(); };
window.addEventListener('online', () => pesqLista.retomar(true));
window.addEventListener('scroll', () => pesqLista.retomar(), { passive: true });
function cartaoPacote(p) {
  const chamado = p.tipo === 'chamado', disputa = p.tipo === 'disputa', num = h('input', { type: 'text', placeholder: 'Número do chamado' });
  let certo = false;
  const [bt, msg] = botaoSalvar(chamado ? 'Chamado aberto' : disputa ? 'Já resolvi' : 'Encerrar sem achar', async () => {
    if (!certo) { certo = true; msg.textContent = 'Toque de novo para confirmar.'; throw NAO; }
    await post('pv_gravar', { caso_id: p.caso, dados: { pacote: chamado ? { acao: 'chamado', numero: num.value.trim() } : { acao: disputa ? 'disputa' : 'encerrar' } } });
    pacotesFeitos.add(p.caso); telaPendencias(); });
  return h('div', { class: 'card' }, h('b', {}, p.titulo), h('div', { class: 'sub' }, p.texto),
    chamado ? num : disputa ? null : h('button', { class: 'enviar', onclick: () => irDevolucoes(p.caso) }, 'Ver o pacote e achar o pedido'), bt, msg);
}
// ---------- Recebimento a prazo (operador 11/12): parte da compra que não chegou fica fora do saldo até tocar "Chegou" ----------
const hojeSP = () => agoraSP().slice(0, 10);
const dataBr = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : 'sem data';
const pedidoNum = c => `#${String(c.grupo || c.id).slice(-6).toUpperCase()}`;
const pendEntrada = () => pendentesEntrada(dados.ajustes || [], hojeSP());
const atrasadosEntrada = () => pendEntrada().filter(p => p.atrasado);
function receberDepois(g, depois) {
  const its = porId(), feitos = new Set((dados.ajustes || []).map(a => a.id));
  const ls = g.filter(x => x.item_id && !feitos.has(idPendente(x.id, 's'))).map(x => ({ x, qtd: h('input', { type: 'tel', inputmode: 'numeric', value: String(x.qtd) }) }));
  const data = h('input', { type: 'date', min: hojeSP() });
  const [bt, msg] = botaoSalvar('Salvar: receber depois', async () => {
    if (!data.value) throw new Error('escolha a data prevista');
    const marcar = ls.map(l => ({ x: l.x, q: inteiro(l.qtd.value) || 0 })).filter(l => l.q > 0);
    if (!marcar.length) throw new Error('quantidade');
    for (const l of marcar) {
      if (l.q > Number(l.x.qtd)) throw new Error(`${nomeItem(its[l.x.item_id])}: a compra tem só ${l.x.qtd}`);
      // Contagem depois da compra já deixou de fora o que não chegou: tirar de novo contaria duas vezes.
      if (dados.contagens.some(c => c.item_id === l.x.item_id && c.em > l.x.em)) throw new Error(`${nomeItem(its[l.x.item_id])} foi contado depois desta compra: a contagem já deixou de fora o que não chegou`);
    }
    for (const l of marcar) await post('ajuste', { id: idPendente(l.x.id, 's'), item_id: l.x.item_id, qtd: -l.q, motivo: `Pendente de entrada: chega ${data.value} (pedido ${pedidoNum(l.x)})` });
    fechar(); await carregar(); depois(); plim();
  });
  const fechar = abrirModal(h('b', {}, `📦 Receber depois · pedido ${pedidoNum(g[0])}`),
    h('p', { class: 'sub' }, 'Quantas unidades ainda não chegaram? Elas ficam fora do estoque até você tocar em "Chegou".'),
    ls.length ? ls.map(l => [h('label', {}, nomeItem(its[l.x.item_id])), l.qtd]) : h('p', { class: 'sub' }, 'Nada para marcar.'),
    h('label', {}, 'Data prevista de chegada'), data, bt, msg);
}
function botaoChegou(p, depois) {
  if (!admin()) return null;
  let certo = false;
  const [bt, msg] = botaoSalvar('✅ Chegou', async () => {
    if (!certo) { certo = true; msg.textContent = `Entram ${p.qtd} un no estoque agora. Toque de novo para confirmar.`; throw NAO; }
    await post('ajuste', { id: idPendente(p.compra_id, 'e'), item_id: p.item_id, qtd: p.qtd, motivo: `Entrada: chegou (pendente desde ${quando(p.em)})` });
    await carregar(); depois(); plim(); });
  return [bt, msg];
}
const cartaoPendEntrada = (p, depois) => h('div', { class: 'card' }, h('div', { class: 'linha' }, h('b', {}, nomeItem(porId()[p.item_id])), h('b', {}, `${p.qtd} un`)),
  h('div', { class: p.atrasado ? 'erro' : 'sub' }, `🔒 Pendente de entrada · chega ${dataBr(p.chega)}${p.atrasado ? ' · passou da data' : ''} · marcado ${quando(p.em)}`), botaoChegou(p, depois));

// 15/12 (operador: "81 e eu travo"): o número conta só o que é NOVO e precisa dele agora (pendencias.js REGRAS_PEND + "visto").
// O visto fica no aparelho (localStorage) e vai ao Mac (pv_controle aviso_ok "visto:…"), que o devolve em robos.pend_vistos.
const VISTO_LOCAL = 'pend_vistos';
const vistosLocais = () => { try { const v = JSON.parse(guardado(VISTO_LOCAL) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const vistosPend = () => new Set([...vistosLocais(), ...(((dados && dados.robos) || {}).pend_vistos || [])]);
const novosAoAbrir = new Set();  // eram novos quando a categoria abriu: o cartão mostra "novo"
function marcarVistos(ids) {
  const ja = vistosPend(), novos = ids.filter(i => !ja.has(i));
  if (!novos.length) return;
  guardar(VISTO_LOCAL, JSON.stringify([...vistosLocais(), ...novos].slice(-1500)));
  (async () => { for (const v of lotesVisto(novos)) { try { await post('pv_controle', { chave: 'aviso_ok', valor: v }); } catch (e) { return; } } })();
}
const contagemAgora = () => contagemPend(categoriasPend(), vistosPend(), hojeSP(), ladoEscolhido);
const pendencias = () => totalNovas(contagemAgora());  // mesma conta da tela de Pendências

function telaInicio() {
  const b = (txt, fn) => h('button', { onclick: fn }, txt);
  const pend = pendencias();
  const bPend = b(`⚠️ Pendências${pend ? ` (${pend})` : ''}`, ir(() => { pendAberta = null; telaPendencias(); }));
  montar(cifrao(),
    // Victor (operador 09/12): ordem do dia a dia dele, Pendências por último. Admin: ordem do operador de 10/12.
    h('div', { class: 'grande' }, admin() ? [
      b('🧠 Central pós-venda', () => { location.href = 'central/'; }), bPend,
      b('🔎 Pesquisa de produto', ir(telaPesquisa)), b('🛒 Compras', ir(telaComprei)), b('💸 Paguei um custo', ir(telaCusto)),
      b('📦 Estoque', ir(telaEstoque)), b('🔄 Enviado outra cor', ir(telaCorTrocada)), b('↩️ Devoluções', () => irDevolucoes()),
      b('📋 Contar estoque', ir(telaContar)), b('🧾 Compras lançadas', ir(telaCompras)), b('➕➖ Ajuste de estoque', ir(telaAjuste)),
      b(`🛵 Motoboys${(contarMotoboys(campoMotoboys()).falha || 0) ? ` (${contarMotoboys(campoMotoboys()).falha} falhas)` : ''}`, ir(telaMotoboys)),
      b('⚙️ Controles', ir(telaControles)), b('🗂️ Base', ir(telaBase)), b('📊 Financeiro', ir(telaFinanceiro)),
      b(`🛠️ Erros do sistema${errosAbertos(listaErros(), errosResolvidos).length ? ` (${errosAbertos(listaErros(), errosResolvidos).length})` : ''}`, ir(telaErros)),
    ] : [
      // 14/12: as pendências do Victor estão no sininho do topo (sem botão Pendências e sem a contagem aqui)
      b('🔎 Pesquisa de produto', ir(telaPesquisa)), b('🛒 Compras', ir(telaComprei)), b('💸 Paguei um custo', ir(telaCusto)),
      b('🔄 Enviado outra cor', ir(telaCorTrocada)), b('📦 Estoque', ir(telaEstoque)), b('🧾 Histórico de compras', ir(telaCompras)),
      b('📋 Contar estoque', ir(telaContar)),
    ]),
    h('p', { class: 'sub' }, admin() ? 'Você entrou como administrador.' : 'Você entrou como Victor.'));
}

// plim + valor subindo (operador 04/12)
function plim() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [[1318.5, 0], [1760, 0.09]].forEach(([f, t]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.5);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.55);
    });
  } catch (e) {}
}
function subir(de, ate, ganho) {
  plim();
  const box = document.getElementById('cifrao'), v = document.getElementById('cifrao-v'), m = document.getElementById('cifrao-m');
  if (ganho > 0) { const voa = h('div', { class: 'voa' }, '+ ' + reais(ganho)); document.body.append(voa); setTimeout(() => voa.remove(), 1500); }
  if (!box) return;
  box.classList.remove('sobe'); void box.offsetWidth; box.classList.add('sobe');
  const t0 = performance.now(), dur = 1200;
  const passo = t => { const k = Math.min(1, (t - t0) / dur), x = de + (ate - de) * (1 - Math.pow(1 - k, 3));
    v.textContent = reais(x); m.textContent = m.textContent.replace(/^[^p]*para/, `${reais(x / 2)} para`);
    if (k < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
}

// ---------- comprovante ----------
async function lerComprovante(arq) {
  if (!arq) return null;
  if (arq.type === 'application/pdf') {
    if (arq.size > 10 * 1048576) throw new Error('PDF maior que 10 MB');
    return { tipo: 'application/pdf', base64: await paraBase64(arq) };
  }
  if (!arq.type.startsWith('image/')) throw new Error('mande foto ou PDF');
  const img = await createImageBitmap(arq);
  const d = reduzirDims(img.width, img.height);
  const c = document.createElement('canvas'); c.width = d.w; c.height = d.h;
  c.getContext('2d').drawImage(img, 0, 0, d.w, d.h);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.7));
  return { tipo: 'image/jpeg', base64: await paraBase64(blob) };
}
const paraBase64 = blob => new Promise((ok, erro) => { const r = new FileReader();
  r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = erro; r.readAsDataURL(blob); });
// Comprovante: escolher arquivo ou colar o print (operador 05/12). A prazo e parcelado no cartão quando pedidos.
async function doClipboard() {
  if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('este navegador não deixa colar: use "Escolher arquivo"');
  for (const it of await navigator.clipboard.read()) {
    const t = it.types.find(x => x.startsWith('image/') || x === 'application/pdf');
    if (t) { const b = await it.getType(t); return new File([b], t === 'application/pdf' ? 'colado.pdf' : 'colado.png', { type: t }); }
  }
  throw new Error('não há imagem nem PDF copiado');
}
function campoComprovante(comPrazo = false, comParcelas = false, comParcial = false, rotulo = 'Comprovante (foto ou PDF)') {
  let colado = null;
  const nome = h('div', { class: 'sub' }), erro = h('p', { class: 'erro' });
  const inp = h('input', { type: 'file', accept: 'image/*,application/pdf', hidden: true, onchange: () => { colado = null; mostrar(); } });
  const arquivo = () => colado || inp.files[0] || null;
  const mostrar = () => { const a = arquivo(); nome.textContent = a ? `✓ ${a.name === 'colado.png' || a.name === 'colado.pdf' ? 'comprovante colado' : a.name}` : 'Nenhum comprovante.'; };
  // iPhone (05/12): o Safari só entrega a imagem se a pessoa tocar no balão "Colar" que ele mostra; se negar ou não
  // aparecer, abre um quadro para tocar e segurar → Colar (evento de colar do próprio teclado, que sempre funciona).
  const quadro = h('div', { class: 'colar', contenteditable: 'true', hidden: true }, 'Toque e segure aqui e escolha "Colar"');
  quadro.addEventListener('paste', e => {
    e.preventDefault();
    const f = [...(e.clipboardData ? e.clipboardData.items : [])].map(i => i.kind === 'file' ? i.getAsFile() : null)
      .find(f => f && (f.type.startsWith('image/') || f.type === 'application/pdf'));
    if (!f) { erro.textContent = 'O que foi colado não é imagem nem PDF.'; return; }
    colado = new File([f], f.type === 'application/pdf' ? 'colado.pdf' : 'colado.png', { type: f.type });
    inp.value = ''; erro.textContent = ''; quadro.hidden = true; mostrar();
  });
  const colar = h('button', { class: 'sec', onclick: async () => { erro.textContent = '';
    try { colado = await doClipboard(); inp.value = ''; quadro.hidden = true; mostrar(); }
    catch (e) { quadro.hidden = false; quadro.focus();
      erro.textContent = /não há imagem/.test(e.message) ? e.message : 'Não deu para colar direto: toque e segure no quadro abaixo e escolha "Colar".'; } } }, '📋 Colar');
  const escolher = h('button', { class: 'sec', onclick: () => inp.click() }, '📎 Arquivo');
  const chk = h('input', { type: 'checkbox' });
  // A prazo (operador 04/12, sem vencimento): vira débito com o fornecedor; quando pagar, anexa o comprovante em Pendências.
  const prazo = comPrazo ? h('label', { class: 'chk' }, chk, ' A prazo (pagar depois)') : null;
  // Compra parcial (operador 07/12): uma parte paga agora (com este comprovante) e o resto a prazo, pago depois em Pendências.
  const chkParc = h('input', { type: 'checkbox' }), valorParc = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Valor pago agora (R$)', hidden: true });
  chkParc.onchange = () => { valorParc.hidden = !chkParc.checked; if (chkParc.checked) chk.checked = false; else valorParc.value = ''; };
  chk.addEventListener('change', () => { if (chk.checked) { chkParc.checked = false; valorParc.hidden = true; valorParc.value = ''; } });
  const parcialEl = comParcial ? h('div', {}, h('label', { class: 'chk' }, chkParc, ' Compra parcial (parte paga agora, o resto depois)'), valorParc) : null;
  const parcial = () => (comParcial && chkParc.checked ? numero(valorParc.value) || 0 : 0);
  const parc = h('input', { type: 'checkbox' }), nParc = h('input', { type: 'tel', inputmode: 'numeric', placeholder: 'Nº de parcelas', hidden: true });
  parc.onchange = () => { nParc.hidden = !parc.checked; if (!parc.checked) nParc.value = ''; };
  const parcelas = () => (comParcelas && parc.checked ? inteiro(nParc.value) || 0 : 0);
  mostrar();
  return { el: h('div', {}, h('label', {}, rotulo), h('div', { class: 'opcoes' }, colar, escolher), inp, quadro, nome, erro, prazo, parcialEl,
      comParcelas && h('label', { class: 'chk' }, parc, ' Parcelado no cartão'), comParcelas && nParc),
    arquivo, prazo: () => (comPrazo && (chk.checked || (comParcial && chkParc.checked)) ? 'sim' : ''), parcelas, parcial,
    conferir: (total = Infinity) => {
      if (comParcelas && parc.checked && !(parcelas() > 1 && parcelas() <= 24)) throw new Error('número de parcelas (2 a 24)');
      if (comParcial && chkParc.checked) {
        if (!(parcial() > 0)) throw new Error('valor pago agora');
        if (parcial() >= total) throw new Error('o valor pago agora é o total: desmarque "compra parcial"');
        if (!arquivo()) throw new Error('cole ou escolha o comprovante da parte paga');
      }
    } };
}

// Dupla confirmação (operador 04/12): lançamento não pode ser alterado depois; mostra o registro e pede o ok.
const NAO = new Error('');
function confirmar(titulo, linhas, sempre = false, aviso = 'Confirma que deseja lançar este registro? Depois de lançado não poderá ser alterado.') {
  if (admin() && !sempre) return Promise.resolve(true);  // só o Victor confirma (operador 04/12)
  return new Promise(ok => {
    let decidido = false;
    const fim = v => { if (decidido) return; decidido = true; fechar(); ok(v); };
    const fechar = abrirModal(h('b', {}, titulo),
      h('p', { class: 'erro' }, aviso),
      h('div', { class: 'card' }, linhas.map(([k, v]) => h('div', { class: 'linha' }, h('span', { class: 'sub' }, k), h('b', {}, v)))),
      h('button', { class: 'enviar', onclick: () => fim(true) }, 'Confirmo, lançar'),
      h('button', { class: 'sec enviar', onclick: () => fim(false) }, 'Voltar e corrigir'));
    const m = document.querySelector('.modal'); m.addEventListener('click', e => { if (e.target === m) fim(false); });
  });
}

// Envia com o mesmo id até dar certo (toque duplo ou rede ruim não duplica: o servidor ignora id repetido).
function botaoSalvar(texto, acao) {
  const msg = h('p', { class: 'erro' });
  const bt = h('button', { class: 'enviar', onclick: async () => {
    bt.disabled = true; msg.textContent = ''; const antes = bt.textContent; bt.textContent = 'Salvando…';
    try { await acao(); } catch (e) { if (e !== NAO) msg.textContent = 'Não salvou: ' + (e.message || e) + '. Toque de novo.'; bt.disabled = false; bt.textContent = antes; }
  } }, texto);
  return [bt, msg];
}

// ---------- Comprei (operador 05/12: volta ao formato de antes, uma compra por vez; sem pedido, fornecedor nem trava) ----------
// Compra com vários produtos no mesmo pagamento (operador 05/12): o 1º produto define a prazo/parcelado e o comprovante;
// depois "Compra em andamento" junta os produtos (mesmo grupo) e aceita mais comprovantes. Sem fornecedor, código nem trava.
function telaComprei(compra = null) {
  const base = novoId('c');
  let produto = null, item = null, emb = null, outro = false, fileId = null, n = 0;
  // Carrinho (operador 05/12): os produtos entram numa lista antes de salvar; "Salvar compra" grava tudo de uma vez.
  const carrinho = [];
  const lista = h('div'), rodape = h('div');
  const comp = compra ? { el: null, arquivo: () => null, prazo: () => compra.prazo, parcelas: () => compra.parcelas, parcial: () => Number(compra.pago_parcial) || 0, conferir: () => {} }
    : campoComprovante(true, true, true);
  const caixa = h('div');
  const produtos = [...new Set(fisicos().map(i => i.produto))];
  const variantes = p => fisicos().filter(i => i.produto === p);
  // Caixa mista (Alaxe): a caixa vem com várias cores; escolhe "como veio" antes e lança uma linha por cor.
  const mista = p => variantes(p).length > 1 && variantes(p).some(i => i.padrao_caixa !== '' && i.padrao_caixa != null);
  const embsDe = i => [...(i.embalagens || []), { nome: 'Avulso', un: 1 }];
  const desenhar = () => {
    const filhos = [h('h2', {}, '1. Produto'),
      h('div', { class: 'opcoes' }, produtos.map(p => h('button', { class: p === produto && !outro ? 'on' : 'sec',
        onclick: () => { produto = p; outro = false; const vs = variantes(p); item = vs.length === 1 ? vs[0] : null; emb = null; desenhar(); } }, p)),
        h('button', { class: outro ? 'on' : 'sec', onclick: () => { outro = true; produto = null; item = null; emb = { nome: 'Avulso', un: 1 }; desenhar(); } }, 'Outro'))];
    if (outro) filhos.push(h('label', {}, 'Nome do produto'), outroInp, campoEquipe());
    if (produto && mista(produto)) {
      const vs = variantes(produto), e0 = embsDe(vs[0]);
      filhos.push(h('h2', {}, '2. Como veio'), h('div', { class: 'opcoes' }, e0.map(e => h('button', { class: emb && emb.nome === e.nome ? 'on' : 'sec',
        onclick: () => { emb = e; desenhar(); } }, e.un > 1 ? `${e.nome} (${e.un})` : e.nome))));
      if (emb) desenharMista(filhos, vs);
    } else {
      if (produto && variantes(produto).length > 1) filhos.push(h('h2', {}, '2. Variante'), h('div', { class: 'opcoes' }, variantes(produto).map(v =>
        h('button', { class: v === item ? 'on' : 'sec', onclick: () => { item = v; emb = null; desenhar(); } }, v.variante || v.produto))));
      if (item) {
        const es = embsDe(item);
        if (!emb) emb = es[es.length > 1 ? es.length - 2 : 0];  // padrão: a maior caixa; só avulso quando não tem caixa
        if (es.length > 1) filhos.push(h('h2', {}, 'Como veio'), h('div', { class: 'opcoes' }, es.map(e => h('button', { class: emb.nome === e.nome ? 'on' : 'sec',
          onclick: () => { emb = e; desenhar(); } }, e.un > 1 ? `${e.nome} (${e.un})` : e.nome))));
      }
      if (item || outro) desenharSimples(filhos);
    }
    caixa.replaceChildren(...filhos.flat(3).filter(x => x != null && x !== false));
  };
  // Item da equipe (operador 09/12): no "Outro", Sim = é de alguém da equipe (desconto no fim do mês); Não = da empresa.
  const outroInp = h('input', { type: 'text', id: 'outro_nome', maxlength: '80' });
  let equipe = null; const pessoaInp = h('input', { type: 'text', id: 'pessoa', maxlength: '40', list: 'pessoas_equipe', placeholder: 'Nome de quem pegou' });
  const nomesEquipe = () => [...new Set([...(dados.cfg.pessoas || []), ...dados.compras.map(c => c.pessoa)].map(x => String(x || '').trim()).filter(Boolean))];
  function campoEquipe() {
    const sim = h('button', { class: equipe === true ? 'on' : 'sec', onclick: () => { equipe = true; desenhar(); } }, 'Sim');
    const nao = h('button', { class: equipe === false ? 'on' : 'sec', onclick: () => { equipe = false; pessoaInp.value = ''; desenhar(); } }, 'Não (é da empresa)');
    return [h('label', {}, 'É de alguém da equipe (descontar)?'), h('div', { class: 'opcoes' }, sim, nao),
      equipe === true && [h('label', {}, 'De quem'), pessoaInp, h('datalist', { id: 'pessoas_equipe' }, nomesEquipe().map(n => h('option', { value: n })))]];
  }
  const limparProduto = () => { produto = null; item = null; emb = null; outro = false; equipe = null; pessoaInp.value = ''; outroInp.value = ''; desenhar(); desenharLista(); window.scrollTo(0, 0); };
  const adicionar = linhas => { carrinho.push(...linhas); plim(); limparProduto(); };
  const desenharLista = () => {
    const tot = carrinho.reduce((a, l) => a + l.qtd * l.preco, 0), un = carrinho.reduce((a, l) => a + l.qtd, 0);
    lista.replaceChildren(...(carrinho.length ? [h('h2', {}, `Nesta compra (${carrinho.length})`), h('div', { class: 'card' },
      carrinho.map((l, k) => h('div', { class: 'linha' }, h('span', {}, l.nome, h('div', { class: 'sub' }, `${l.qtd} un × ${reais(l.preco)}`)),
        h('span', {}, h('b', {}, reais(l.qtd * l.preco)), ' ', h('button', { class: 'sec', onclick: () => { carrinho.splice(k, 1); desenharLista(); } }, '✕')))),
      h('div', { class: 'linha' }, h('b', {}, `Total: ${un} un`), h('b', {}, reais(tot))))] : []));
    salvar.disabled = !carrinho.length;
    salvar.textContent = carrinho.length ? `Salvar compra (${carrinho.length} produto${carrinho.length > 1 ? 's' : ''})` : 'Salvar compra';
  };

  const grupo = compra ? compra.grupo : base;
  const fimCompra = async (antes, ganho) => {
    await carregar();
    const c = compra || { grupo, prazo: comp.prazo(), parcelas: comp.parcelas() || '', pago_parcial: comp.parcial() || '' };
    telaCompraAtual(c); subir(antes, bonifMes(dados.compras, mesAgora()).total, ganho);
  };
  // Parcelado no cartão e a prazo ficam na própria compra (operador 05/12); as cores da mesma compra levam o mesmo grupo.
  const extra = () => ({ file_id: fileId || (compra && compra.file_id) || '', prazo: comp.prazo(), parcelas: comp.parcelas() || '', grupo, pago_parcial: comp.parcial() || '' });
  const pagamento = () => comp.parcial() ? `PARCIAL: ${reais(comp.parcial())} pago agora, o resto a prazo` : comp.prazo() ? 'A PRAZO (anexar o pagamento depois)'
    : compra ? 'o da compra' : (comp.arquivo() ? comp.arquivo().name : 'sem comprovante');
  const enviarArquivo = async () => { if (!fileId && comp.arquivo()) { const a = await lerComprovante(comp.arquivo()); fileId = (await post('arquivo', a)).file_id; } };

  function desenharSimples(filhos) {
    const avulso = emb.un === 1;
    const sug = item && item.sugerido ? String(item.sugerido) : '';
    const qtd = h('input', { type: 'tel', inputmode: 'numeric', id: 'qtd', value: avulso ? sug : '1' });
    const preco = h('input', { type: 'text', inputmode: 'decimal', id: 'preco', value: item && item.custo_atual ? String(item.custo_atual).replace('.', ',') : '' });
    const prev = h('div', { class: 'prev' });
    const atualizar = () => {
      const q = inteiro(qtd.value), p = numero(preco.value), un = q > 0 ? q * emb.un : 0;
      if (!item || !un || !p) { prev.textContent = un ? `${un} unidades` : ''; prev.hidden = !un; return; }
      const b = bonifCompra(item, un, p, dados.cfg); prev.hidden = false;
      prev.textContent = `${un} unidades · ${reais(un * p)} · bonificação ${reais(b.total)} (${reais(b.un)} por unidade)`;
    };
    qtd.oninput = preco.oninput = atualizar;
    const [bt, msg] = botaoSalvar('+ Adicionar à compra', async () => {
      const q = inteiro(qtd.value), p = numero(preco.value);
      const nome = outro ? (document.getElementById('outro_nome').value || '').trim() : '';
      if (outro && !nome) throw new Error('escreva o nome do produto');
      if (outro && equipe === null) throw new Error('responda se é de alguém da equipe');
      const pessoa = outro && equipe ? pessoaInp.value.trim() : '';
      if (outro && equipe && !pessoa) throw new Error('escreva de quem é');
      if (!(q > 0)) throw new Error('quantidade');
      if (!p) throw new Error('preço por unidade');
      const un = q * emb.un;
      adicionar([{ id: `${base}-${++n}`, item_id: item ? item.id : '', outro_nome: nome, qtd: un, preco: p, equipe: pessoa ? 'sim' : '', pessoa,
        nome: (item ? nomeItem(item) : `Outro: ${nome}`) + (avulso ? '' : ` (${q} × ${emb.nome})`) + (pessoa ? ` · descontar de ${pessoa}` : '') }]);
    });
    filhos.push(h('label', {}, avulso ? 'Quantas unidades' : `Quantas (${emb.nome.toLowerCase()} de ${emb.un})`), qtd,
      h('label', {}, 'Preço por unidade (R$)'), preco, prev, bt, msg);
    setTimeout(atualizar, 0);
  }

  function desenharMista(filhos, vs) {
    const avulso = emb.un === 1;
    const caixas = h('input', { type: 'tel', inputmode: 'numeric', value: '1' });
    const campos = {};
    const linhas = h('div', { class: 'card' });
    const total = h('div', { class: 'prev' });
    const preco = h('input', { type: 'text', inputmode: 'decimal', value: vs[0].custo_atual ? String(vs[0].custo_atual).replace('.', ',') : '' });
    // Avulsas a mais com outro preço na mesma compra/Pix (operador 04/12: caixa a R$ 26 + 20 brancas a R$ 30).
    const extras = {}, linhasExtra = h('div', { class: 'card' }), precoExtra = h('input', { type: 'text', inputmode: 'decimal' });
    const blocoExtra = h('div', { hidden: true }, h('label', {}, 'Avulsas a mais (de cada cor)'), linhasExtra, h('label', {}, 'Preço por unidade das avulsas (R$)'), precoExtra);
    // Caixa de marcar (operador 04/12 20h): desmarcar limpa e volta, sem refazer a compra.
    const marcaExtra = h('input', { type: 'checkbox', onchange: () => { blocoExtra.hidden = !marcaExtra.checked;
      if (!marcaExtra.checked) { Object.values(extras).forEach(i => { i.value = ''; }); precoExtra.value = ''; somar(); } } });
    const somar = () => {
      const t = Object.values(campos).reduce((a, i) => a + (inteiro(i.value) || 0), 0), p = numero(preco.value);
      const te = Object.values(extras).reduce((a, i) => a + (inteiro(i.value) || 0), 0), pe = numero(precoExtra.value);
      total.textContent = `Total: ${t + te} unidades` + (p ? ` · ${reais(t * p + te * (pe || 0))}` : '') + (!avulso ? ` (caixa: ${(inteiro(caixas.value) || 0) * emb.un})` : '');
    };
    const preencher = () => { const d = distribuirCaixa(vs, inteiro(caixas.value) || 0); for (const v of vs) campos[v.id].value = avulso ? '' : String(d[v.id] || ''); somar(); };
    for (const v of vs) { const inp = h('input', { type: 'tel', inputmode: 'numeric', oninput: somar }); campos[v.id] = inp;
      linhas.append(h('div', { class: 'linha' }, h('span', {}, v.variante), inp));
      const ex = h('input', { type: 'tel', inputmode: 'numeric', oninput: somar }); extras[v.id] = ex;
      linhasExtra.append(h('div', { class: 'linha' }, h('span', {}, v.variante), ex)); }
    caixas.oninput = preencher; preco.oninput = somar; precoExtra.oninput = somar;
    const abrirExtra = h('label', { class: 'chk' }, marcaExtra, ' Avulsas com outro preço nesta compra');
    const [bt, msg] = botaoSalvar('+ Adicionar à compra', async () => {
      const p = numero(preco.value); if (!p) throw new Error('preço por unidade');
      const ls = vs.map(v => ({ v, q: campos[v.id].value.trim() === '' ? 0 : inteiro(campos[v.id].value) }));
      if (ls.some(l => l.q === null)) throw new Error('use só números inteiros');
      const usar = ls.filter(l => l.q > 0).map(l => ({ ...l, p, sufixo: '' }));
      const le = vs.map(v => ({ v, q: extras[v.id].value.trim() === '' ? 0 : inteiro(extras[v.id].value) }));
      if (le.some(l => l.q === null)) throw new Error('avulsas: use só números inteiros');
      const pe = numero(precoExtra.value), usarEx = le.filter(l => l.q > 0);
      if (usarEx.length && !pe) throw new Error('preço das avulsas');
      usarEx.forEach(l => usar.push({ ...l, p: pe, sufixo: 'x' }));
      if (!usar.length) throw new Error('quantidade por cor');
      const k = ++n;
      adicionar(usar.map(l => ({ id: `${base}-${k}-${l.v.id.replace(/[^a-z0-9]/gi, '')}${l.sufixo}`, item_id: l.v.id, outro_nome: '', qtd: l.q, preco: l.p,
        nome: `${nomeItem(l.v)}${l.sufixo ? ' (avulsa)' : ''}` })));
    });
    if (!avulso) filhos.push(h('label', {}, `Quantas caixas (de ${emb.un})`), caixas);
    filhos.push(h('label', {}, avulso ? 'Quantas de cada cor' : 'Quantas vieram de cada cor (ajuste se vier diferente)'), linhas,
      h('label', {}, avulso ? 'Preço por unidade (R$)' : 'Preço por unidade da caixa (R$)'), preco, !avulso && abrirExtra, !avulso && blocoExtra, total, bt, msg);
    setTimeout(preencher, 0);
  }

  const [salvar, msgSalvar] = botaoSalvar('Salvar compra', async () => {
    if (!carrinho.length) throw new Error('adicione pelo menos um produto');
    comp.conferir(carrinho.reduce((a, l) => a + l.qtd * l.preco, 0));
    const its = porId(), bon = l => (its[l.item_id] ? bonifCompra(its[l.item_id], l.qtd, l.preco, dados.cfg).total : 0);
    const tot = carrinho.reduce((a, l) => a + l.qtd * l.preco, 0), un = carrinho.reduce((a, l) => a + l.qtd, 0);
    if (!(await confirmar('Lançar compra', [...carrinho.map(l => [l.nome, `${l.qtd} un × ${reais(l.preco)}`]),
      ['Total', `${un} un · ${reais(tot)}`], ['Bonificação', reais(carrinho.reduce((a, l) => a + bon(l), 0))],
      ...(comp.parcelas() ? [['Parcelado', `${comp.parcelas()}x no cartão`]] : []), ['Comprovante', pagamento()]]))) throw NAO;
    await enviarArquivo();
    const antes = bonifMes(dados.compras, mesAgora()).total;
    let ganho = 0;
    for (const l of carrinho) {  // ids fixos: tocar de novo depois de uma falha não duplica
      const r = await post('compra', { id: l.id, item_id: l.item_id, outro_nome: l.outro_nome, qtd: l.qtd, preco: l.preco, equipe: l.equipe || '', pessoa: l.pessoa || '', ...extra() });
      ganho += r.bonif ? r.bonif.total : 0;
    }
    await fimCompra(antes, ganho);
  });
  rodape.replaceChildren(...[comp.el, salvar, msgSalvar].filter(Boolean));
  desenhar(); desenharLista();
  let hist = historicoCompras();
  montar(h('h2', {}, compra ? '🛒 Mais produtos nesta compra' : '🛒 Compras'), lista, caixa, h('h2', {}, 'Pagamento'), rodape,
    h('button', { class: 'sec enviar', onclick: () => compra ? telaCompraAtual(compra) : voltarInicio() }, compra ? 'Voltar à compra' : 'Voltar'), hist);
  carregar().then(() => { if (!hist.isConnected) return; const novo = historicoCompras(); hist.replaceWith(novo); hist = novo; }).catch(() => {});  // o que outra pessoa lançou agora
}

function telaCompraAtual(compra) {
  const its = porId();
  const ls = dados.compras.filter(c => (c.grupo || c.id) === compra.grupo);
  const total = ls.reduce((a, c) => a + Number(c.qtd) * Number(c.preco), 0), un = ls.reduce((a, c) => a + Number(c.qtd), 0);
  const comps = [...new Set(ls.flatMap(c => [c.file_id, ...(c.comprovantes || [])]).filter(Boolean))];
  compra.file_id = comps[0] || '';
  const comp = campoComprovante();
  const [anexar, msgA] = botaoSalvar('Anexar este comprovante', async () => {
    if (!comp.arquivo()) throw new Error('cole ou escolha o comprovante');
    const f = (await post('arquivo', await lerComprovante(comp.arquivo()))).file_id;
    await post('compra_comprovante', { grupo: compra.grupo, file_id: f }); await carregar(); telaCompraAtual(compra); plim();
  });
  montar(h('h2', {}, '✅ Compra salva'),
    h('div', {}, compra.prazo === 'sim' && h('span', { class: 'tag' }, Number(compra.pago_parcial) > 0
      ? `PARCIAL · pago ${reais(compra.pago_parcial)} · falta ${reais(total - Number(compra.pago_parcial))}` : 'A PRAZO · a pagar'), ' ', Number(compra.parcelas) > 1 && h('span', { class: 'tag' }, `${compra.parcelas}x no cartão`)),
    tagJunto(ls[0] || {}, compra.grupo),
    h('div', { class: 'card' }, ls.map(c => h('div', { class: 'linha' },
        h('span', {}, c.item_id ? nomeItem(its[c.item_id]) : `Outro: ${c.outro_nome}${c.equipe === 'sim' ? ` · descontar de ${c.pessoa}` : ''}`, h('div', { class: 'sub' }, `${c.qtd} un × ${reais(c.preco)} · bonificação ${reais(c.bonif_total)}`)),
        h('b', {}, reais(Number(c.qtd) * Number(c.preco))))),
      h('div', { class: 'linha' }, h('b', {}, `Total: ${un} un`), h('b', {}, reais(total)))),
    h('button', { class: 'enviar', onclick: () => telaComprei(compra) }, '+ Adicionar mais produtos nesta compra'),
    tagsEntrada(ls), botaoReceberDepois(ls, () => telaCompraAtual(compra)),
    h('h2', {}, `Comprovantes (${comps.length})`),
    admin() && comps.map((f, i) => h('button', { class: 'sec', onclick: () => verComprovante(f) }, `ver ${i + 1}`)),
    compra.prazo === 'sim' ? h('p', { class: 'sub' }, 'A prazo: o comprovante do pagamento entra depois, em Pendências.') : [comp.el, anexar, msgA],
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Concluir compra'));
}

// ---------- Custo ----------
function telaCusto(mes = mesAgora()) {
  const id = novoId('k');
  let cat = null, fileId = null;
  const comp = campoComprovante(true, true);
  const valor = h('input', { type: 'text', inputmode: 'decimal' });
  const motivo = h('input', { type: 'text', maxlength: '200', placeholder: 'Ex.: motoboy do Flex de hoje' });
  const cats = h('div', { class: 'opcoes' });
  const pintar = () => cats.replaceChildren(...dados.cfg.categorias.map(c => h('button', { class: c === cat ? 'on' : 'sec', onclick: () => { cat = c; pintar(); } }, c)));
  pintar();
  const [bt, msg] = botaoSalvar('Salvar custo', async () => {
    if (!cat) throw new Error('escolha a categoria');
    const v = numero(valor.value); if (!v) throw new Error('valor');
    if (cat === 'Outro' && !motivo.value.trim()) throw new Error('escreva o motivo');
    comp.conferir(); const n = comp.parcelas();
    if (!(await confirmar('Lançar custo', [['Categoria', cat], ['Valor', reais(v) + (n ? ` em ${n}x de ${reais(v / n)}` : '')], ['Motivo', motivo.value.trim() || '—'],
      ['Comprovante', comp.prazo() ? 'A PRAZO (anexar o pagamento depois)' : (comp.arquivo() ? comp.arquivo().name : 'sem comprovante')]]))) throw NAO;
    if (!fileId && comp.arquivo()) { const a = await lerComprovante(comp.arquivo()); fileId = (await post('arquivo', a)).file_id; }
    await post('custo', { id, categoria: cat, valor: v, motivo: motivo.value.trim(), file_id: fileId || '', prazo: comp.prazo(), parcelas: n || '' });
    await carregar(); voltarInicio(); plim();
  });
  montar(h('h2', {}, '💸 Paguei um custo'), ultimosCustos(), h('label', {}, 'Categoria'), cats, h('label', {}, 'Valor (R$)'), valor,
    h('label', {}, 'Motivo'), motivo, comp.el, bt, msg, custosLancados(mes), h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// O Victor vê os últimos custos de qualquer pessoa (operador 10/12), para não lançar em cima; o admin já vê a lista inteira embaixo.
const ultimosCustos = () => { const us = dados.ultimos_custos || []; return admin() ? null : h('div', { class: 'card' }, h('b', {}, '🕐 Últimos custos lançados'),
  us.length ? us.map(u => linhaBreve('', u.em, u.quem, [u.categoria, u.motivo].filter(Boolean).join(' · '), h('b', {}, reais(u.valor)))) : h('p', { class: 'sub' }, 'Nenhum ainda.')); };
// Custos lançados (operador 09/12): histórico do mês embaixo de "Paguei um custo". Custo não entra na bonificação.
function custosLancados(mes) {
  const meses = [...new Set([mesAgora(), ...(dados.custos || []).map(c => c.em.slice(0, 7))])].sort().reverse();
  const ls = (dados.custos || []).filter(c => c.em.slice(0, 7) === mes).sort((a, b) => (a.em < b.em ? 1 : -1));
  const tot = ls.reduce((a, c) => a + Number(c.valor), 0);
  return h('div', {}, h('h2', {}, `Custos lançados (${ls.length})`),
    h('select', { onchange: e => telaCusto(e.target.value) }, meses.map(m => { const o = h('option', { value: m }, nomeMes(m)); if (m === mes) o.selected = true; return o; })),
    ls.length ? [h('p', { class: 'sub' }, `Total de ${nomeMes(mes)}: ${reais(tot)} · custo não conta para a bonificação`),
      ...ls.map(c => h('div', { class: 'card' },
        h('div', { class: 'linha' }, h('b', {}, c.categoria), h('b', {}, reais(c.valor))),
        h('div', { class: 'sub' }, `${quando(c.em)} · ${c.quem}${c.motivo ? ' · ' + c.motivo : ''}`),
        Number(c.parcelas) > 1 && h('span', { class: 'tag' }, `${c.parcelas}x no cartão`),
        c.prazo === 'sim' && h('span', { class: 'tag' }, c.pago_em ? `A prazo · pago em ${quando(c.pago_em)}` : 'A PRAZO · a pagar'), tagJunto(c, c.id),
        h('div', { class: 'opcoes' }, c.file_id && h('button', { class: 'sec', onclick: () => verComprovante(c.file_id) }, 'ver comprovante'),
          (c.comprovantes || []).map(f => h('button', { class: 'sec', onclick: () => verComprovante(f) }, 'ver pagamento')),  // revisão 17/12
          botaoExcluir('custos', c.id, () => telaCusto(mes)))))]
      : h('p', { class: 'sub' }, 'Nenhum custo no mês.'));
}

// ---------- Contar ----------
function telaContar() {
  if (!podeContar(perfil, dados.contagens)) {
    const feita = dados.contagens.filter(c => c.quem === 'victor').reduce((a, c) => (c.em > a ? c.em : a), '');
    montar(h('h2', {}, '📋 Contar estoque'), h('div', { class: 'card' }, h('b', {}, `Contagem já feita em ${quando(feita)}.`),
      h('p', { class: 'sub' }, 'A partir dela o estoque é atualizado sozinho pelos pedidos da UpSeller. Para corrigir algo, fale com o administrador.')),
      h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
    return;
  }
  const id = novoId('n');
  const campos = {};
  const grupos = {};
  for (const i of fisicos()) (grupos[i.produto] ||= []).push(i);
  const [bt, msg] = botaoSalvar('Salvar contagem', async () => {
    const linhas = Object.entries(campos).filter(([, inp]) => inp.value.trim() !== '')
      .map(([item_id, inp]) => ({ item_id, qtd: inteiro(inp.value) }));
    if (!linhas.length) throw new Error('nenhum item contado');
    if (linhas.some(l => l.qtd === null)) throw new Error('use só números inteiros (ex.: 1000 ou 1.000)');
    const its = porId();
    if (!(await confirmar(`Lançar contagem (${linhas.length} itens)`, linhas.map(l => [nomeItem(its[l.item_id]), `${l.qtd} un`])))) throw NAO;
    await post('contagem', { id, linhas });
    await carregar(); voltarInicio(); plim();
  });
  montar(h('h2', {}, '📋 Contar estoque'),
    !admin() && h('div', { class: 'card', style: 'border:2px solid var(--verm)' }, h('b', { class: 'neg' }, '⚠️ Você só pode fazer esta contagem UMA VEZ.'),
      h('p', { class: 'sub' }, 'Conte tudo com calma antes de salvar. Depois dela, o estoque é atualizado sozinho pelos pedidos da UpSeller.')),
    h('p', { class: 'sub' }, 'Escreva quantas unidades tem de cada um. Deixe em branco o que não contou; 0 = acabou.'),
    Object.entries(grupos).map(([p, its]) => h('div', { class: 'card' }, h('b', {}, p),
      its.map(i => { const inp = h('input', { type: 'tel', inputmode: 'numeric' }); campos[i.id] = inp;
        return h('div', { class: 'linha' }, h('span', {}, i.variante || p), inp); }))),
    bt, msg, h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Enviado outra cor (operador 09/12): por dia, sem precisar saber o pedido exato ----------
function telaCorTrocada(pediu = null) {
  const its = porId(), diaBr = d => `${d.slice(8)}/${d.slice(5, 7)}`;
  const comCor = fisicos().filter(i => outrasCores(fisicos(), i).some(o => outrasCores(fisicos(), o).includes(i)));
  const s = saldoAgora(), trocas = dados.trocas_cor || [];
  const dias = pediu ? saidasPorDia(saidasReais(dados.saidas || [], dados.ajustes || []), trocas, pediu.id) : [];
  const cartao = d => {
    const id = novoId('t'); let foi = null, certo = false; const livre = d.qtd - d.trocadas;
    const qtd = h('input', { type: 'tel', inputmode: 'numeric', placeholder: `Quantas (até ${livre})` }), ops = h('div', { class: 'opcoes' });
    const pintar = () => ops.replaceChildren(...outrasCores(fisicos(), pediu).map(c => h('button', { class: c === foi ? 'on' : 'sec', onclick: () => { foi = c; pintar(); } }, `${c.variante} (${s[c.id]})`)));
    pintar();
    const [bt, msg] = botaoSalvar('Salvar troca', async () => {
      if (!foi) throw new Error('escolha a cor que foi');
      const q = inteiro(qtd.value); if (!q) throw new Error('quantidade'); if (q > livre) throw new Error(`nesse dia só faltam ${livre}`);
      if (!(await confirmar('Enviado outra cor', [['Dia', diaBr(d.dia)], ['Pediram', nomeItem(pediu)], ['Foi', nomeItem(foi)], ['Quantidade', `${q} un`]], true, 'Confirma? O estoque devolve a cor pedida e tira a que foi.'))) throw NAO;
      try { await post('troca_cor', { id, dia: d.dia, pediu: pediu.id, foi: foi.id, qtd: q, certo }); }
      catch (e) { if (e.message !== 'ja_lancada') throw e; certo = true; const j = e.dados || {};
        msg.textContent = `⚠ ${QUEM[j.quem] || j.quem} já lançou ${j.qtd}× ${pediu.variante} → ${(its[j.foi] || {}).variante} desse dia, ${haQuanto(j.em || '')}. Se é a mesma, não salve. Só toque em salvar de novo se for outra.`; msg.hidden = false; throw NAO; }
      await carregar(); telaCorTrocada(pediu); plim();
    });
    return h('div', { class: 'card' }, h('b', {}, `${diaBr(d.dia)} · saíram ${d.qtd}`), d.trocadas > 0 && h('span', { class: 'tag' }, `${d.trocadas} já trocada${d.trocadas > 1 ? 's' : ''}`),
      h('details', {}, h('summary', { class: 'sub' }, `${d.pedidos.length} pedido(s)`), h('div', { class: 'sub' }, d.pedidos.join(' · '))),
      livre > 0 && [h('label', {}, 'Que cor foi no lugar?'), ops, qtd, bt, msg]);
  };
  const feitas = [...trocas].sort((a, b) => (a.em < b.em ? 1 : -1)).slice(0, 20);
  const linhaFeita = t => { const bx = admin() && h('button', { class: 'sec', onclick: async () => { if (bx.dataset.certo !== 'sim') { bx.dataset.certo = 'sim'; bx.textContent = 'Toque de novo'; return; }
      bx.disabled = true; try { await post('troca_cor_excluir', { id: t.id }); await carregar(); telaCorTrocada(pediu); } catch (e) { bx.disabled = false; bx.textContent = 'Erro: ' + e.message; } } }, 'Excluir');
    return h('div', { class: 'linha' }, h('span', {}, h('b', {}, `${haQuanto(t.em)} · ${QUEM[t.quem] || t.quem}`), h('div', { class: 'sub' }, `${t.qtd}× ${nomeItem(its[t.pediu])} → ${(its[t.foi] || {}).variante || '?'} (dia ${diaBr(t.dia)})`)), bx); };
  montar(h('h2', {}, '🔄 Enviado outra cor'), h('div', { class: 'card' }, h('b', {}, '🕐 Últimas trocas'), feitas.length ? feitas.slice(0, 3).map(linhaFeita) : h('p', { class: 'sub' }, 'Nenhuma troca lançada ainda.'),
      feitas.length > 3 && h('details', {}, h('summary', { class: 'sub' }, `Ver mais ${feitas.length - 3}`), feitas.slice(3).map(linhaFeita))),
    h('p', { class: 'sub' }, 'Quando a cor pedida acabou e foi outra no lugar. Marque o dia em que as etiquetas saíram.'),
    h('label', {}, 'Cor que o cliente pediu'), h('div', { class: 'opcoes' }, comCor.map(i => h('button', { class: pediu && i.id === pediu.id ? 'on' : 'sec', onclick: () => telaCorTrocada(i) }, `${nomeItem(i)} (${s[i.id]})`))),
    pediu && h('h2', {}, `Dias em que saiu ${nomeItem(pediu)}`), pediu && (dias.length ? dias.map(cartao) : h('p', { class: 'sub' }, 'Nenhuma saída dessa cor.')),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Estoque ----------
function telaEstoque() {
  const s = saldos(fisicos(), dados.contagens, dados.compras, dados.ajustes, todasSaidas(), dados.movimentos || []);
  const ult = dados.contagens.reduce((a, c) => (c.em > a ? c.em : a), '');
  const contado = new Set(dados.contagens.map(c => c.item_id));
  const bl = baldes(dados.movimentos || []);
  const faltas = id => (dados.movimentos || []).filter(m => m.item_id === id && m.saldo === 'incompleto' && Number(m.qtd) > 0).map(m => `${m.qtd}: ${m.motivo.replace(/^falta: /, '')}`).join(' · ');
  const tentativas = id => [...new Set((dados.movimentos || []).filter(m => m.item_id === id && m.saldo === 'negado' && Number(m.qtd) > 0).map(m => m.motivo))].join(' · ');
  // Admin usa unidades do retorno/incompletos no saldo normal (dia perto de zero / muito negativo).
  const usar = (i, k) => {
    const id = novoId('u'), qtd = h('input', { type: 'tel', inputmode: 'numeric' }), mot = h('input', { type: 'text', maxlength: '150' });
    const [bt, msg] = botaoSalvar('Passar para o saldo normal', async () => {
      const q = inteiro(qtd.value); if (!q) throw new Error('quantidade'); if (q > bl[i.id][k]) throw new Error(`só tem ${bl[i.id][k]}`);
      await post('usar_saldo', { id, item_id: i.id, saldo: k, qtd: q, motivo: mot.value.trim() }); fechar(); await carregar(); telaEstoque(); });
    const fechar = abrirModal(h('b', {}, `${nomeItem(i)}: usar do ${k === 'retorno' ? 'retorno de devoluções' : 'saldo de incompletos'}`),
      h('label', {}, 'Quantas'), qtd, h('label', {}, 'Motivo (opcional)'), mot, bt, msg);
  };
  const grupos = {};
  for (const i of fisicos()) (grupos[i.produto] ||= []).push(i);
  montar(h('h2', {}, '📦 Estoque agora'),
    h('p', { class: 'sub' }, ult ? `Último balanço: ${quando(ult)}. Saldo = contagem + compras + devoluções que voltaram − pedidos, depois dela.` : 'Ainda não houve balanço.'),
    Object.entries(grupos).map(([p, its]) => h('div', { class: 'card' }, h('b', {}, p),
      its.map(i => [h('div', { class: 'linha' }, h('span', {}, i.variante || p), contado.has(i.id) || s[i.id]
        ? h('b', { class: s[i.id] <= 0 ? 'neg' : '' }, String(s[i.id])) : h('span', { class: 'sub' }, 'não contado')),
        ...[['incompleto', '🧩 Incompletos (falta algo)'], ['troca', '🔁 Troca com fornecedor (travado)'],
            ['negado', '⛔ Negado pelo fornecedor (inativo)']]
          .filter(([k]) => (bl[i.id] || {})[k]).map(([k, txt]) => h('div', { class: 'linha', style: 'padding-left:14px' },
            h('span', { class: 'sub' }, txt, k === 'incompleto' ? h('div', { class: 'sub' }, faltas(i.id)) : null,
              k === 'negado' ? h('div', { class: 'sub' }, tentativas(i.id)) : null),
            h('span', {}, h('b', {}, String(bl[i.id][k]) + ' '), admin() && k === 'incompleto' ? h('button', { class: 'sec', onclick: () => usar(i, k) }, 'Usar') : null)))]))),
    pendEntrada().length > 0 && h('h2', {}, `🔒 Pendente de entrada (${pendEntrada().length})`),
    pendEntrada().length > 0 && h('p', { class: 'sub' }, 'Comprado, mas ainda não chegou: não está no saldo acima. Entra quando tocar em "Chegou".'),
    pendEntrada().map(p => cartaoPendEntrada(p, telaEstoque)),
    admin() && h('h2', {}, 'Contagens lançadas'),
    admin() && Object.values(dados.contagens.reduce((a, c) => { (a[c.id] ||= { id: c.id, em: c.em, quem: c.quem, n: 0 }).n++; return a; }, {}))
      .sort((a, b) => (a.em < b.em ? 1 : -1)).map(c => h('div', { class: 'linha' }, h('span', {}, `${quando(c.em)} · ${c.quem} · ${c.n} itens`), botaoExcluir('contagens', c.id, telaEstoque))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Pendências: trocas com fornecedor (Victor e admin); Outro e a pagar (admin) ----------
function resolverTroca(t) {
  const its = porId();
  let tipo = null;
  const valor = h('input', { type: 'text', inputmode: 'decimal' }), obs = h('input', { type: 'text', maxlength: '200' });
  const linhas = t.linhas.map(l => ({ l, qtd: h('input', { type: 'tel', inputmode: 'numeric', value: String(l.qtd) }),
    estado: h('select', {}, h('option', { value: 'completa' }, 'Completa (volta ao estoque)'), h('option', { value: 'incompleta' }, 'Faltando algo'),
      h('option', { value: 'negado' }, 'Fornecedor negou (volta como inativo)')), falta: h('input', { type: 'text', placeholder: 'O que falta (ex.: sem caixa, sem cabo)' }) }));
  const corpo = h('div');
  const pintar = () => corpo.replaceChildren(...[
    h('div', { class: 'opcoes' }, [['credito', 'Crédito'], ['abatimento', 'Abatimento de dívida'], ['mercadoria', 'Mercadoria devolvida']].map(([k, txt]) =>
      h('button', { class: tipo === k ? 'on' : 'sec', onclick: () => { tipo = k; pintar(); } }, txt))),
    tipo && tipo !== 'mercadoria' && [h('label', {}, 'Valor (R$)'), valor],
    tipo === 'mercadoria' && linhas.map(x => h('div', { class: 'card' }, h('b', {}, nomeItem(its[x.l.item_id])), h('label', {}, 'Quantidade que voltou'), x.qtd, x.estado, x.falta)),
    tipo && [h('label', {}, 'Observação'), obs, bt, msg]].flat(2).filter(x => x != null && x !== false));
  const [bt, msg] = botaoSalvar('Salvar resolução', async () => {
    let ls = [];
    if (tipo === 'mercadoria') {
      ls = linhas.map(x => ({ item_id: x.l.item_id, qtd: inteiro(x.qtd.value), estado: x.estado.value, falta: x.falta.value.trim() })).filter(x => x.qtd > 0);
      if (!ls.length) throw new Error('quantidade');
      if (ls.some(x => x.estado === 'incompleta' && !x.falta)) throw new Error('escreva o que falta');
    } else if (!numero(valor.value)) throw new Error('valor');
    const v = tipo === 'mercadoria' ? 0 : numero(valor.value);
    if (!(await confirmar('Resolver troca', [['Código', t.codigo || '—'], ['Fornecedor', t.fornecedor], ['Resolução', { credito: 'Crédito', abatimento: 'Abatimento de dívida', mercadoria: 'Mercadoria devolvida' }[tipo]],
      ...(tipo === 'mercadoria' ? ls.map(x => [nomeItem(its[x.item_id]), `${x.qtd} un · ${x.estado === 'completa' ? 'completa' : x.estado === 'negado' ? 'negado (inativo)' : 'falta: ' + x.falta}`]) : [['Valor', reais(v)]])]))) throw NAO;
    await post('resolver_troca', { troca_id: t.id, tipo, valor: v, linhas: ls, obs: obs.value.trim() });
    fechar(); await carregar(); telaPendencias();
  });
  const fechar = abrirModal(h('b', {}, `${t.codigo ? t.codigo + ' · ' : ''}Troca enviada a ${t.fornecedor || 'fornecedor'} em ${quando(t.em)}`),
    h('div', { class: 'sub' }, t.linhas.map(l => `${l.qtd}× ${nomeItem(its[l.item_id])}`).join(' · ')), h('h2', {}, 'Como o fornecedor resolveu?'), corpo);
  pintar();
}

// Devolução de produto que não é nosso (operador 09/12): resolve sem entrar no saldo (item inativo da Base, guarda o registro).
const FORA = 'fora_estoque';
function foraDoEstoque(m) {
  if (!porId()[FORA]) return null;
  let certo = false;
  const [bt, msg] = botaoSalvar('Não entra no estoque (resolvido)', async () => {
    if (!certo) { certo = true; msg.textContent = 'Toque de novo para confirmar.'; throw NAO; }
    await post('ligar_mov', { mov_id: m.id, item_id: FORA }); await carregar(); telaPendencias(); });
  bt.className = 'sec enviar';
  return [bt, msg];
}
// Resposta do Victor na pesquisa de produto (operador 10/12): o próximo passo é do admin; "Já resolvi" tira daqui.
const PASSO_PESQ = { respondidos: 'Conferir a conta com o preço do Victor: validar ou devolver para reanálise', naoachou: 'Sem contato: tentar de novo mais tarde ou procurar fornecedor alternativo',
  semretorno: 'Cobrado 3 vezes sem retorno: tentar de novo mais tarde ou procurar fornecedor alternativo', semcorr: 'Não é o mesmo produto: pesquisar de novo ou descartar',
  indireta: 'Correspondência indireta: refazer a pesquisa com o produto indicado (revalidar quando chegar catálogo novo)', estoque: 'Aguardando estoque do fornecedor: conferir quando chegar catálogo novo',
  foracat: 'Fora do catálogo do fornecedor: já mapeado', fornbuscar: 'Buscar no acervo o fornecedor da marca/código que o Victor viu nas fotos dos compradores', aguardando: 'Só acompanhar: o card volta ao Victor para cobrar o fornecedor',
  validados: 'Análise minuciosa: volume, mesmo produto, mercado; depois aprovar', aprovados: 'Aprovado: criação do anúncio', semcontato: 'Sem contato: tentar de novo mais tarde', abertos: 'Voltou para contato' };
function cartaoPesquisa(c) {
  const est = abaPesquisa(c, hojeSP()), lem = lembretePesq(c);
  const passo = est === 'semcontato' ? (c.resposta.contato === 'nao' ? 'naoachou' : 'semretorno') : lem ? 'aguardando'
    : est === 'semcorr' && c.resposta && c.resposta.status === 'indireta' ? 'indireta' : est;
  const nv = pesquisaNovidade(c) || { id: c.resposta && c.resposta.id };  // 13/12: pode ser a resposta à pergunta
  const [bt, msg] = botaoSalvar('✅ Já resolvi', async () => { await post('pesquisa_visto', { card_id: c.id, resp_id: nv.id }); await carregar(); telaPendencias(); });
  return h('div', { class: 'card' }, h('b', {}, c.titulo),
    nv.pergunta ? h('div', { class: 'pesq-resp' }, h('div', {}, h('span', { class: 'tag' }, `💬 O Victor respondeu à pergunta · ${quando(nv.em)}`)),
      h('div', { class: 'sub pesq-obs' }, `❓ ${nv.pergunta}`), h('div', { class: 'pesq-obs' }, h('b', {}, nv.resposta)))
      : h('div', { class: 'pesq-resp' }, ...respostaPesquisa(c)),
    h('div', { class: 'sub' }, `Próximo passo: ${nv.pergunta ? 'Ler a resposta e seguir o card' : PASSO_PESQ[passo] || ''}`),
    h('button', { class: 'sec enviar', onclick: ir(() => { pesqVistos.add(c.id); post('pesquisa_visto', { card_id: c.id, resp_id: nv.id }).catch(() => pesqVistos.delete(c.id)); telaPesquisa(est); }) }, 'Abrir na pesquisa (sai daqui)'), bt, msg);
}
// Pendências por categoria (operador 14/12): uma linha por categoria com o número; toca → abre a lista; toca de novo → fecha.
// Resolvido sai da lista na hora; a categoria aberta continua aberta.
let pendAberta = null;
const pesqVistos = new Set();  // "Abrir na pesquisa" conta como visto (some daqui antes de recarregar)
const novasPesquisa = () => pesquisaNovas(dados.pesquisa).filter(c => !pesqVistos.has(c.id) && !pesquisaTratada(c, pesquisaNovidade(c)));
// Um comprovante para várias compras a prazo (operador 17/12): marca na lista "A pagar", confere a soma e salva tudo de uma vez.
const marcadasPag = new Map();
const pintarJunto = () => document.querySelectorAll('.pag-junto').forEach(b => { b.hidden = marcadasPag.size < 2; });
function pagarJunto() {
  const partes = [...marcadasPag.values()];
  const comp = campoComprovante(), valor = h('input', { type: 'text', inputmode: 'decimal' }), soma = h('p', {});
  let fileId = null, certo = false;
  // soma na tela (verde se bate; vermelha com a diferença); mudar o valor pede o 2º toque de novo
  const conferir = () => { certo = false; if (bt) bt.textContent = 'Salvar pagamento';
    const s = somaComprovante(numero(valor.value), partes); soma.textContent = valor.value.trim() ? s.texto : ''; soma.className = s.bate ? 'ok' : 'erro'; };
  valor.oninput = conferir;
  const [bt, msg] = botaoSalvar('Salvar pagamento', async () => {
    if (!comp.arquivo()) throw new Error('cole ou escolha o comprovante do pagamento');
    const v = numero(valor.value); if (!v) throw new Error('valor do comprovante');
    const s = somaComprovante(v, partes);
    if (!s.bate && !certo) { conferir(); certo = true; setTimeout(() => { bt.textContent = 'Salvar mesmo assim'; });
      msg.textContent = 'A soma não bate com o comprovante. Confira o valor ou toque em "Salvar mesmo assim".'; throw NAO; }
    if (!fileId) fileId = (await post('arquivo', await lerComprovante(comp.arquivo()))).file_id;
    try { await post('pagar_junto', { file_id: fileId, valor: v, partes: partes.map(p => ({ grupo: p.grupo, custo_id: p.custo_id, valor: p.valor, nome: p.nome })) }); }
    catch (e) {  // revisão 17/12: erro do servidor em português; lista velha → recarrega atrás e trava o botão (fechar e marcar de novo)
      const t = erroPagarJunto(e, partes); if (!t) throw e;
      if (t.reenviar) fileId = null;
      msg.textContent = t.texto;
      if (t.recarregar) { setTimeout(() => { bt.disabled = true; }); carregar().then(() => telaPendencias()).catch(() => {}); }
      throw NAO;
    }
    marcadasPag.clear(); fechar(); await carregar(); telaPendencias();
  });
  const fechar = abrirModal(h('b', {}, 'Um comprovante para as marcadas'),
    partes.map(p => h('div', { class: 'linha' }, h('span', {}, p.nome), h('b', {}, reais(p.valor)))),
    comp.el, h('label', {}, 'Valor do comprovante (R$)'), valor, soma, bt, msg);
}
// Pago junto (17/12): a tag da parte e, junto do comprovante, a lista do que ele pagou.
const tagJunto = (l, ref) => { const t = tagPagoJunto(l, ref); return t ? [h('span', { class: 'tag' }, t), h('div', { class: 'sub' }, listaPagoJunto(l))] : null; };
function categoriasPend() {
  const its = porId();
  const sel = () => h('select', {}, h('option', { value: '' }, 'Escolha o item…'), fisicos().map(i => h('option', { value: i.id }, nomeItem(i))));
  const trocas = (dados.trocas || []).filter(t => t.status !== 'resolvido');
  const anexarPag = (rot, corpo) => { const comp = campoComprovante(); const [bt, msg] = botaoSalvar('Anexar pagamento', async () => {
    if (!comp.arquivo()) throw new Error('cole ou escolha o comprovante do pagamento');
    const f = (await post('arquivo', await lerComprovante(comp.arquivo()))).file_id; await post('pagar', { grupo: corpo.grupo, custo_id: corpo.custo_id, file_id: f }); await carregar(); telaPendencias(); });
    // 17/12: caixa para marcar e pagar várias com um comprovante só
    const chk = h('input', { type: 'checkbox', onchange: () => { if (chk.checked) marcadasPag.set(corpo.parte.chave, corpo.parte); else marcadasPag.delete(corpo.parte.chave); pintarJunto(); } });
    chk.checked = marcadasPag.has(corpo.parte.chave);
    return h('div', { class: 'card' }, h('label', { class: 'chk' }, chk, ' Marcar'), h('span', { class: 'tag' }, corpo.parcial ? 'PARCIAL · falta pagar' : 'A PRAZO · a pagar'), rot, comp.el, bt, msg); };
  const cartaoTroca = t => h('div', { class: 'card' }, h('b', {}, `${t.codigo ? t.codigo + ' · ' : ''}${t.fornecedor || 'Fornecedor'}`), h('div', { class: 'sub' }, `Enviado pelo Renato em ${quando(t.em)}`),
    h('div', {}, t.linhas.map(l => `${l.qtd}× ${nomeItem(its[l.item_id])}`).join(' · ')), h('button', { class: 'enviar', onclick: () => resolverTroca(t) }, 'Resolver'));
  const cartaoCor = i => h('div', { class: 'card' }, h('b', {}, `${nomeItem(i)} está em ${saldoAgora()[i.id]}`), h('div', { class: 'sub' }, 'Saiu outra cor no lugar?'),
    h('button', { class: 'enviar', onclick: ir(() => telaCorTrocada(i)) }, 'Dizer qual cor foi'));
  const cats = [];
  const cat = (chave, titulo, itens, cartao, dica, assin, mais) => { if (itens.length) cats.push({ chave, titulo, itens, cartao, dica, assin, ...mais }); };
  if (!admin()) {
    cat('perguntas', '❓ Pesquisa de produto: perguntas do admin', pesquisaPerguntas(dados.pesquisa), c => h('div', { class: 'card' }, h('b', {}, c.titulo),
      h('div', { class: 'pesq-pergunta' }, '❓ ', h('b', {}, c.pergunta)), h('button', { class: 'enviar', onclick: ir(() => telaPesquisa('abertos')) }, 'Responder na pesquisa')));
    cat('trocas', '🔁 Trocas com fornecedor', trocas, cartaoTroca);
    cat('cores', '🎨 Cor negativa no estoque', negativas(), cartaoCor);
    return cats;
  }
  cat('pesquisa', '🔎 Pesquisa de mercado: o Victor atualizou', novasPesquisa(), cartaoPesquisa, undefined, c => `${c.id}:${(pesquisaNovidade(c) || {}).id}`);
  // Descontos da equipe (operador 09/12): o Victor lança o item da equipe nas Compras, mas não vê esta pendência; só o admin.
  cat('descontos', '👥 Desconto da equipe', descontosEquipe(dados.compras), d => { let certo = false; const [bt, msg] = botaoSalvar(`Descontado de ${d.pessoa}`, async () => {
      if (!certo) { certo = true; msg.textContent = `Confirma ${reais(d.total)} descontado de ${d.pessoa}? Toque de novo para marcar.`; throw NAO; }  // toque duplo: não marca sem querer
      await post('descontar', { pessoa: d.pessoa }); await carregar(); telaPendencias(); });
    return h('div', { class: 'card' }, h('div', { class: 'linha' }, h('b', {}, d.pessoa), h('b', {}, reais(d.total))),
      d.linhas.map(c => h('div', { class: 'sub' }, `${quando(c.em)} · ${c.outro_nome} · ${c.qtd} un × ${reais(c.preco)} = ${reais(Number(c.qtd) * Number(c.preco))} · pedido #${String(c.grupo || c.id).slice(-6).toUpperCase()}`)),
      bt, msg); });
  // Uma pendência por compra (operador 05/12): as cores lançadas juntas pagam com um comprovante só.
  const aPagarLista = [...comprasAPagar(dados.compras).map(g => ({ g, parte: { chave: `g:${g.grupo}`, grupo: g.grupo, valor: g.valor,
      nome: [...new Set(g.linhas.map(x => x.item_id ? nomeItem(its[x.item_id]) : x.outro_nome))].join(' + ') } })),
    ...custosAPagar().map(c => ({ c, parte: { chave: `k:${c.id}`, custo_id: c.id, valor: Number(c.valor), nome: c.motivo ? `${c.categoria}: ${c.motivo}` : c.categoria } }))];
  const partesPag = new Map(aPagarLista.map(x => [x.parte.chave, x.parte]));
  // já paga ou excluída: sai da marcação; marcada: fica com o valor e o nome de agora (revisão 17/12: lista recarregada)
  [...marcadasPag.keys()].forEach(k => { if (partesPag.has(k)) marcadasPag.set(k, partesPag.get(k)); else marcadasPag.delete(k); });
  const btJunto = h('button', { class: 'enviar pag-junto', hidden: marcadasPag.size < 2, onclick: () => pagarJunto() }, 'Um comprovante para as marcadas');
  cat('pagar', '💸 A pagar: compras e custos a prazo', aPagarLista, ({ g, c, parte }) => g
    ? anexarPag([g.linhas.map(x => h('div', {}, h('b', {}, x.item_id ? nomeItem(its[x.item_id]) : `Outro: ${x.outro_nome}`),
        h('span', { class: 'sub' }, ` · ${x.qtd} un × ${reais(x.preco)}`))), h('div', { class: 'sub' }, g.pago_parcial ? `${quando(g.em)} · compra de ${reais(g.total)} · já pago ${reais(g.pago_parcial)} · falta ${reais(g.valor)}`
        : `${quando(g.em)} · total ${reais(g.valor)}`)], { grupo: g.grupo, parcial: g.pago_parcial > 0, parte })
    : anexarPag([h('div', {}, h('b', {}, `${c.categoria}: ${reais(c.valor)}`)), h('div', { class: 'sub' }, `${quando(c.em)} · ${c.motivo || ''}`)],
        { custo_id: c.id, parte }),
    h('div', {}, h('p', { class: 'sub' }, 'Um pagamento para várias? Marque as que ele pagou.'), btJunto));
  cat('atrasados', '🔒 Compra que já devia ter chegado', atrasadosEntrada(), p => cartaoPendEntrada(p, telaPendencias));
  cat('trocas', '🔁 Trocas com fornecedor', trocas, cartaoTroca);
  cat('cores', '🎨 Cor negativa no estoque', negativas(), cartaoCor);
  cat('renato', '↩️ Devoluções do Renato para decidir', movSemItem(dados.movimentos || []), m => { const s = sel(); s.value = itemDoMotivo(m.motivo, fisicos(), nomeItem); const [bt, msg] = botaoSalvar('Entra no estoque como este item', async () => {
      if (!s.value) throw new Error('escolha o item'); await post('ligar_mov', { mov_id: m.id, item_id: s.value }); await carregar(); telaPendencias(); });
    return h('div', { class: 'card' }, h('b', {}, `Pedido ${pedidoDaRef(m.ref) || '—'} · ainda fora do estoque`),
      h('div', { class: 'sub' }, `O Renato marcou: ${m.saldo === 'retorno' ? '↩️ volta ao estoque' : '🔁 troca com fornecedor'}`),
      h('div', { class: 'sub' }, `${m.motivo.replace(/^devolução conferida pelo Renato: /, '')} · ${m.qtd} un · ${quando(m.em)}`), s, bt, msg, foraDoEstoque(m)); });
  const pacs = semRepetirLacradas(pacotesAbertos()), porCat = {};  // 15/12: pedido que é lacrada fica só nas lacradas
  pacs.filter(p => !(p.tipo === 'pesquisa' && pesqLista.respondida(p))).forEach(p => { (porCat[categoriaPacote(p)] ||= []).push(p); });  // 17/12: respondida some na hora
  // 14/12: uma categoria só ("Chamados de lacradas"): filtro motoboys / plataforma / chamados abertos; os chamados (lote) em cima,
  // depois as lacradas soltas nos dois tópicos, com o lote de cada um no topo. Contagem = todas (o filtro só esconde).
  const lacTodas = porCat.lacrada || [], lotes = lacTodas.filter(p => p.tipo === 'lote');
  porCat.lacrada = [...lotes, ...topicosLacradas(lacTodas.filter(p => p.tipo !== 'lote'), ladoEscolhido).flatMap(t => t.itens)];
  const vis = filtrarLacradas(porCat.lacrada, filtroLac, ladoEscolhido), visiveis = new Set([...vis.lotes, ...vis.soltas]);
  const cartaoLac = (p, i, arr) => { if (!visiveis.has(p)) return null;
    if (p.tipo === 'lote') return cartaoLote(p);
    const l = ladoLacrada(p, ladoEscolhido), ant = arr.slice(0, i).filter(x => x.tipo !== 'lote' && visiveis.has(x)).pop();
    return [!ant || ladoLacrada(ant, ladoEscolhido) !== l ? painelLote(l, vis.soltas.filter(x => ladoLacrada(x, ladoEscolhido) === l)) : null, cartaoLacrada(p)]; };
  const grupoPlat = unidadesPend('pac-lacrada', lacTodas, hojeSP(), undefined, ladoEscolhido)[0];
  const dicaLac = [grupoPlat ? h('div', { class: 'card' }, novosAoAbrir.has(grupoPlat.id) && h('span', { class: 'tag' }, '🆕 novo'), h('b', {}, grupoPlat.titulo),
      h('div', { class: 'sub' }, 'Conta como 1 pendência. As dos motoboys estão em cobrança automática (mensagem diária da Yasmin) e não contam.'))
    : h('p', { class: 'sub' }, '🤖 Só lacradas dos motoboys, em cobrança automática (mensagem diária da Yasmin): não contam.'), h('div', { class: 'filtros' }, FILTROS_LACRADA.map(([k, t]) => h('button', { class: filtroLac === k ? 'on' : 'sec',
    onclick: () => { filtroLac = k; telaPendencias(); } }, `${t} (${k === 'todas' ? lacTodas.length : k === 'chamados' ? lotes.length : filtrarLacradas(lacTodas, k, ladoEscolhido).soltas.length + filtrarLacradas(lacTodas, k, ladoEscolhido).lotes.length})`)))];
  [...CATS_PACOTE.map(([k]) => k), 'outros'].forEach(k => cat('pac-' + k, TITULO_PACOTE[k], porCat[k] || [], k === 'lacrada' ? cartaoLac : k === 'pesqparada' ? cartaoPesqParada : cartaoPacote, k === 'lacrada' ? dicaLac : undefined, undefined,
    k === 'pesqparada' ? { corpo: pesqLista.corpo, jaViu: pesqLista.jaViu, marcas: pesqLista.marcas } : undefined));
  cat('outros', '🧾 Compras "Outro" sem item', outrosSemItem(dados.compras), c => { const s = sel(); const [bt, msg] = botaoSalvar('Ligar a este item', async () => {
      if (!s.value) throw new Error('escolha o item'); await post('ligar', { compra_id: c.id, item_id: s.value }); await carregar(); telaPendencias(); });
    return h('div', { class: 'card' }, h('b', {}, c.outro_nome), h('div', { class: 'sub' }, `${quando(c.em)} · ${c.qtd} un · ${reais(c.preco)} · ${c.quem}`), s, bt, msg); },
    h('p', { class: 'sub' }, 'Produto que não está na Base: ligue a um item da Base, ou cadastre o item novo em Base e depois ligue.'));
  return cats;
}
// Só os números (29/12): responder um cartão não redesenha a lista. Acabou a categoria: aí sim, a tela inteira.
function atualizarPend() {
  const t = document.getElementById('pend-total'); if (!t) return;  // ele já saiu das Pendências
  const cs = contagemAgora(); if (!cs.some(c => c.chave === 'pac-pesqparada')) { telaPendencias(); return; }
  t.textContent = tituloPend(cs);
  app.querySelectorAll('.pend-cat').forEach(b => { const c = cs.find(x => x.chave === b.dataset.cat); if (c) { b.lastChild.textContent = rotuloContador(c); } });
}
const tituloPend = cs => `⚠️ Pendências (${totalNovas(cs)})`;
function telaPendencias() {
  // 15/12: em cima o que conta (acionável agora); embaixo "Não contam agora" (automática, informativa e agendada antes da data).
  const hoje = hojeSP(), cs = contagemAgora(), total = totalNovas(cs);
  if (!cs.some(c => c.chave === pendAberta)) pendAberta = null;
  const y = app.querySelector('.pend-cat') ? window.scrollY : 0;  // resolver/abrir dentro da tela: não volta ao topo
  const nota = (c, x) => { const t = tipoItemPend(c.chave, x, hoje, ladoEscolhido); if (t === 'acionavel' || c.chave === 'pac-lacrada') return null;
    return h('div', { class: 'sub' }, `${t === 'agendada' ? '🗓️' : 'ℹ️'} ${TIPOS_PEND[t]}${quandoContaPend(c.chave, x, hoje) ? ` · ${quandoContaPend(c.chave, x, hoje)}` : ''}`); };
  const linha = c => { const aberta = c.chave === pendAberta, nNovas = c.novas.length;
    const novoDe = new Map(c.contam.flatMap(u => u.itens.map(x => [x, u.id])));
    return [h('button', { class: `pend-cat ${aberta ? 'on' : 'sec'}`, 'data-cat': c.chave, 'aria-expanded': aberta ? 'true' : 'false', onclick: () => {
        if (!aberta) { c.novas.forEach(u => novosAoAbrir.add(u.id)); marcarVistos(c.marcas ? c.marcas(c.itens) : c.contam.map(u => u.id)); pesqLista.doComeco(); }  // abriu = viu
        pendAberta = aberta ? null : c.chave; telaPendencias(); } },
      h('span', {}, `${aberta ? '▾' : '▸'} ${c.titulo}`), h('b', { class: nNovas ? 'pend-n' : 'pend-n pend-visto' }, rotuloContador(c))),
      aberta && h('div', { class: 'pend-lista' }, c.dica, c.corpo ? c.corpo(c.itens, x => novosAoAbrir.has(novoDe.get(x))) : c.itens.map((x, i, arr) => { const k = c.cartao(x, i, arr); if (!k) return null;
        const novo = c.chave !== 'pac-lacrada' && novosAoAbrir.has(novoDe.get(x));
        return [novo ? h('span', { class: 'tag' }, '🆕 novo') : null, nota(c, x), k]; }))]; };
  const contam = cs.filter(c => c.contam.length), info = cs.filter(c => !c.contam.length);
  montar(h('h2', { id: 'pend-total' }, tituloPend(cs)),
    cs.length ? h('p', { class: 'sub' }, total ? 'O número conta só o que é novo e precisa de você agora. Abriu a categoria = visto: sai do número e continua lá dentro.'
      : 'Nada novo para resolver agora. O que você já viu continua nas categorias.') : h('p', { class: 'sub' }, 'Nenhuma pendência.'),
    contam.map(linha),
    info.length ? [h('h3', {}, 'ℹ️ Não contam agora'), h('p', { class: 'sub' }, 'Automáticas, informativas e agendadas: aparecem aqui até a data ou o prazo; depois passam a contar.'), ...info.flatMap(linha)] : null,
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
  if (y) window.scrollTo(0, y);
}

// Excluir lançamento: só admin (operador 04/12).
function botaoExcluir(aba, id, depois) {
  if (!admin()) return null;
  return h('button', { class: 'sec', onclick: async e => {
    const b = e.currentTarget;
    if (b.dataset.certo !== 'sim') { b.dataset.certo = 'sim'; b.textContent = 'Toque de novo para excluir'; return; }
    b.disabled = true; b.textContent = 'Excluindo…';
    try { await post('excluir', { aba, id }); await carregar(); depois(); }
    catch (err) { b.disabled = false; b.textContent = 'Excluir'; b.dataset.certo = ''; abrirModal(h('p', { class: 'erro' }, err.message === 'mes_fechado' ? 'Mês já fechado: não dá para excluir.' : String(err.message))); }
  } }, 'Excluir');
}

// Compras do mesmo pagamento (mesmo `grupo`) juntas, na ordem da mais recente; dentro do bloco, na ordem em que entraram.
// Históricos breves (operador 10/12): quem lançou e há quanto tempo, para ninguém lançar de novo a mesma coisa.
const ultimasCompras = n => blocosDeCompra([...dados.compras].sort((a, b) => (a.em < b.em ? 1 : -1))).slice(0, n).map(g => { const its = porId();
  return { em: g[g.length - 1].em, quem: g[0].quem, total: g.reduce((a, c) => a + c.qtd * c.preco, 0), itens: g.map(c => `${c.qtd} un ${c.item_id ? nomeItem(its[c.item_id]) : c.outro_nome}`) }; });
const linhaBreve = (rot, em, quem, txt, dir) => h('div', { class: 'linha' }, h('span', {}, h('b', {}, `${rot}${haQuanto(em)} · ${QUEM[quem] || quem}`), h('div', { class: 'sub' }, txt)), dir);
const historicoCompras = () => { const us = ultimasCompras(3); return h('div', { class: 'card' }, h('b', {}, '🕐 Últimas compras lançadas'),
  us.length ? us.map(u => linhaBreve('', u.em, u.quem, u.itens.join(' · '), h('b', {}, reais(u.total)))) : h('p', { class: 'sub' }, 'Nenhuma ainda.')); };
// Na compra: o que ficou para receber depois e quando entrou (operador 11/12).
function tagsEntrada(g) {
  const aj = new Map((dados.ajustes || []).map(a => [a.id, a])), its = porId();
  return g.map(x => { const s = aj.get(idPendente(x.id, 's')); if (!s) return null; const e = aj.get(idPendente(x.id, 'e'));
    const chega = (String(s.motivo).match(/chega (\d{4}-\d\d-\d\d)/) || [])[1];
    return [h('span', { class: 'tag' }, e ? `📦 ${-s.qtd} un ${nomeItem(its[x.item_id])} entrou em ${quando(e.em)}` : `🔒 Pendente de entrada · ${-s.qtd} un ${nomeItem(its[x.item_id])} · chega ${dataBr(chega)}`), ' ']; });
}
function botaoReceberDepois(g, depois) {
  const feitos = new Set((dados.ajustes || []).map(a => a.id));
  return admin() && g.some(x => x.item_id && !feitos.has(idPendente(x.id, 's'))) ? h('button', { class: 'sec', onclick: () => receberDepois(g, depois) }, '📦 Receber depois') : null;
}
function blocosDeCompra(ls) {
  const m = new Map();
  for (const c of ls) { const k = c.grupo || c.id; if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  return [...m.values()].map(g => g.sort((a, b) => (a.em < b.em ? -1 : 1)));
}

// ---------- Pesquisa de produto (operador 07/12; fluxo das respostas do Victor 12/12) ----------
// Produtos conferidos pela pesquisa de mercado, do que mais vende para o que menos vende. O Victor vê foto, link, preço de
// compra sugerido, volume (caixas/mês), fornecedor e telefone, e responde. Margem, preço de venda, taxas e lucro: só admin
// (o servidor nem manda ao Victor). Abas: Abertos (por prioridade) · Respondidos (só admin, por faixa da margem com o preço
// do Victor) · Validados (análise minuciosa) · Aprovados (criação do anúncio) · Fornecedor a buscar · Sem correspondência (14/12:
// junta a correspondência indireta, com a tag) · situações do Mac: ⏳ Aguardando disponibilidade/estoque (no topo) e 📕 Fora do
// catálogo (por último). "❌ Não é o mesmo produto" (13/12) escolhe sozinho a aba.
// Sem contato/aguardando: volta para o Victor cobrar o fornecedor a cada 3 dias úteis, até 3 vezes (lembretePesquisa).
// Pergunta do admin em aberto (13/12): para o Victor o card volta a Abertos (bloco ❓ no topo); o admin o vê onde estiver.
const abaP = c => abaPesquisa(c, hojeSP(), !admin());
const perguntaVictor = c => !admin() && !!c.pergunta;
const lembretePesq = c => { const r = c.resposta;
  return !perguntaVictor(c) && abaP(c) === 'abertos' && r && !r.status && LEMBRETE_PESQ.contatos.includes(r.contato) ? lembretePesquisa(r.espera_desde || r.em, r.em, hojeSP()) : null; };
// O Victor vê todas as abas (12/12), sem margem, lucro, preço de venda nem taxas; contas e ações só do admin.
const ABAS_PESQ = { abertos: 'Abertos', estoque: '⏳ Aguardando disponibilidade / estoque', respondidos: '📨 Respondidos', renegociar: '💬 Buscar renegociação', validados: '✅ Validados', aprovados: '⭐ Aprovados', semcontato: '📵 Sem contato', fornbuscar: '🔍 Fornecedor a buscar', semcorr: 'Sem correspondência', foracat: '📕 Fora do catálogo' };
const DICA_ABA_PESQ = { semcontato: 'Para tentar de novo mais tarde (fim de ano, fornecedor difícil).',
  estoque: 'O par está no catálogo do fornecedor, mas sem estoque: ficam no topo até chegar catálogo novo.',
  foracat: 'O fornecedor vende no Mercado Livre e não põe esses produtos no catálogo: já mapeados, ficam por último.',
  renegociar: 'Com o preço do fornecedor a margem fica abaixo de 10%: negociar até o preço de compra ideal (metas de 10% e 20% vendendo no preço do nosso anúncio).',
  semcorr: 'Não é o mesmo produto. 🔀 = correspondência indireta (parecido, não o mesmo): revalidar quando chegar catálogo novo.' };
// Situação vinda do Mac (14/12): tag no card e o rótulo do "Responder"
const SIT_PESQ = { fornbuscar: ['🔍 Fornecedor a buscar', 'Responder (achei o fornecedor)'],
  foracat: ['📕 Fora do catálogo do fornecedor (o fornecedor vende no ML e não põe no catálogo)', 'Responder (achei o fornecedor)'],
  estoque: ['⏳ Aguardando disponibilidade / estoque do fornecedor', 'Responder (o fornecedor tem o produto)'] };
function telaPesquisa(filtro = 'abertos') {
  if (filtro === 'resp') filtro = 'respondidos'; if (filtro === 'aguardando') filtro = 'abertos'; if (filtro === 'indireta') filtro = 'semcorr';  // nomes antigos
  if (!ABAS_PESQ[filtro]) filtro = 'abertos';
  const cards = (dados.pesquisa || []).slice().sort((a, b) => (Number(b.un_mes) || 0) - (Number(a.un_mes) || 0));
  const por = Object.fromEntries(Object.keys(ABAS_PESQ).map(k => [k, []]));
  cards.forEach(c => por[abaP(c)].push(c));
  const lem = new Map(por.abertos.map(c => [c.id, lembretePesq(c)]));
  const perguntas = por.abertos.filter(perguntaVictor).sort((a, b) => (a.pergunta_desde < b.pergunta_desde ? -1 : 1));
  const paraLigar = por.abertos.filter(c => !perguntaVictor(c) && (!lem.get(c.id) || lem.get(c.id).estado === 'cobrar'));
  const esperando = por.abertos.filter(c => lem.get(c.id) && lem.get(c.id).estado === 'esperando');
  const conta = { ...Object.fromEntries(Object.entries(por).map(([k, v]) => [k, v.length])), abertos: paraLigar.length + perguntas.length };
  const marcar = async (c, status, obs = '', extra = {}) => { await post('pesquisa_responder', { card_id: c.id, status, obs, ...extra }); await carregar(); telaPesquisa(filtro); };
  const cartao = c => cartaoPesq(c, filtro, marcar, lem.get(c.id));
  const vazio = { abertos: 'Nenhum produto para contatar.', semcontato: 'Nenhum produto sem contato.', respondidos: 'Nenhuma resposta do Victor para conferir.', validados: 'Nenhum produto em análise.',
    aprovados: 'Nenhum produto aprovado.', semcorr: 'Nenhum produto sem correspondência.', fornbuscar: 'Nenhum fornecedor a buscar.',
    estoque: 'Nenhum produto aguardando disponibilidade.', renegociar: 'Nenhum produto para renegociar.', foracat: 'Nenhum produto fora do catálogo.' }[filtro];
  const blocos = gs => gs.flatMap(g => [h('h3', {}, `${g.titulo} (${g.cards.length})`), ...g.cards.map(cartao)]);
  let corpo;
  // Abertos por prioridade (12/12): admin vê a faixa da margem da pesquisa; o Victor, "Prioridade N" na mesma ordem.
  if (filtro === 'abertos') corpo = [perguntas.length > 0 && [h('h3', {}, `❓ Perguntas do admin (${perguntas.length})`), ...perguntas.map(cartao)],
    paraLigar.length ? blocos(admin() ? gruposMargem(paraLigar, 'margem_pct') : gruposPrioridade(paraLigar)) : h('p', { class: 'sub' }, vazio),
    esperando.length > 0 && h('details', { class: 'card' }, h('summary', {}, `⏳ Esperando o fornecedor (${esperando.length})`),
      h('p', { class: 'sub' }, `Voltam para cobrar o fornecedor a cada ${LEMBRETE_PESQ.a_cada} dias úteis.`), esperando.map(cartao)),
  ];
  // Respondidos: o admin vê por faixa da margem com o preço do Victor ("Abaixo de 10%" à vista: buscar renegociação);
  // o Victor, a lista simples do que respondeu.
  else if (filtro === 'respondidos' && admin()) corpo = por.respondidos.length ? blocos(gruposMargem(por.respondidos, 'margem_victor')) : h('p', { class: 'sub' }, vazio);
  else corpo = por[filtro].length ? [DICA_ABA_PESQ[filtro] && h('p', { class: 'sub' }, DICA_ABA_PESQ[filtro]), por[filtro].map(cartao)] : h('p', { class: 'sub' }, vazio);
  montar(h('h2', {}, '🔎 Pesquisa de produto'),
    h('div', { class: 'opcoes' }, Object.entries(ABAS_PESQ).map(([k, t]) =>
      h('button', { class: filtro === k ? 'on' : 'sec', onclick: () => telaPesquisa(k) }, `${t} (${conta[k]})${k === 'abertos' && perguntas.length ? ` · ❓ ${perguntas.length}` : ''}`))),
    corpo, h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

function cartaoPesq(c, filtro, marcar, lem) {
  // 14/12 (operador): o cartão mostra o ESTADO ATUAL, nesta ordem: anúncio e produto vinculado → situação (uma tag) →
  // números → fotos/PDF/anúncios → resposta atual → histórico recolhido → botões de ação juntos no fim.
  const est = abaP(c);
  const volume = c.caixas_mes != null && c.caixas_mes !== '' ? `${Math.max(1, Math.round(Number(c.caixas_mes)))} caixa${Math.round(Number(c.caixas_mes)) > 1 ? 's' : ''}/mês`
    : (c.un_mes ? `${Math.round(Number(c.un_mes))} un/mês` : '—');
  const tel = t => t ? h('a', { href: `https://wa.me/${String(t).replace(/\D/g, '')}`, target: '_blank' }, String(t)) : 'sem telefone';
  const novo = !c.resposta || c.resposta.status === 'reaberto';
  // Resposta superada: o card ganhou situação nova (Mac ou admin) depois dela → vai para o histórico recolhido
  const superada = !!(c.resposta && c.situacao && c.situacao_desde && c.situacao_desde > c.resposta.em);
  const comResp = !!c.resposta && !superada && c.resposta.status !== 'reaberto';
  // 14/12: o Mac atualizou o card (atualizado_em) depois da resposta → observação e similares antigos vão ao histórico; preço e contato ficam
  const desatualizada = comResp && !!c.atualizado_em && c.atualizado_em > c.resposta.em;
  // "Atualizar resposta": abre o formulário com a resposta anterior preenchida
  const comAtualizar = (rotulo, ...extra) => { const caixa = h('div');
    return [caixa, h('div', { class: 'opcoes' },
      h('button', { class: 'sec', onclick: e => { e.currentTarget.parentNode.remove(); caixa.replaceChildren(responderPesquisa(c, filtro, superada ? null : c.resposta)); } }, rotulo),
      voltarContato(c, marcar), ...extra)]; };
  const print = admin() && comResp && c.resposta.file_id && h('button', { class: 'sec', onclick: () => verComprovante(c.resposta.file_id) }, '🖼️ Ver print');
  const tv = tituloVinculado(c);
  // ---- situação: uma tag + a linha útil ----
  const dia = em => dataBr(String(em || '').slice(0, 10));
  const tag = t => h('div', {}, h('span', { class: 'tag' }, t));
  const linha = (...x) => h('div', { class: 'sub' }, ...x);
  let estado = [];
  if (est === 'estoque') estado = [tag('⏳ Aguardando disponibilidade do fornecedor'),
    c.situacao && tv.vinculado && linha('✅ Correspondência direta — atualizada em ', dia(c.situacao_desde)),
    c.situacao === 'aguardando_estoque' && c.situacao_desde && linha(`🔔 Lembrete ao Victor em ${dataBr(somarDias(c.situacao_desde, ESTOQUE_DIAS))}: perguntar ao fornecedor se chegou`),
    reperguntarEm(c.resposta) && linha(`🚫 Sem estoque no fornecedor desde ${dia(c.resposta.em)} · perguntar de novo em ${dataBr(reperguntarEm(c.resposta))}`)];
  else if (est === 'foracat') estado = [c.situacao && linha('❌ Não é o mesmo produto — correspondência indireta (parecido), já reavaliado'),
    tag(admin() ? '📕 Fora do catálogo do fornecedor — o fornecedor vende no ML e não põe no catálogo' : '📕 Fora do catálogo — o fornecedor vende no ML')];
  else if (est === 'fornbuscar') estado = [tag('🔍 Fornecedor a buscar')];
  // 14/12: o admin vê as metas e a simulação no bloco do nosso produto (blocoRenegociacao); o Victor, só o preço de compra ideal
  else if (est === 'renegociar') estado = [tag('💬 Buscar renegociação'),
    !admin() && c.custo_ideal && h('div', {}, 'Preço de compra ideal: ', h('b', {}, reais(c.custo_ideal)), c.custo_max ? [' · ou até ', h('b', {}, reais(c.custo_max))] : '')];
  else if (est === 'abertos') estado = [lem && lem.estado === 'cobrar' && tag(`🔔 Cobrar o fornecedor — ${lem.vez}ª vez`),
    reperguntarEm(c.resposta) && tag(`🔔 Perguntar de novo ao fornecedor: sem estoque desde ${dia(c.resposta.em)}`)];
  if (admin() && c.situacao_obs && SIT_PESQ[est]) estado.push(h('div', { class: 'sub pesq-obs' }, c.situacao_obs));
  // ---- ações (no fim, juntas) ----
  let acoes;
  if (perguntaVictor(c)) acoes = c.resposta && !superada ? responderPergunta(c, filtro) : h('div', {}, responderPesquisa(c, filtro));
  else if (est === 'semcorr') acoes = h('div', { class: 'opcoes' }, print, voltarContato(c, marcar), admin() && perguntarAdmin(c));
  else if (est === 'foracat') acoes = h('div', {}, ...comAtualizar('Responder (achei com o fornecedor)', admin() && perguntarAdmin(c)));
  else if (SIT_PESQ[est]) acoes = h('div', {}, print, ...comAtualizar(SIT_PESQ[est][1], est === 'fornbuscar' && naoMesmo(c), est === 'fornbuscar' && foraCatalogo(c), admin() && perguntarAdmin(c)));
  else if (est === 'aprovados') acoes = h('div', {}, admin() && notaAnalise(c), admin() && botaoEtapa(c, 'pesquisa_aprovar', true));
  else if (est === 'validados') acoes = admin() && h('div', {}, notaAnalise(c),
    h('div', { class: 'opcoes' }, botaoEtapa(c, 'pesquisa_aprovar', false), botaoEtapa(c, 'pesquisa_validar', true)), devolverAdmin(c), perguntarAdmin(c));
  else if (est === 'respondidos' || est === 'renegociar') acoes = h('div', {},
    admin() && [h('div', { class: 'opcoes' }, botaoEtapa(c, 'pesquisa_validar', false)), devolverAdmin(c), perguntarAdmin(c)], ...comAtualizar('Responder de novo'));
  // Sem contato (12/12): "📞 Tentar de novo" volta a Abertos, na mesma prioridade (linha nova "reaberto", nada apagado).
  else if (est === 'semcontato') acoes = h('div', {},
    c.resposta.contato !== 'nao' && linha(`Cobrado ${LEMBRETE_PESQ.vezes} vezes sem retorno do fornecedor.`),
    h('button', { class: 'on', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await marcar(c, 'reaberto'); } catch (x) { b.disabled = false; b.textContent = 'Erro: ' + x.message; } } }, '📞 Tentar de novo'));
  else if (novo) acoes = admin() ? h('div', {}, responderPesquisa(c, filtro), h('div', { class: 'opcoes' }, foraCatalogo(c)), naoMesmo(c))
    : (() => { const caixa = h('div');  // 14/12: cartão do Victor curto
      return h('div', {}, caixa, h('div', { class: 'opcoes' }, h('button', { class: 'on', onclick: e => { e.currentTarget.remove(); caixa.replaceChildren(responderPesquisa(c, filtro)); } }, '✍️ Responder'),
        foraCatalogo(c)), naoMesmo(c)); })();
  else if (lem && lem.estado === 'cobrar') acoes = responderPesquisa(c, filtro, c.resposta);
  else acoes = h('div', {}, lem && lem.proximo && linha(`Volta para cobrar o fornecedor em ${dataBr(lem.proximo)}.`), ...comAtualizar('Atualizar resposta'));
  const vincVisivel = admin() || (tv.vinculado && est !== 'foracat');
  const historico = [(superada || desatualizada) && h('div', { class: 'pesq-resp' }, ...respostaPesquisa(c, true)), historicoPerguntas(c)].filter(Boolean);
  return h('div', { class: 'card pesq' },
    // 1) anúncio e produto vinculado
    h('div', { class: 'pesq-topo' },
      // foto do catálogo do fornecedor como principal (07/12); a do Mercado Livre pequena, de referência
      h('div', { class: 'pesq-fotos' },
        c.img_forn ? h('a', { href: c.img_forn, target: '_blank' }, h('img', { src: c.img_forn, alt: 'Foto do fornecedor', class: 'pesq-foto', loading: 'lazy' }))
          : c.img ? h('img', { src: c.img, alt: '', class: 'pesq-foto', loading: 'lazy' }) : h('div', { class: 'pesq-foto' }),
        c.img_forn && c.img && h('img', { src: c.img, alt: 'Foto do Mercado Livre', class: 'pesq-foto-ml', loading: 'lazy', title: 'Mercado Livre' })),
      h('div', {},
        h('b', {}, tv.titulo),
        c.link_ml && h('div', {}, h('a', { href: c.link_ml, target: '_blank' }, 'ver no Mercado Livre'), c.indireta === true && [' ', tagIndireta()]),
        vincVisivel && vinculadoPesq(c, tv.vinculado),
        // 2) situação
        ...estado,
        desatualizada && linha(`🔄 Card atualizado pela pesquisa em ${dia(c.atualizado_em)}`),
        c.pergunta && est !== 'estoque' && h('div', { class: 'pesq-pergunta' }, admin() ? '❓ aguardando o Victor: ' : '❓ Pergunta do admin: ', h('b', {}, c.pergunta),
          h('div', { class: 'sub' }, `desde ${quando(c.pergunta_desde)}`)),
        // 3) números
        c.custo > 0 && est !== 'foracat' && linha(`${admin() ? 'Preço de compra analisado (inicial)' : 'Preço de compra sugerido'}: ${reais(c.custo)}`),  // 14/12: rótulo do admin
        linha(`Volume: ${volume}`),
        est !== 'foracat' && linha('Fornecedor: ', h('b', {}, c.fornecedor || '—'), c.codigo_fornecedor ? ` (cód. ${c.codigo_fornecedor})` : ''),
        est !== 'foracat' && linha('Telefone: ', tel(c.telefone), c.telefone_obs ? ` (${c.telefone_obs})` : ''),
        // 4) fotos dos compradores e PDF
        h('div', { class: 'opcoes' }, fotosCompradores(c), pdfAnalise(c, perfil) && h('button', { class: 'sec', onclick: () => verComprovante(c.pdf_id) }, '📄 PDF da análise'),
          // 15/12: página do catálogo do custo, imagem privada (o servidor só manda `pagina_id` ao admin)
          admin() && c.pagina_id && h('button', { class: 'sec', onclick: () => abrirModal(imagemPrivada(c.pagina_id, 'width:100%;height:auto')) }, '📒 Página do catálogo')))),  // PDF: só admin
    anunciosPesq(c),
    // 14/12: nosso produto (analisado → metas de 10% e 20% → simulação), separado do similar (informativo)
    admin() && est === 'renegociar' && blocoRenegociacao(c),
    admin() && c.lucro_rs != null && est !== 'foracat' && h('details', { class: 'pesq-conta' }, h('summary', { class: 'sub' }, `Conta da pesquisa · ${String(c.margem_pct).replace('.', ',')}%`),
      h('div', {}, `Preço de venda ${reais(c.preco_venda)}`),
      h('div', {}, `− Custo do produto ${reais(c.custo)}`),
      h('div', {}, `− Imposto (${Math.round(Number(c.imposto_pct) * 100)}%) ${reais(c.imposto_rs)}`),
      h('div', {}, `− Taxas da plataforma (comissão ${Math.round(Number(c.comissao_pct) * 1000) / 10}% + frete) ${reais(Number(c.comissao_rs) + Number(c.frete || 0))}`),
      h('div', { class: 'pesq-lucro' }, h('b', {}, `Lucro líquido ${reais(c.lucro_rs)}`), h('b', {}, `${String(c.margem_pct).replace('.', ',')}%`)),
      (c.alternativas || []).length > 0 && h('div', { class: 'sub' }, 'Outros fornecedores: ' + c.alternativas.map(a => `${a.fornecedor} ${reais(a.custo)}`).join(' · '))),
    // 5) resposta atual
    comResp && h('div', { class: 'pesq-resp' }, ...respostaPesquisa(c, false, desatualizada)),
    admin() && comResp && !desatualizada && blocoSimilar(c),
    // 6) histórico recolhido (respostas superadas e perguntas já respondidas)
    historico.length > 0 && h('details', { class: 'pesq-hist' }, h('summary', { class: 'sub' }, '🕘 Histórico'), ...historico),
    // 7) ações
    acoes);
}

// Etapas (admin, 12/12): ✅ Validar (Respondidos → Validados) e ⭐ Aprovar (Validados → Aprovados); desfazer volta uma etapa. Toque duplo.
function botaoEtapa(c, acao, desfazer) {
  const validar = acao === 'pesquisa_validar';
  const rot = desfazer ? (validar ? '↩️ Desfazer validação' : '↩️ Desfazer aprovação') : (validar ? '✅ Validar' : '⭐ Aprovar');
  const destino = validar ? (desfazer ? 'respondidos' : 'validados') : (desfazer ? 'validados' : 'aprovados');
  const bt = h('button', { class: desfazer ? 'sec' : 'on', onclick: async () => {
    if (bt.dataset.certo !== 'sim') { bt.dataset.certo = 'sim'; bt.textContent = 'Toque de novo para confirmar'; return; }
    bt.disabled = true;
    try { await post(acao, { card_id: c.id, desfazer: desfazer || undefined }); await carregar(); telaPesquisa(destino); }
    catch (e) { bt.disabled = false; bt.dataset.certo = ''; bt.textContent = 'Erro: ' + e.message; }
  } }, rot);
  return bt;
}

// 📕 Fora do catálogo (operador 14/12): o fornecedor vende o produto no ML mas não põe no catálogo (Inova/Basike). Toque duplo.
function foraCatalogo(c) {
  const bt = h('button', { class: 'sec', onclick: async () => {
    if (bt.dataset.certo !== 'sim') { bt.dataset.certo = 'sim'; bt.textContent = 'Toque de novo: o fornecedor vende no ML e não põe no catálogo'; return; }
    bt.disabled = true;
    try { await post('pesquisa_responder', { card_id: c.id, status: 'fora_catalogo', obs: 'o fornecedor vende no ML e não põe no catálogo' }); await carregar(); telaPesquisa('foracat'); }
    catch (e) { bt.disabled = false; bt.dataset.certo = ''; bt.textContent = 'Erro: ' + e.message; } } }, '📕 Fora do catálogo');
  return bt;
}
// 🔀 Correspondência indireta (14/12): anúncio parecido, mas não o mesmo produto; revalidar quando chegar catálogo novo.
const tagIndireta = () => h('span', { class: 'tag', title: 'Parecido, mas não é o mesmo produto: revalidar quando chegar catálogo novo' }, '🔀 Correspondência indireta');
// Produto vinculado ao anúncio (14/12): o código identificado do card (era o "= …" do título); sem código, vazio. Só o admin edita.
// Depois de salvar o código (operador 14/12): logo abaixo, botões para mandar o card a um filtro (situação do admin).
let vinculoSalvo = '';
const FILTROS_ADMIN = [['fora_catalogo', '📕 Fora do catálogo', 'foracat'], ['aguardando_estoque', '⏳ Aguardando estoque', 'estoque'],
  ['fornecedor_a_buscar', '🔍 Fornecedor a buscar', 'fornbuscar'], ['sem_correspondencia', 'Sem correspondência', 'semcorr']];
function mandarFiltro(c) {
  const msg = h('div', { class: 'sub' });
  const bts = FILTROS_ADMIN.map(([st, rot, aba]) => h('button', { class: abaP(c) === aba ? 'on' : 'sec', onclick: async e => {
    const b = e.currentTarget;
    if (b.dataset.certo !== 'sim') { b.dataset.certo = 'sim'; b.textContent = `Toque de novo: ${rot}`; return; }
    bts.forEach(x => { x.disabled = true; });
    try { await post('pesquisa_situacao', { card_id: c.id, situacao: st }); vinculoSalvo = ''; await carregar(); telaPesquisa(aba); }
    catch (x) { bts.forEach(y => { y.disabled = false; }); b.dataset.certo = ''; b.textContent = rot; msg.textContent = 'Não mandou: ' + x.message; } } }, rot));
  return h('div', { class: 'pesq-form' }, h('label', {}, 'Mandar o card para o filtro'), h('div', { class: 'opcoes' }, bts), msg);
}
function vinculadoPesq(c, vinc) {
  const linha = h('div', { class: 'sub' }, 'Produto vinculado: ', vinc ? h('b', {}, vinc) : h('i', {}, 'código não identificado'));
  if (!admin()) return linha;
  const tx = h('input', { type: 'text', maxlength: '120', placeholder: 'Fornecedor e código (ex.: Basike Ba-FON240)' }); tx.value = vinc;
  const [bt, msg] = botaoSalvar('Salvar código', async () => {
    await post('pesquisa_vinculo', { card_id: c.id, texto: tx.value.trim() }); vinculoSalvo = c.id; await carregar(); telaPesquisa(abaP(c)); });
  bt.classList.remove('enviar');
  const caixa = h('div', { class: 'pesq-form', hidden: true }, h('label', {}, 'Código do produto vinculado ao anúncio (vazio = não identificado)'), tx, bt, msg);
  const abrir = h('button', { class: 'sec', style: 'padding:4px 10px;font-size:12px;margin:2px 0', onclick: () => { caixa.hidden = false; abrir.remove(); tx.focus(); } }, '✏️ Editar código do produto vinculado ao anúncio');
  return h('div', {}, linha, abrir, caixa, vinculoSalvo === c.id && [h('div', { class: 'sub' }, '✅ Código salvo.'), mandarFiltro(c)]);
}

// Admin devolve para reanálise (12/12; 14/12: um botão só, tudo vai para Sem correspondência), com observação e print opcional.
function devolverAdmin(c) {
  let status = '';
  const obs = h('textarea', { maxlength: '1000', rows: '3', placeholder: 'O que não bate? (ex.: o do fornecedor não tem teclado numérico)' });
  const comp = campoComprovante(false, false, false, 'Print (opcional)');
  const [bt, msg] = botaoSalvar('Devolver para reanálise', async () => {
    if (!obs.value.trim() && !comp.arquivo()) throw new Error('escreva o motivo ou anexe o print');
    const file_id = comp.arquivo() ? (await post('arquivo', await lerComprovante(comp.arquivo()))).file_id : '';
    await post('pesquisa_responder', { card_id: c.id, status, obs: obs.value.trim(), file_id });
    await carregar(); telaPesquisa(ABA_DO_STATUS[status]);
  });
  bt.classList.remove('enviar');
  const caixa = h('div', { class: 'pesq-form', hidden: true }, h('label', {}, 'Observação'), obs, comp.el, bt, msg);
  const abrir = (s, txt) => h('button', { class: 'sec', onclick: () => { status = s; caixa.hidden = false; bt.textContent = `Devolver: ${txt}`; obs.focus(); } }, txt);
  return h('div', {}, h('div', { class: 'opcoes' }, abrir('sem_correspondencia', '↩️ Sem correspondência')), caixa);
}

// Pergunta objetiva ao Victor (admin, 13/12): o card volta para os Abertos dele (bloco ❓) até ele responder de novo.
function perguntarAdmin(c) {
  const tx = h('textarea', { maxlength: '500', rows: '3', placeholder: 'Ex.: A cor é aço inox prata escovada? Tem dispenser de sabão?' });
  const [bt, msg] = botaoSalvar('Enviar pergunta ao Victor', async () => { if (!tx.value.trim()) throw new Error('escreva a pergunta');
    await post('pesquisa_perguntar', { card_id: c.id, pergunta: tx.value.trim() }); await carregar(); telaPesquisa(abaP(c)); });
  bt.classList.remove('enviar');
  const caixa = h('div', { class: 'pesq-form', hidden: true }, h('label', {}, 'Pergunta ao Victor'), tx, bt, msg);
  if (c.pergunta) { tx.value = c.pergunta; bt.textContent = 'Salvar a pergunta editada'; }  // 14/12: ✏️ Editar pergunta (vem preenchida)
  const abrir = h('button', { class: 'sec', onclick: () => { caixa.hidden = false; abrir.remove(); tx.focus(); } }, c.pergunta ? '✏️ Editar pergunta' : '❓ Perguntar ao Victor');
  const retirar = c.pergunta && h('button', { class: 'sec', onclick: async e => { const b = e.currentTarget;
    if (b.dataset.certo !== 'sim') { b.dataset.certo = 'sim'; b.textContent = 'Toque de novo para retirar'; return; }
    b.disabled = true; try { await post('pesquisa_perguntar', { card_id: c.id, desfazer: true }); await carregar(); telaPesquisa(abaP(c)); }
    catch (x) { b.disabled = false; b.dataset.certo = ''; b.textContent = 'Erro: ' + x.message; } } }, '↩️ Retirar a pergunta');
  return h('div', {}, h('div', { class: 'opcoes' }, abrir, retirar), caixa);
}

// Resposta objetiva à pergunta do admin (operador 13/12), card já respondido: a resposta do card e a etapa ficam.
function responderPergunta(c, filtro) {
  const tx = h('textarea', { maxlength: '1000', rows: '3', placeholder: 'Resposta à pergunta do admin' });
  const [bt, msg] = botaoSalvar('Responder', async () => { if (!tx.value.trim()) throw new Error('escreva a resposta');
    await post('pesquisa_responder_pergunta', { card_id: c.id, texto: tx.value.trim() }); await carregar(); telaPesquisa(filtro); });
  return h('div', { class: 'pesq-form' }, h('label', {}, 'Sua resposta'), tx, bt, msg);
}
// Perguntas já respondidas pelo Victor no card (13/12), da mais velha para a mais nova.
function historicoPerguntas(c) {
  const hs = (c.perguntas_hist || []).filter(x => x.resposta);
  return hs.length > 0 && h('div', { class: 'pesq-resp' }, hs.map(x => h('div', { class: 'pesq-obs' },
    h('div', { class: 'sub' }, `❓ ${x.pergunta}`), h('div', {}, '💬 Victor: ', h('b', {}, x.resposta), h('span', { class: 'sub' }, ` · ${quando(x.resposta_em)}`)))));
}

// Anotação da análise minuciosa (12/12): texto livre do admin ou do Mac; a última vale.
function notaAnalise(c) {
  const tx = h('textarea', { maxlength: '2000', rows: '3', placeholder: 'Volume do anúncio e do similar, se é o mesmo produto, mercado…' });
  if (c.nota) tx.value = c.nota.texto;
  const [bt, msg] = botaoSalvar('Salvar anotação', async () => { if (!tx.value.trim()) throw new Error('escreva a anotação');
    await post('pesquisa_nota', { card_id: c.id, texto: tx.value.trim() }); await carregar(); telaPesquisa(abaP(c)); });
  bt.classList.remove('enviar');
  return h('div', { class: 'pesq-form' }, h('label', {}, 'Anotação da análise'),
    c.nota && h('div', { class: 'sub' }, `Última: ${quando(c.nota.em)} ${c.nota.quem === 'mac' ? 'Mac' : QUEM[c.nota.quem] || c.nota.quem}`), tx, bt, msg);
}

const pct = m => `${Number(m).toFixed(1).replace('.', ',')}%`;
// Conta com o que o Victor respondeu (só admin; o servidor faz e só manda ao admin).
function contaVictor(k, c) {
  const titulo = k.origem === 'similar' ? ['Similar ', h('a', { href: k.link, target: '_blank', rel: 'noopener' }, 'anúncio'), ` vendendo a ${reais(k.preco_venda)}, comprando a ${reais(k.custo)}`,
      k.custo_fonte ? ` (${k.custo_fonte})` : k.custo_proprio === false ? ' (sem o custo do similar: usa o do nosso produto)' : '']
    : [`Com o preço do Victor: ${k.rotulo} a ${reais(k.custo)}, no anúncio do card (${reais(k.preco_venda)})`];
  // 14/12: a conta inteira (preço de venda, custo, comissão, frete, imposto, lucro)
  return h('div', { class: 'pesq-conta' }, h('div', { class: 'sub' }, ...titulo),
    h('div', {}, `Preço de venda ${reais(k.preco_venda)}`), h('div', {}, `− Custo ${reais(k.custo)}`),
    h('div', {}, `− Comissão ${reais(k.comissao_rs)} · − Frete ${reais(k.frete)} · − Imposto ${reais(k.imposto_rs)}`),
    h('div', { class: 'pesq-lucro' }, h('b', {}, `Lucro líquido ${reais(k.lucro_rs)}`), h('b', {}, pct(k.margem_pct))));
}

// Bloco do nosso produto no "Buscar renegociação" (operador 14/12; só admin): 1. analisado (inicial) → 2. metas de 10% e 20%
// MANTENDO a venda do nosso anúncio → 3. simulação de cada meta (venda, custo, imposto, comissão/taxa, frete, lucro líquido).
function blocoRenegociacao(c) {
  const sim = simulacaoRenegociacao(c), pv = c.custo_ideal_preco || c.preco_venda;
  const meta = (v, m) => v ? [h('b', {}, reais(v)), ` = ${m}%`] : '';
  return h('div', { class: 'card pesq-bloco' }, h('b', {}, '🎯 Nosso produto — renegociação'),
    c.custo > 0 && h('div', {}, '1. Analisado (inicial): compra ', h('b', {}, reais(c.custo)), c.margem_pct != null && c.preco_venda ? ` → ${pct(c.margem_pct)} vendendo a ${reais(c.preco_venda)}` : ''),
    (c.custo_max || c.custo_ideal) && h('div', {}, `2. Metas de compra (venda fixa em ${reais(pv)}): `, meta(c.custo_max, 10), c.custo_max && c.custo_ideal ? ' · ' : '', meta(c.custo_ideal, 20)),
    sim.length > 0 && h('div', {}, '3. Simulação'),
    sim.map(l => h('div', { class: 'pesq-conta' }, h('div', { class: 'sub' }, `Meta ${l.meta}%: comprando a ${reais(l.custo)}`),
      h('div', {}, `Preço de venda ${reais(l.preco_venda)}`), h('div', {}, `− Custo ${reais(l.custo)}`), h('div', {}, `− Imposto ${reais(l.imposto_rs)}`),
      h('div', {}, `− Comissão/taxa ${reais(Math.round((l.comissao_rs + l.taxa_fixa) * 100) / 100)} · − Frete ${reais(l.frete)}`),
      h('div', { class: 'pesq-lucro' }, h('b', {}, `Lucro líquido ${reais(l.lucro_rs)}`), h('b', {}, pct(l.margem_pct))))));
}
// Similar do Victor (14/12; só admin): informativo, não é o foco da negociação; conta com o custo do similar e a venda dele.
function blocoSimilar(c) {
  const ks = (c.contas_victor || []).filter(k => k.origem === 'similar');
  return ks.length ? h('div', { class: 'card pesq-bloco' }, h('b', {}, '🔗 Similar (informativo, não é o foco da negociação)'), ks.map(k => contaVictor(k, c))) : null;
}

// Resposta do Victor no card: contato, fornecedores e preços achados, disponibilidade; admin vê a conta com cada preço.
function respostaPesquisa(c, historico = false, semVelhos = false) {  // semVelhos (14/12): card atualizado depois — sem observação, similares e contas dos similares  // historico (14/12): resposta superada — só cabeçalho e observação
  const r = c.resposta, fs = r.fornecedores && r.fornecedores.length ? r.fornecedores : (r.preco_atual ? [{ fornecedor: c.fornecedor, preco: r.preco_atual }] : []);
  const ind = r.indireta === 'sim' && (!!r.catalogo || (r.similares || []).some(x => !similarDireto(c, x.link)));  // 14/12: link do próprio anúncio = direta
  const cab = { indireta: ind ? '❌ Não é o mesmo produto · 🔀 correspondência indireta' : '❌ Não é o mesmo produto', fora_catalogo: '📕 Fora do catálogo do fornecedor', fornecedor_a_buscar: '❌ Não é o mesmo produto · 🔍 fornecedor a buscar', sem_correspondencia: '❌ Não é o mesmo produto · sem correspondência' }[r.status];
  const linhas = [h('div', {}, `${cab || (r.contato === 'sim' ? '✅ Conseguiu contato' : r.contato === 'aguardando' ? '⏳ Aguardando retorno do fornecedor' : '❌ Não conseguiu contato')} · ${quando(r.em)} ${QUEM[r.quem] || r.quem}`)];
  // 13/12: marca/código vistos nas fotos dos compradores (passo 1 do "Não é o mesmo produto"); a foto, se houver, só o admin abre
  if (historico) { if (r.obs) linhas.push(h('div', { class: 'sub pesq-obs' }, r.obs)); return linhas; }
  const mv = r.marca_vista;
  if (mv) linhas.push(h('div', {}, `📷 Nas fotos dos compradores: ${[mv.marca, mv.codigo].filter(Boolean).join(' · ')}`,
    admin() && mv.file_id ? [' ', h('button', { class: 'sec', onclick: () => verComprovante(mv.file_id) }, 'Ver foto')] : ''));
  fs.forEach(f => linhas.push(h('div', {}, `• ${f.fornecedor}${f.codigo ? ` (cód. ${f.codigo})` : ''}: ${reais(f.preco)}${f.un_caixa ? ` · caixa com ${f.un_caixa} un` : ''}`)));
  if (r.disponivel) linhas.push(h('div', {}, r.disponivel === 'sim' ? '📦 Disponibilidade imediata' : r.disponivel === 'esgotado' ? '🚫 Sem estoque no fornecedor'
    : `⏳ Chega em ${r.dias} ${Number(r.dias) > 1 ? 'dias úteis' : 'dia útil'}`));
  if (ind && !semVelhos) linhas.push(h('div', {}, tagIndireta(), ' parecido, não o mesmo produto: revalidar quando chegar catálogo novo'));
  if (r.obs && !semVelhos) linhas.push(h('div', { class: 'sub pesq-obs' }, r.obs));
  if (r.catalogo) linhas.push(h('div', {}, `📒 Catálogo: ${r.catalogo.fornecedor} · ${r.catalogo.codigo} · ${r.catalogo.esgotado ? 'esgotado' : 'compra ' + reais(r.catalogo.preco)}`));
  (semVelhos ? [] : r.similares || []).forEach((x, i) => linhas.push(h('div', {}, '🔗 ', h('a', { href: x.link, target: '_blank', rel: 'noopener' },
    r.status === 'sem_correspondencia' ? 'Similar do nosso catálogo no ML' : similarDireto(c, x.link) ? 'Mesmo anúncio (correspondência direta)' : r.indireta === 'sim' && !r.catalogo && i === 0 ? 'Produto que mais corresponde' : 'Similar'),
    x.preco ? ` · vende por ${reais(x.preco)}` : '', admin() && x.preco_victor ? ` (o Victor escreveu ${reais(x.preco_victor)}; corrigido)` : '', r.indireta === 'sim' && !similarDireto(c, x.link) && [' ', tagIndireta()])));
  if (admin()) (c.contas_victor || []).filter(k => k.origem !== 'similar').forEach(k => linhas.push(contaVictor(k, c)));  // similar: blocoSimilar
  return linhas;
}

function responderPesquisa(c, filtro, antes = null) {
  let contato = '', disponivel = '';
  // Campos fixos (12/12): fornecedor, código, preço de compra (obrigatório) e unidades por caixa.
  const linhaForn = (x = {}) => {
    const f = h('input', { type: 'text', maxlength: '80', placeholder: 'Fornecedor' }); f.value = x.fornecedor || '';
    const cod = h('input', { type: 'text', maxlength: '60', placeholder: 'Código do produto' }); cod.value = x.codigo || '';
    const p = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Preço de compra (R$)' }); if (x.preco) p.value = String(x.preco).replace('.', ',');
    const cx = h('input', { type: 'tel', inputmode: 'numeric', placeholder: 'Unidades por caixa' }); if (x.un_caixa) cx.value = String(x.un_caixa);
    const el = h('div', { class: 'pesq-forn-bloco' }, h('div', { class: 'pesq-forn' }, f, cod), h('div', { class: 'pesq-forn' }, p, cx));
    el.ler = () => ({ fornecedor: f.value.trim(), codigo: cod.value.trim(), preco: p.value.trim() ? numero(p.value) : '', un_caixa: cx.value.trim() ? inteiro(cx.value) : '', cxTxt: cx.value.trim() });
    return el;
  };
  const antForn = (antes && antes.fornecedores) || [];
  const forns = h('div', {}, ...(antForn.length ? antForn.map(linhaForn) : [linhaForn({ fornecedor: c.fornecedor || '', codigo: c.codigo_fornecedor || '' })]));
  const mais = h('button', { class: 'sec', onclick: () => forns.append(linhaForn()) }, '➕ Outro fornecedor');
  const dias = h('input', { type: 'tel', inputmode: 'numeric', placeholder: 'Ex.: 2' });
  const blocoDias = h('div', {}, h('p', {}, 'Quantos dias úteis para chegar o produto?'), dias);
  const dispOpc = h('div', { class: 'opcoes' });
  const pintarDisp = () => {
    dispOpc.replaceChildren(
      h('button', { class: disponivel === 'sim' ? 'on' : 'sec', onclick: () => { disponivel = 'sim'; pintarDisp(); } }, '📦 Sim'),
      h('button', { class: disponivel === 'nao' ? 'on' : 'sec', onclick: () => { disponivel = 'nao'; pintarDisp(); } }, '⏳ Não, chega em alguns dias'),
      h('button', { class: disponivel === 'esgotado' ? 'on' : 'sec', onclick: () => { disponivel = 'esgotado'; pintarDisp(); } }, '🚫 Sem estoque no fornecedor'));
    blocoDias.hidden = disponivel !== 'nao';
  };
  pintarDisp();
  const blocoSim = h('div', {}, h('p', {}, h('b', {}, 'Fornecedor, código, preço de compra e unidades por caixa')), forns, mais, h('p', {}, 'Disponibilidade imediata?'), dispOpc, blocoDias);
  const opc = h('div', { class: 'opcoes' });
  const pintar = () => {
    // Tocar de novo no marcado desmarca; nada é salvo até "Salvar resposta" (operador 09/12).
    const bt = (v, txt) => h('button', { class: contato === v ? 'on' : 'sec', onclick: () => { contato = contato === v ? '' : v; pintar(); } }, txt);
    opc.replaceChildren(bt('sim', '✅ Sim'), bt('aguardando', '⏳ Aguardando retorno'), bt('nao', '❌ Não'));
    blocoSim.hidden = contato !== 'sim';
  };
  pintar();
  // Similares (operador 09/12; à vista desde 12/12): link do anúncio + preço de venda. Observação: texto livre, opcional.
  const obs = h('textarea', { maxlength: '1000', rows: '4', placeholder: 'Anotações sobre o produto, retorno do fornecedor…' });
  const linhaSim = (x = null) => {
    const l = h('input', { type: 'url', placeholder: 'Link do anúncio' }), p = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Preço de venda (R$)' });
    if (x) { l.value = x.link || ''; p.value = x.preco ? String(x.preco).replace('.', ',') : ''; }
    const el = h('div', { class: 'pesq-forn' }, l, p); el.ler = () => ({ link: l.value.trim().split('#')[0], preco: p.value.trim() }); return el;  // sem o rastreio do ML
  };
  const antSims = (antes && antes.similares) || [];  // "Atualizar resposta": a anterior vem preenchida
  const sims = h('div', {}, ...(antSims.length ? antSims.map(linhaSim) : [linhaSim()]));
  let temSim = antSims.length ? 'sim' : '';
  const simOpc = h('div', { class: 'opcoes' }), blocoSims = h('div', { hidden: true }, sims, h('button', { class: 'sec', onclick: () => sims.append(linhaSim()) }, '➕ Outro similar'));
  const pintarSim = () => {
    const b = (v, txt) => h('button', { class: temSim === v ? 'on' : 'sec', onclick: () => { const exige = indireta === 'sim' && onde === 'ml'; if (exige && v !== 'sim') return; temSim = temSim === v ? '' : v; if (exige) temSim = 'sim'; pintarSim(); } }, txt);
    simOpc.replaceChildren(b('sim', 'Sim'), b('nao', 'Não')); blocoSims.hidden = temSim !== 'sim';
  };
  pintarSim();
  // Correspondência indireta (operador 09/12): Sim abre os similares e exige o que mais corresponde (link + preço).
  let indireta = (antes && antes.indireta) || '';
  let onde = antes && antes.catalogo ? 'catalogo' : antes && antes.indireta === 'sim' ? 'ml' : '';
  const cat = campoCatalogo(c, antes && antes.catalogo);
  const blocoCat = h('div', { hidden: onde !== 'catalogo' }, cat.el);
  const dicaInd = h('p', { class: 'sub', hidden: true }, 'Coloque no 1º similar o anúncio que mais corresponde (link e preço de venda).');
  const ondeEl = escolhaOnde(onde, k => { onde = k; blocoCat.hidden = k !== 'catalogo'; dicaInd.hidden = k !== 'ml'; if (k === 'ml') temSim = 'sim'; pintarSim(); });
  const blocoOnde = h('div', { hidden: indireta !== 'sim' }, h('p', {}, 'Onde está a correspondência?'), ondeEl, blocoCat, dicaInd);
  const indOpc = h('div', { class: 'opcoes' });
  const pintarInd = () => {
    const b = (v, txt) => h('button', { class: indireta === v ? 'on' : 'sec', onclick: () => { indireta = indireta === v ? '' : v; pintarInd(); pintarSim(); } }, txt);
    indOpc.replaceChildren(b('sim', 'Sim'), b('nao', 'Não')); blocoOnde.hidden = indireta !== 'sim';
  };
  pintarInd();
  const blocoSimilar = h('div', {}, h('p', {}, h('b', {}, 'Achou anúncio parecido no Mercado Livre? (link e preço de venda)')), simOpc, blocoSims,
    h('p', {}, h('b', {}, 'Correspondência indireta?')), indOpc, blocoOnde);
  const blocoObs = h('div', { hidden: true }, h('label', {}, 'Observação (opcional)'), obs);
  const abrirObs = h('button', { class: 'sec', onclick: () => { blocoObs.hidden = false; abrirObs.remove(); obs.focus(); } }, '📝 Observação (opcional)');
  if (antes && antes.obs) { obs.value = antes.obs; blocoObs.hidden = false; abrirObs.hidden = true; }
  if (perguntaVictor(c)) { blocoObs.hidden = false; abrirObs.hidden = true; blocoObs.firstChild.textContent = 'Resposta à pergunta do admin (na observação)'; }
  if (antes && antes.contato) { contato = antes.contato; pintar(); }
  if (antes && antes.disponivel) { disponivel = antes.disponivel; if (antes.dias) dias.value = String(antes.dias); pintarDisp(); }
  const [bt, msg] = botaoSalvar('Salvar resposta', async () => {
    if (!contato) throw new Error('marque se conseguiu contato');
    const similares = temSim === 'sim' ? [...sims.children].map(el => el.ler()).filter(x => x.link || x.preco) : [];
    if (similares.some(x => !/^https?:\/\/\S+$/.test(x.link))) throw new Error('cole o link completo do similar (começa com http)');
    if (similares.some(x => !numero(x.preco))) throw new Error('preço de venda do similar');
    if (indireta === 'sim' && !onde) throw new Error('correspondência indireta: escolha onde está (anúncio ou catálogo)');
    const catalogo = indireta === 'sim' && onde === 'catalogo' ? cat.ler() : null;
    if (indireta === 'sim' && onde === 'ml' && !similares.length) throw new Error('correspondência indireta: coloque o link e o preço do anúncio que mais corresponde');
    const corpo = { card_id: c.id, contato, obs: obs.value.trim(), indireta, catalogo, similares: similares.map(x => ({ link: x.link, preco: numero(x.preco) })) };
    let fs = [];
    if (contato === 'sim') {
      fs = [...forns.children].map(el => el.ler()).filter(f => f.fornecedor || f.preco !== '' || f.codigo);
      if (!fs.length || fs.some(f => !f.fornecedor)) throw new Error('preencha o nome do fornecedor');
      if (disponivel !== 'esgotado' && fs.some(f => !(f.preco > 0))) throw new Error('preencha o preço de compra');  // 14/12: sem estoque, o preço pode faltar
      if (fs.some(f => f.cxTxt && !(f.un_caixa > 0))) throw new Error('unidades por caixa: só o número');
      if (!disponivel) throw new Error('marque a disponibilidade');
      if (disponivel === 'nao' && !(inteiro(dias.value) > 0)) throw new Error('informe quantos dias úteis');
      fs = fs.map(({ cxTxt, ...f }) => f);
      Object.assign(corpo, { fornecedores: fs, disponivel, dias: disponivel === 'nao' ? inteiro(dias.value) : '' });
    }
    const rot = { sim: '✅ Conseguiu contato', aguardando: '⏳ Aguardando retorno', nao: '❌ Não conseguiu contato' }[contato];
    if (!(await confirmar('Salvar resposta', [['Produto', c.titulo], ['Contato', rot], ...fs.map(f => ['Fornecedor', `${f.fornecedor}${f.codigo ? ' ' + f.codigo : ''} · ${reais(f.preco)}${f.un_caixa ? ` · caixa ${f.un_caixa} un` : ''}`]),
      ...(corpo.obs ? [['Observação', corpo.obs.slice(0, 80)]] : []), ...(indireta === 'sim' ? [['Correspondência', 'indireta']] : []),
      ...(similares.length ? [['Similares', String(similares.length)]] : [])], true, 'Confirma salvar esta resposta? Se precisar, dá para responder de novo depois.'))) throw NAO;
    await post('pesquisa_responder', corpo);
    await carregar(); const nc = (dados.pesquisa || []).find(x => x.id === c.id); telaPesquisa(nc ? abaP(nc) : 'abertos');  // 14/12: vai para onde o card ficou (Respondidos, Aguardando estoque…)
  });
  bt.classList.remove('enviar');  // dentro do card: botão do tamanho normal
  return h('div', { class: 'pesq-form' }, h('p', {}, h('b', {}, 'Conseguiu contato com o fornecedor?')), opc, blocoSim, blocoSimilar, abrirObs, blocoObs, bt, msg);
}

// Correspondência no catálogo do fornecedor (operador 09/12, ex. difusor = BM031C da B-Max, esgotado): fornecedor, código e
// preço de compra ou "Esgotado". Devolve { el, ler() } — ler() dá o objeto ou lança o erro do que falta.
function campoCatalogo(c, antes = null) {
  const f = h('input', { type: 'text', maxlength: '80', placeholder: 'Fornecedor' }), cod = h('input', { type: 'text', maxlength: '60', placeholder: 'Código do produto (ex.: BM031C)' });
  const p = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Preço de compra (R$)' }), esg = h('input', { type: 'checkbox' });
  // 14/12: não preenche com o fornecedor do card (era a origem do "KapBom Home" nas respostas dos fones Basike)
  f.value = (antes && antes.fornecedor) || ''; cod.value = (antes && antes.codigo) || '';
  if (antes && antes.preco) p.value = String(antes.preco).replace('.', ',');
  esg.checked = !!(antes && antes.esgotado); p.disabled = esg.checked;
  esg.onchange = () => { p.disabled = esg.checked; if (esg.checked) p.value = ''; };
  const el = h('div', {}, h('div', { class: 'pesq-forn' }, f, cod), h('div', { class: 'pesq-forn' }, p, h('label', { class: 'chk' }, esg, ' Esgotado')));
  return { el, ler: () => {
    if (!f.value.trim()) throw new Error('nome do fornecedor do catálogo');
    if (!cod.value.trim()) throw new Error('código do produto no catálogo');
    if (!esg.checked && !numero(p.value)) throw new Error('preço de compra ou marque Esgotado');
    return { fornecedor: f.value.trim(), codigo: cod.value.trim(), preco: esg.checked ? '' : numero(p.value), esgotado: esg.checked };
  } };
}
// Onde está a correspondência indireta: 📢 anúncio do Mercado Livre (link + preço) ou 📒 catálogo do fornecedor.
function escolhaOnde(atual, mudou) {
  const box = h('div', { class: 'opcoes' });
  const pintar = v => box.replaceChildren(...[['ml', '📢 Anúncio do Mercado Livre'], ['catalogo', '📒 Catálogo do fornecedor']].map(([k, t]) =>
    h('button', { class: v === k ? 'on' : 'sec', onclick: () => { pintar(k); mudou(k); } }, t)));
  pintar(atual); return box;
}

// ↩️ Voltar para contato (operador 09/12): desfaz uma resposta errada; toque duplo.
function voltarContato(c, marcar) {
  const bt = h('button', { class: 'sec', onclick: async () => {
    if (bt.dataset.certo !== 'sim') { bt.dataset.certo = 'sim'; bt.textContent = 'Toque de novo para voltar'; return; }
    bt.disabled = true; try { await marcar(c, 'reaberto'); } catch (e) { bt.disabled = false; bt.textContent = 'Erro: ' + e.message; }
  } }, '↩️ Voltar para contato');
  return bt;
}

// ❌ Não é o mesmo produto (operador 13/12): um botão no lugar de "Sem correspondência" + "Correspondência indireta".
// Três perguntas, uma de cada vez (a seguinte aparece quando a anterior é respondida); o Victor não escolhe a aba:
// catálogo ou outro anúncio → Sem correspondência com a tag 🔀 Correspondência indireta (14/12); só marca/código → Fornecedor a
// buscar; nada → Sem correspondência.
function naoMesmo(c) {
  const caixa = h('div', { class: 'pesq-form', hidden: true });
  const resp = {};
  const passo = (n, pergunta, sim, nao, campos) => {
    const opc = h('div', { class: 'opcoes' }), el = h('div', { hidden: n > 1 }, h('p', {}, h('b', {}, `${n}. ${pergunta}`)), opc, campos);
    const pintar = () => opc.replaceChildren(...[['sim', sim], ['nao', nao]].map(([v, t]) =>
      h('button', { class: resp[n] === v ? 'on' : 'sec', onclick: () => { resp[n] = v; campos.hidden = v !== 'sim'; pintar(); seguir(); } }, t)));
    campos.hidden = true; pintar(); return el;
  };
  // 1) fotos dos compradores
  const marca = h('input', { type: 'text', maxlength: '80', placeholder: 'Marca' }), cod = h('input', { type: 'text', maxlength: '60', placeholder: 'Código / modelo' });
  const foto = campoComprovante(false, false, false, 'Foto (opcional)');
  const p1 = passo(1, 'Abra as fotos dos compradores (opiniões do anúncio). Dá para ver a marca ou o código do produto?', 'Sim', 'Não dá para ver',
    h('div', {}, h('div', { class: 'pesq-forn' }, marca, cod), foto.el));
  // 2) catálogo dos nossos fornecedores
  const cat = campoCatalogo({ fornecedor: '' });
  const p2 = passo(2, 'Esse produto está em algum catálogo dos nossos fornecedores?', 'Sim', 'Não está / não achei', h('div', {}, cat.el));
  // 3) outro anúncio do ML mais parecido com o produto do card
  const link = h('input', { type: 'url', maxlength: '2000', placeholder: 'Link do anúncio no Mercado Livre' });
  const preco = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Preço de venda (R$)' });
  const p3 = passo(3, 'O produto do nosso catálogo (o do card) tem outro anúncio no ML mais parecido?', 'Sim', 'Não achei', h('div', { class: 'pesq-forn' }, link, preco));
  const obs = h('textarea', { maxlength: '1000', rows: '2', placeholder: 'O que não bate? (opcional)' });
  const fimEl = h('div', { hidden: true });
  const seguir = () => { p2.hidden = !resp[1]; p3.hidden = !(resp[1] && resp[2]); fimEl.hidden = !(resp[1] && resp[2] && resp[3]); };
  const [bt, msg] = botaoSalvar('Salvar', async () => {
    if (!resp[1] || !resp[2] || !resp[3]) throw new Error('responda as 3 perguntas');
    let marca_vista = null, catalogo = null, similares = [];
    if (resp[1] === 'sim') {
      if (!marca.value.trim() && !cod.value.trim()) throw new Error('escreva a marca ou o código que viu nas fotos');
      marca_vista = { marca: marca.value.trim(), codigo: cod.value.trim() };
    }
    if (resp[2] === 'sim') catalogo = cat.ler();
    if (resp[3] === 'sim') {
      const l = link.value.trim().split('#')[0];
      if (!/^https?:\/\/\S+$/.test(l)) throw new Error('cole o link completo do anúncio (começa com http)');
      if (!numero(preco.value)) throw new Error('preço de venda do anúncio');
      similares = [{ link: l, preco: numero(preco.value) }];
    }
    const destino = destinoNaoMesmo({ marca_vista, catalogo, similares }), aba = ABA_DO_STATUS[destino];
    if (!(await confirmar('❌ Não é o mesmo produto', [['Produto', c.titulo],
      ['Fotos dos compradores', marca_vista ? [marca_vista.marca, marca_vista.codigo].filter(Boolean).join(' · ') : 'não deu para ver'],
      ['Catálogo', catalogo ? `${catalogo.fornecedor} ${catalogo.codigo} · ${catalogo.esgotado ? 'esgotado' : reais(catalogo.preco)}` : 'não achei'],
      ['Outro anúncio', similares.length ? reais(similares[0].preco) : 'não achei'], ...(obs.value.trim() ? [['O que não bate', obs.value.trim().slice(0, 80)]] : [])],
      true, `Confirma? O card vai para a aba ${{ fornbuscar: 'Fornecedor a buscar', semcorr: 'Sem correspondência' }[aba]}${destino === 'indireta' ? ' (com a tag 🔀 Correspondência indireta)' : ''} (dá para voltar depois).`))) throw NAO;
    if (marca_vista && foto.arquivo()) marca_vista.file_id = (await post('arquivo', await lerComprovante(foto.arquivo()))).file_id;
    const r = await post('pesquisa_responder', { card_id: c.id, status: 'nao_mesmo', obs: obs.value.trim(), marca_vista, catalogo, similares });
    await carregar(); telaPesquisa(ABA_DO_STATUS[r.status] || aba);
  });
  bt.classList.remove('enviar');
  fimEl.append(h('label', {}, 'O que não bate? (opcional)'), obs, bt, msg);
  caixa.append(p1, p2, p3, fimEl);
  const abrir = h('button', { class: 'sec', onclick: () => { caixa.hidden = !caixa.hidden; } }, '❌ Não é o mesmo produto');
  return h('div', { class: 'pesq-semcorr' }, abrir, caixa);
}

// 📷 Fotos dos compradores (13/12): a folha com as fotos das opiniões do anúncio (img_compradores), para os dois perfis.
function fotosCompradores(c) {
  if (!c.img_compradores) return null;
  return h('button', { class: 'sec pesq-comp', onclick: () => abrirModal(h('b', {}, '📷 Fotos dos compradores'),
    h('img', { src: c.img_compradores, alt: 'Fotos dos compradores', style: 'width:100%;height:auto' }),
    h('a', { href: c.img_compradores, target: '_blank', rel: 'noopener' }, 'abrir em outra aba')) },
    h('img', { src: c.img_compradores, alt: '', class: 'pesq-foto-ml', loading: 'lazy' }), ' 📷 Fotos dos compradores');
}

// Card com vários anúncios (13/12, ticket unificado): o Victor vê título e link; o admin, a conta de cada anúncio com o
// custo do card e, se houver, com o preço do Victor (o servidor faz a conta e só manda ao admin). ⭐ = anúncio principal.
function anunciosPesq(c) {
  // 14/12: aberto fica maior; cada anúncio com o preço de venda mapeado e a margem (hoje com o custo do card e com o preço do
  // Victor; "antes" quando o anúncio tem preco_anterior). Os indiretos (parecidos) ficam recolhidos, para depois.
  const as = c.anuncios || [];
  if (!as.length) return null;
  const m = k => k ? pct(k.margem_pct) : '—';
  const um = a => h('div', { class: 'pesq-anuncio', style: 'font-size:15px;padding:8px 0;border-top:1px solid var(--linha)' },
    h('div', {}, a.referencia ? '⭐ ' : '• ', a.link_ml ? h('a', { href: a.link_ml, target: '_blank', rel: 'noopener' }, h('b', {}, a.titulo || 'anúncio')) : h('b', {}, a.titulo || 'anúncio'),
      a.indireta === true && [' ', tagIndireta()]),
    admin() && [
      h('div', {}, a.preco_venda != null ? ['Vende por ', h('b', {}, reais(a.preco_venda))] : 'sem preço', a.un_mes != null ? ` · ${Math.round(Number(a.un_mes))} un/mês` : '', a.periodo ? ` (${a.periodo})` : ''),
      h('div', {}, 'Margem: ', h('b', {}, m(a.conta)), ' com o custo do card', a.conta_victor ? [' · ', h('b', {}, m(a.conta_victor)), ' com o preço do Victor'] : '',
        a.conta ? h('span', { class: 'sub' }, ` (lucro ${reais(a.conta.lucro_rs)})`) : ''),
      a.preco_anterior && h('div', { class: 'sub' }, `Antes: ${reais(a.preco_anterior.preco)} em ${dataBr(a.preco_anterior.em)}${a.preco_anterior.margem_pct != null ? ` → ${String(a.preco_anterior.margem_pct).replace('.', ',')}%` : ''}`),
      a.obs && h('div', { class: 'sub pesq-obs' }, a.obs)]);
  const diretos = as.filter(a => a.indireta !== true), ind = as.filter(a => a.indireta === true);
  return h('details', { class: 'card pesq-anuncios' }, h('summary', {}, `📢 Anúncios deste produto (${as.length})`),
    diretos.map(um),
    ind.length > 0 && h('details', {}, h('summary', { class: 'sub' }, `🔀 Indiretos, parecidos (${ind.length}) — para depois`), ind.map(um)));
}

// ---------- Compras lançadas (admin): a marca do preço alterado fica na própria compra ----------
// Anexar comprovante numa compra já lançada (operador 22/12): a compra lançada pelo Mac (compra_mac) nunca passa pela
// tela "Compra salva"; paga à vista, o comprovante entra aqui. A prazo continua em Pendências.
function botaoAnexarCompra(c, depois) {
  if (c.prazo === 'sim' || !admin()) return null;  // só admin (operador 22/12)
  const grupo = c.grupo || c.id;
  return h('button', { class: 'sec', onclick: () => {
    const comp = campoComprovante();
    const [bt, msg] = botaoSalvar('Anexar este comprovante', async () => {
      if (!comp.arquivo()) throw new Error('cole ou escolha o comprovante');
      const f = (await post('arquivo', await lerComprovante(comp.arquivo()))).file_id;
      await post('compra_comprovante', { grupo, file_id: f }); fechar(); await carregar(); depois();
    });
    const fechar = abrirModal(h('b', {}, `Anexar comprovante · Pedido #${String(grupo).slice(-6).toUpperCase()}`), comp.el, bt, msg);
  } }, '📎 Anexar comprovante');
}
function telaCompras(mes = mesAgora()) {
  const its = porId();
  const meses = [...new Set([mesAgora(), ...dados.compras.map(c => c.em.slice(0, 7))])].sort().reverse();
  const ls = dados.compras.filter(c => c.em.slice(0, 7) === mes).sort((a, b) => (a.em < b.em ? 1 : -1));
  // Victor vê o histórico só para leitura (excluir é só do admin).
  montar(h('h2', {}, admin() ? '🧾 Compras lançadas' : '🧾 Histórico de compras'),
    h('select', { onchange: e => telaCompras(e.target.value) }, meses.map(m => { const o = h('option', { value: m }, nomeMes(m)); if (m === mes) o.selected = true; return o; })),
    // Uma compra = um bloco (operador 07/12): os produtos lançados juntos (mesmo grupo) aparecem juntos, com um
    // código de pedido e os comprovantes uma vez só.
    ls.length ? blocosDeCompra(ls).map(g => { const c = g[0]; const total = g.reduce((a, x) => a + x.qtd * x.preco, 0);
      return h('div', { class: 'card' },
      h('div', {}, h('b', {}, `Pedido #${String(c.grupo || c.id).slice(-6).toUpperCase()}`), ` · ${quando(c.em)} · ${c.quem}`),
      Number(c.parcelas) > 1 && h('span', { class: 'tag' }, `${c.parcelas}x no cartão`),
      g.some(x => x.preco_alterado === 'sim') && h('span', { class: 'tag' }, 'Victor alterou o preço de compra'),
      Number(c.pago_parcial) > 0 ? h('span', { class: 'tag' }, `Parcial · ${reais(c.pago_parcial)} pago na compra · ` +
          (c.pago_em ? `resto pago em ${quando(c.pago_em)}` : `falta ${reais(total - Number(c.pago_parcial))}`))
        : c.prazo && h('span', { class: 'tag' }, c.pago_em ? `A prazo · pago em ${quando(c.pago_em)}` : 'A PRAZO · a pagar'),
      tagJunto(c, c.grupo || c.id),
      g.map(x => h('div', { class: 'linha-compra' },
        h('div', {}, h('b', {}, `${x.qtd} un · ${x.item_id ? nomeItem(its[x.item_id]) : `Outro: ${x.outro_nome}${x.equipe === 'sim' ? ` · descontar de ${x.pessoa}` : ''}`}`)),
        h('div', { class: 'sub' }, `${x.qtd} × ${reais(x.preco)} = ${reais(x.qtd * x.preco)} · bonificação ${reais(x.bonif_total)}` +
          (x.preco_alterado === 'sim' && its[x.item_id] ? ` · base atual ${reais(its[x.item_id].custo_atual)}` : '')),
        botaoExcluir('compras', x.id, () => telaCompras(mes)))),
      g.length > 1 && h('div', {}, h('b', {}, `Total do pedido: ${reais(total)}`)),
      tagsEntrada(g),
      h('div', { class: 'sub' }, `Bonificação de ${c.mes_bonif ? nomeMes(c.mes_bonif) : ''}`),
      h('div', { class: 'opcoes' }, [...new Set(g.flatMap(x => [x.file_id, ...(x.comprovantes || [])]).filter(Boolean))].map((f, i, t) =>
          h('button', { class: 'sec', onclick: () => verComprovante(f) }, t.length > 1 ? `ver comprovante ${i + 1}` : 'ver comprovante')),
        botaoAnexarCompra(c, () => telaCompras(mes)),
        botaoReceberDepois(g, () => telaCompras(mes))));
    })
      : h('p', { class: 'sub' }, 'Nenhuma compra no mês.'),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Ajuste de estoque (só admin) ----------
function telaAjuste() {
  const id = novoId('a');
  let sinal = 1;
  const sel = h('select', {}, h('option', { value: '' }, 'Escolha o item…'), fisicos().map(i => h('option', { value: i.id }, nomeItem(i))));
  const qtd = h('input', { type: 'tel', inputmode: 'numeric' });
  const motivo = h('input', { type: 'text', maxlength: '200', placeholder: 'Ex.: 2 com defeito voltaram ao fornecedor' });
  const tipo = h('div', { class: 'opcoes' });
  const pintar = () => tipo.replaceChildren(
    h('button', { class: sinal > 0 ? 'on' : 'sec', onclick: () => { sinal = 1; pintar(); } }, '➕ Entrou'),
    h('button', { class: sinal < 0 ? 'on' : 'sec', onclick: () => { sinal = -1; pintar(); } }, '➖ Saiu'));
  pintar();
  // Retorno do Full (operador 11/12): produto nosso que volta do Mercado Livre Full entra como ajuste, não como compra.
  const full = h('button', { class: 'sec', onclick: () => { sinal = 1; pintar(); motivo.value = 'Retorno do Full (Mercado Livre) · ref '; motivo.focus(); } }, '🚚 Retorno do Full');
  const its = porId();
  const ultimos = [...dados.ajustes].sort((a, b) => (a.em < b.em ? 1 : -1)).slice(0, 15);
  const [bt, msg] = botaoSalvar('Salvar ajuste', async () => {
    if (!sel.value) throw new Error('escolha o item');
    const q = inteiro(qtd.value); if (!q) throw new Error('quantidade');
    if (!motivo.value.trim()) throw new Error('escreva o motivo');
    if (!(await confirmar('Lançar ajuste', [['Item', nomeItem(its[sel.value])], ['Ajuste', `${sinal > 0 ? '+' : '−'}${q} un`], ['Motivo', motivo.value.trim()]]))) throw NAO;
    await post('ajuste', { id, item_id: sel.value, qtd: sinal * q, motivo: motivo.value.trim() });
    await carregar(); voltarInicio(); plim();
  });
  montar(h('h2', {}, '➕➖ Ajuste de estoque'), h('p', { class: 'sub' }, 'Entrada ou saída fora de compra e de pedido (defeito, troca, brinde, perda).'),
    h('label', {}, 'Atalho'), h('div', { class: 'opcoes' }, full),
    h('label', {}, 'Item'), sel, h('label', {}, 'Entrou ou saiu'), tipo, h('label', {}, 'Quantidade'), qtd, h('label', {}, 'Motivo'), motivo, bt, msg,
    ultimos.length && h('h2', {}, 'Últimos ajustes'),
    ultimos.map(a => h('div', { class: 'linha' }, h('span', {}, /^Retorno do Full/.test(a.motivo) ? h('span', { class: 'tag' }, '🚚 Full') : null, ` ${quando(a.em)} · ${nomeItem(its[a.item_id])} · ${a.motivo}`),
      h('span', {}, h('b', {}, `${Number(a.qtd) > 0 ? '+' : ''}${a.qtd} `), !/^(tc|pe)-/.test(a.id) && botaoExcluir('ajustes', a.id, telaAjuste)))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Base (admin) ----------
function editarItem(it) {
  const novo = !it; it = it || { id: '', produto: '', variante: '', codigo: '', embalagens: [], padrao_caixa: '', sugerido: '', custo_base: '', custo_atual: '', kit: [], ativo: true };
  const f = {};
  const campo = (k, rot, attrs = {}) => { f[k] = h('input', { type: 'text', value: String(it[k] ?? '').replace(/^(\d+)\.(\d+)$/, '$1,$2'), ...attrs }); return [h('label', {}, rot), f[k]]; };
  const ativo = h('input', { type: 'checkbox' }); ativo.checked = it.ativo !== false;
  const kit = h('input', { type: 'text', value: (it.kit || []).map(k => `${k.qtd}x${k.item_id}`).join('+'), placeholder: 'ex.: 2xp4' });
  const embs = h('input', { type: 'text', value: (it.embalagens || []).map(e => `${e.nome}:${e.un}`).join('|'), placeholder: 'Caixa:100' });
  const [bt, msg] = botaoSalvar('Salvar item', async () => {
    const id = (f.id.value || '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{1,40}$/.test(id)) throw new Error('id: só letras minúsculas, números, _ e -');
    const k = kit.value.replace(/\s/g, '') ? kit.value.replace(/\s/g, '').split('+').map(p => { const m = p.match(/^(\d+)x([a-z0-9_-]+)$/);
      if (!m) throw new Error('kit no formato 2xp4'); return { item_id: m[2], qtd: Number(m[1]) }; }) : [];
    const n = x => x.trim() === '' ? null : numero(x);
    const e = embs.value.trim() ? embs.value.split('|').map(p => { const m = p.trim().match(/^(.+):(\d+)$/);
      if (!m) throw new Error('como vem: Nome:quantidade, separados por |'); return { nome: m[1].trim(), un: Number(m[2]) }; }) : [];
    await post('item', { item: { id, produto: f.produto.value.trim(), variante: f.variante.value.trim(), codigo: f.codigo.value.trim(),
      embalagens: e, padrao_caixa: f.padrao_caixa.value.trim() === '' ? null : inteiro(f.padrao_caixa.value), sugerido: n(f.sugerido.value),
      custo_base: n(f.custo_base.value), custo_atual: n(f.custo_atual.value), kit: k, ativo: ativo.checked } });
    fechar(); await carregar(); telaBase();
  });
  const fechar = abrirModal(h('b', {}, novo ? 'Novo item' : nomeItem(it)),
    campo('id', 'Id (não muda depois)', novo ? {} : { readonly: true }), campo('produto', 'Produto'), campo('variante', 'Variante'),
    campo('codigo', 'Código da etiqueta (ex.: TY_ALX_P)'), h('label', {}, 'Como vem (ex.: Meia caixa:50|Caixa:100; avulso sempre existe)'), embs,
    campo('padrao_caixa', 'Quantas desta cor vêm na caixa mista (Alaxe)', { inputmode: 'numeric' }), campo('sugerido', 'Quantidade sugerida no avulso', { inputmode: 'numeric' }),
    campo('custo_base', 'Custo base (R$, trava da bonificação)', { inputmode: 'decimal' }), campo('custo_atual', 'Custo atual (R$, vem preenchido na compra)', { inputmode: 'decimal' }),
    h('label', {}, 'Kit (montado por nós)'), kit, h('label', {}, ativo, ' Ativo'), bt, msg);
}

function editarCfg() {
  const c = dados.cfg;
  const pb = h('input', { type: 'text', value: String(c.pct_base * 100).replace('.', ',') });
  const pe = h('input', { type: 'text', value: String(c.pct_extra * 100).replace('.', ',') });
  const cats = h('textarea', { rows: '6' }); cats.value = c.categorias.join('\n');
  const p1 = h('input', { type: 'text', value: (c.pessoas || [])[0] || '' }), p2 = h('input', { type: 'text', value: (c.pessoas || [])[1] || '' });
  const [bt, msg] = botaoSalvar('Salvar', async () => {
    const a = pb.value.trim() === '0' ? 0 : numero(pb.value), b = pe.value.trim() === '0' ? 0 : numero(pe.value);
    if (a === null || b === null) throw new Error('percentual');
    await post('cfg', { cfg: { pct_base: a / 100, pct_extra: b / 100, categorias: cats.value.split('\n').map(x => x.trim()).filter(Boolean), pessoas: [p1.value.trim(), p2.value.trim()] } });
    fechar(); await carregar(); telaBase();
  });
  const fechar = abrirModal(h('b', {}, 'Bonificação e categorias'),
    h('label', {}, '% do custo base (por unidade)'), pb, h('label', {}, '% da redução de custo'), pe,
    h('label', {}, 'Pessoas que dividem a bonificação'), p1, p2, h('label', {}, 'Categorias de custo (uma por linha)'), cats, bt, msg);
}

function mesAnterior(m) { let a = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)) - 1; if (!n) { n = 12; a--; } return `${a}-${String(n).padStart(2, '0')}`; }

function fecharMes() {
  const meses = [...new Set(dados.compras.map(c => c.mes_bonif))].filter(m => m && !dados.fechamentos.some(f => f.mes === m)).sort();
  if (!meses.length) { abrirModal(h('p', {}, 'Nenhum mês aberto com compras.')); return; }
  let mes = meses.includes(mesAnterior(mesAgora())) ? mesAnterior(mesAgora()) : meses[0];
  const caixa = h('div');
  const desenhar = () => {
    const s = saldos(fisicos(), dados.contagens, dados.compras, dados.ajustes, todasSaidas(), dados.movimentos || []);
    const f = fechamento(dados.compras, mes, s), its = porId(), comp = Object.fromEntries(dados.compras.map(c => [c.id, c]));
    const [bt, msg] = botaoSalvar(`Fechar ${nomeMes(mes)}`, async () => {
      await post('fechar_mes', { mes, passa: f.passa }); fechar(); await carregar(); telaBase(); });
    caixa.replaceChildren(h('select', { onchange: e => { mes = e.target.value; desenhar(); } }, meses.map(m => { const o = h('option', { value: m }, nomeMes(m)); if (m === mes) o.selected = true; return o; })),
      h('div', { class: 'prev' }, `A pagar: ${reais(f.pagar)} (${reais(f.pagar / 2)} para cada)`),
      h('p', { class: 'sub' }, 'Estoque usado: o saldo de agora. Feche logo depois do balanço do fim do mês.'),
      f.passa.length ? h('div', {}, h('b', {}, 'Passa para o mês seguinte (sobra no estoque):'),
        f.passa.map(p => h('div', { class: 'linha' }, h('span', {}, `${nomeItem(its[comp[p.id].item_id])} · compra de ${quando(comp[p.id].em)}`), h('b', {}, `${p.qtd} un`))))
        : h('p', { class: 'sub' }, 'Nada passa: o estoque não tem sobra das compras do mês.'), bt, msg);
  };
  const fechar = abrirModal(h('b', {}, 'Fechar mês da bonificação'), caixa);
  desenhar();
}

function telaBase() {
  const grupos = {};
  for (const i of dados.itens) (grupos[i.produto] ||= []).push(i);
  montar(h('h2', {}, '⚙️ Base'),
    h('div', { class: 'opcoes' }, h('button', { onclick: () => editarItem(null) }, '+ Item'), h('button', { class: 'sec', onclick: editarCfg }, 'Bonificação e categorias'),
      h('button', { class: 'sec', onclick: fecharMes }, 'Fechar mês')),
    h('p', { class: 'sub' }, `Bonificação: ${String(dados.cfg.pct_base * 100).replace('.', ',')}% do custo base + ${String(dados.cfg.pct_extra * 100).replace('.', ',')}% da redução. Acima do custo base cai na proporção do que subiu (10%, também em 2027), sem ficar negativa.`),
    Object.entries(grupos).map(([p, its]) => h('div', { class: 'card' }, h('b', {}, p),
      its.map(i => h('div', { class: 'linha', onclick: () => editarItem(i) },
        h('span', {}, `${i.variante || '—'} `, h('span', { class: 'sub' }, i.codigo || 'sem código'), !i.ativo && h('span', { class: 'sub' }, ' (inativo)')),
        h('span', { class: 'sub' }, i.kit && i.kit.length ? 'kit' : `${i.custo_base ? reais(i.custo_base) : 'sem custo'} / ${i.custo_atual ? reais(i.custo_atual) : '—'}`))))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Financeiro (admin) ----------
// 15/12: imagem privada do Drive (página do catálogo) dentro do app: carrega pelo `baixar` (admin); toque amplia num quadro.
const imgPrivadas = {};
function imagemPrivada(fileId, estilo, ampliar) {
  const img = h('img', { alt: 'Página do catálogo', style: estilo + ';cursor:zoom-in;background:#fff', title: 'Toque para ampliar' });
  const msg = h('span', { class: 'sub' }, 'carregando a página do catálogo…');
  (imgPrivadas[fileId] ||= post('baixar', { file_id: fileId }).then(r => URL.createObjectURL(new Blob([Uint8Array.from(atob(r.base64), c => c.charCodeAt(0))], { type: r.tipo }))))
    .then(url => { img.src = url; msg.remove(); }, e => { delete imgPrivadas[fileId]; msg.textContent = 'não abriu a página: ' + (e.message || e); img.remove(); });
  img.onclick = () => { const alvo = ampliar || fileId; abrirModal(imagemPrivada(alvo, 'width:100%;height:auto', alvo)); };
  return h('div', {}, img, msg);
}
async function verComprovante(fileId) {
  const janela = window.open('', '_blank');
  try {
    const r = await post('baixar', { file_id: fileId });
    const bytes = Uint8Array.from(atob(r.base64), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: r.tipo }));
    if (janela) janela.location = url; else location.href = url;
  } catch (e) { if (janela) janela.close(); abrirModal(h('p', { class: 'erro' }, String(e.message || e))); }
}

function telaFinanceiro(mes = mesAgora()) {
  const meses = [...new Set([mesAgora(), ...dados.compras.map(c => c.em.slice(0, 7)), ...(dados.custos || []).map(c => c.em.slice(0, 7))])].sort().reverse();
  const its = porId();
  const custos = (dados.custos || []).filter(c => c.em.slice(0, 7) === mes);
  const compras = dados.compras.filter(c => c.em.slice(0, 7) === mes);
  const porCat = {}; for (const c of custos) (porCat[c.categoria] ||= []).push(c);
  const porProd = {}; for (const c of compras) { const k = c.item_id ? its[c.item_id]?.produto || c.item_id : `Outro: ${c.outro_nome}`;
    const p = (porProd[k] ||= { qtd: 0, valor: 0 }); p.qtd += Number(c.qtd); p.valor += Number(c.qtd) * Number(c.preco); }
  // Parcelado no cartão: 1/n por mês (spec 04/12 19h); "lançado no mês" fica nos detalhes abaixo.
  const sai = valorNoMes(dados.compras, dados.custos || [], mes);
  const totCustos = sai.custos, totCompras = sai.compras;
  const b = bonifMes(dados.compras, mes);
  const link = c => c.file_id ? h('button', { class: 'sec', onclick: () => verComprovante(c.file_id) }, 'ver') : null;
  montar(h('h2', {}, '📊 Financeiro'),
    h('select', { onchange: e => telaFinanceiro(e.target.value) }, meses.map(m => { const o = h('option', { value: m }, nomeMes(m)); if (m === mes) o.selected = true; return o; })),
    h('div', { class: 'card' }, h('div', { class: 'linha' }, h('b', {}, 'Compras de mercadoria'), h('b', {}, reais(totCompras))),
      h('div', { class: 'linha' }, h('b', {}, 'Custos da operação'), h('b', { class: 'v-custo' }, reais(totCustos))),
      h('div', { class: 'linha' }, h('b', {}, 'Bonificação do mês'), h('b', { class: 'v-bonif' }, reais(b.total))),
      h('p', { class: 'sub' }, 'Compras e custos parcelados entram 1/n em cada mês.')),
    h('h2', {}, 'Custos por categoria'),
    Object.keys(porCat).length ? Object.entries(porCat).map(([cat, ls]) => h('div', { class: 'card' },
      h('div', { class: 'linha' }, h('b', {}, cat), h('b', { class: 'v-custo' }, reais(ls.reduce((a, c) => a + Number(c.valor), 0)))),
      ls.map(c => h('div', { class: 'linha' }, h('span', {}, `${quando(c.em)} · ${c.motivo || ''} `, h('span', { class: 'sub' }, c.quem),
          Number(c.parcelas) > 1 ? h('span', { class: 'tag' }, `${c.parcelas}x`) : null, c.prazo === 'sim' ? h('span', { class: 'tag' }, c.pago_em ? 'a prazo · pago' : 'a prazo') : null),
        h('span', { class: 'acoes-l' }, h('b', { class: 'v-custo' }, reais(c.valor)), link(c), botaoExcluir('custos', c.id, () => telaFinanceiro(mes)))))))
      : h('p', { class: 'sub' }, 'Nenhum custo no mês.'),
    h('h2', {}, 'Compras por produto'),
    Object.keys(porProd).length ? h('div', { class: 'card' }, Object.entries(porProd).map(([p, v]) => h('div', { class: 'linha' }, h('span', {}, `${p} · ${v.qtd} un`), h('b', {}, reais(v.valor)))))
      : h('p', { class: 'sub' }, 'Nenhuma compra no mês.'),
    compras.some(c => c.file_id) && h('h2', {}, 'Comprovantes das compras'),
    compras.filter(c => c.file_id).map(c => h('div', { class: 'linha' }, h('span', {}, `${quando(c.em)} · ${nomeItem(its[c.item_id]) || c.outro_nome} · ${c.qtd} un`), link(c))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- início ----------
// Falha de rede ao abrir não tira a pessoa da sessão (operador 04/12: "saiu a senha" durante a publicação).
async function abrir() {
  if (!senha) return telaEntrar();
  try { await carregar(); telaInicio(); }
  catch (e) {
    if (MSG[e.message]) return telaEntrar(MSG[e.message]);
    status.textContent = '';
    montar(h('img', { src: 'logo.png?v=202612041400', alt: 'Logo', class: 'logo' }),
      h('div', { class: 'card' }, h('p', { class: 'erro' }, 'Sem conexão com o servidor.'), h('button', { class: 'enviar', onclick: abrir }, 'Tentar de novo')));
  }
}
abrir();
