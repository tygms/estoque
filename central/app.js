// Central de Pendências no app — fase 1a (espelho, 08/12): só mostra; decisões ainda na Central antiga.
// Dados: backend do estoque, ações pv_* (backend/CONTRATO.md). Lógica de abas: logica.js (a mesma da Central antiga).
import { resolverAgora, acompanhar, contadores, filtrar, cartao3, quando } from './regras.js?v=202612080414';

const API_REAL = 'https://script.google.com/macros/s/AKfycbx7lL3V6Q-HZq0x0SKEjXfhGTDTtnn78f8CTotzV72eD95AcAV9WBo2lKE6rrjoS-PbUw/exec';
const API = location.hostname === 'localhost' ? '/api-teste' : API_REAL;
const CENTRAL_ANTIGA = 'https://claude.ai/artifact/XFjZPE5am4Fr2PssAtzXYV';
const L = globalThis.Logica, P = globalThis.PERFIS;
const LOJAS = [['todas', 'Todas'], ['shopee', 'Shopee'], ['tiktok', 'TikTok'], ['mercadolivre', 'Mercado Livre']];
const NOME_LOJA = { shopee: 'Shopee', tiktok: 'TikTok', mercadolivre: 'ML' };
const app = document.getElementById('app');
const h = (tag, attrs = {}, ...filhos) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; k.startsWith('on') ? e[k] = v : e.setAttribute(k, v === true ? '' : v); }
  for (const f of filhos.flat(Infinity)) if (f != null && f !== false) e.append(f.nodeType ? f : String(f)); return e; };
const guardado = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const senha = guardado('senha') || '', perfil = guardado('perfil') || '', DISP = guardado('disp') || '';
const agoraLocal = () => { const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };

let casos = new Map(), extras = {}, desde = null, loja = guardado('cp-loja') || 'todas', aberto = false, erro = '';

async function post(acao, corpo = {}) {
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ acao, senha, dispositivo: DISP, ...corpo }) });
  const j = await r.json();
  if (j.erro) throw new Error(j.erro);
  return j;
}

async function carregar() {
  try {
    if (desde && document.hidden) return;  // aba escondida não consulta (revisão 1a)
    const r = await post('pv_listar', desde ? { desde } : {});
    for (const c of r.casos) casos.set(c.id, { ...c.resumo, _etapa: c.etapa, _em: c.atualizado_em });
    if (r.ids) { const vivos = new Set(r.ids); for (const id of [...casos.keys()]) if (!vivos.has(id)) casos.delete(id); }
    extras = r.extras || extras; desde = r.agora; erro = '';
  } catch (e) { erro = 'Não consegui atualizar: ' + e.message; }
  if (!aberto) tela();
}

function abrirDetalhe(id) {
  aberto = true;
  const fechar = () => { m.remove(); aberto = false; tela(); };
  const corpo = h('div', {}, h('p', { class: 'sub' }, 'Carregando o caso…'));
  const m = h('div', { class: 'modal', onclick: e => { if (e.target === m) fechar(); } },
    h('div', { class: 'caixa' }, h('div', { class: 'topo' }, h('b', {}, id), h('button', { onclick: fechar }, 'Fechar')), corpo));
  document.body.append(m);
  post('pv_detalhe', { id }).then(({ doc }) => {
    const linha = (k, v) => v ? h('div', { class: 'l' }, h('b', {}, k + ': '), String(v)) : null;
    corpo.replaceChildren(...[
      linha('Produto', [doc.produto, doc.variante].filter(Boolean).join(' · ')), linha('Etapa', doc.etapa),
      linha('Problema', doc.problema), linha('Nossa leitura', doc.leitura), linha('Resumo do Renato', doc.resumo_renato),
      linha('Entrega Direta', doc.registro_entrega && doc.registro_entrega.status), linha('Desfecho', doc.desfecho),
      h('h2', {}, 'Partes'), ...(doc.partes || []).map(p => h('div', { class: 'ticket' },
        h('div', { class: 'topo' }, h('b', {}, p.id), h('span', { class: 'chip' }, p.estado), p.prazo ? h('span', { class: 'chip' }, 'vence ' + quando(p.prazo, agoraLocal())) : null),
        p.analise ? h('div', { class: 'sub' }, p.analise) : null, p.mensagem ? h('div', { class: 'prop' }, p.mensagem) : null)),
      h('h2', {}, 'Histórico'), ...(doc.historico || []).slice().reverse().map(f => h('div', { class: 'fala' },
        h('div', { class: 'q' }, `${f.quem} · ${quando(f.em, agoraLocal()) || ''}`), f.texto))].filter(Boolean));
  }).catch(e => corpo.replaceChildren(h('p', { class: 'sub' }, 'Erro: ' + e.message)));
}

function cartao(item, agora) {
  const d = item.doc, c = cartao3(d), urg = item.prazo && contadores([item], agora).urgentes;
  return h('div', { class: 'ticket' + (urg ? ' urgent' : '') },
    h('div', { class: 'topo' }, h('span', { class: 'chip info' }, NOME_LOJA[d.plataforma] || d.plataforma), h('span', { class: 'chip' }, c.tipo),
      h('span', { class: 'pedido' }, d.pedido), item.motivo !== 'Decidir' ? h('span', { class: 'chip warn' }, item.motivo) : null,
      item.prazo ? h('span', { class: 'chip' + (urg ? ' crit' : '') }, (urg ? 'URGENTE · ' : '') + 'vence ' + quando(item.prazo, agora)) : null),
    c.cliente ? h('div', { class: 'l' }, h('b', {}, 'Cliente: '), c.cliente) : null,
    c.proposta ? h('div', { class: 'prop' }, c.proposta) : null,
    h('div', { class: 'topo' }, h('button', { onclick: () => abrirDetalhe(d.id) }, 'Ver detalhes'),
      h('span', { class: 'sub' }, 'Decidir na Central antiga (espelho)')));
}

function mini(d, agora) {
  const u = (d.ultimas || []).slice(-1)[0];
  return h('div', { class: 'mini', onclick: () => abrirDetalhe(d.id) },
    h('span', {}, h('b', {}, `${NOME_LOJA[d.plataforma] || ''} ${d.pedido}`), ' ', h('span', { class: 'sub' }, [d.produto, d.etapa].filter(Boolean).join(' · '))),
    h('span', { class: 'sub' }, u ? quando(u.em, agora) || '' : ''));
}

function tabela(linhas) {
  if (!linhas || !linhas.length) return h('p', { class: 'sub' }, 'Vazia.');
  const cols = Object.keys(linhas[0]);
  return h('div', { class: 'rolagem' }, h('table', {}, h('tr', {}, cols.map(c => h('th', {}, c))),
    linhas.slice().reverse().map(l => h('tr', {}, cols.map(c => h('td', {}, l[c] == null ? '' : String(l[c])))))));
}

function tela() {
  const agora = agoraLocal(), docs = [...casos.values()];
  const todos = resolverAgora(docs, L, P, agora), lista = filtrar(todos, loja), cnt = contadores(lista, agora);
  const g = acompanhar(filtrar(docs, loja), L, P, agora);
  const alertas = (extras.alertas || []).slice(0, 12), ch = extras.chaves || {};
  const busca = h('input', { type: 'search', placeholder: 'Buscar pelo nº do pedido (inclusive encerrados)' });
  const achados = h('div', {});
  busca.onkeydown = e => { if (e.key !== 'Enter' || busca.value.trim().length < 3) return;
    post('pv_buscar', { termo: busca.value.trim() }).then(r => achados.replaceChildren(...(r.casos.length ? r.casos.map(c => mini({ ...c.resumo, pedido: c.pedido, plataforma: c.plataforma }, agora)) : [h('p', { class: 'sub' }, 'Nada encontrado.')])))
      .catch(x => achados.replaceChildren(h('p', { class: 'sub' }, 'Erro: ' + x.message))); };
  const grupo = (titulo, arr, ajuda) => h('details', {}, h('summary', {}, `${titulo} (${arr.length})`), ajuda ? h('p', { class: 'sub' }, ajuda) : null,
    arr.length ? arr.map(d => mini(d, agora)) : h('p', { class: 'sub' }, 'Nada aqui.'));
  const montar = (...xs) => app.replaceChildren(...xs.flat(Infinity).filter(x => x != null && x !== false));
  montar(
    h('header', {}, h('h1', {}, 'Central de Pendências'), h('span', {}, h('a', { href: '../' }, '← Estoque'))),
    h('div', { class: 'espelho' }, 'Espelho da Central atual (fase de teste): aqui você vê tudo; as decisões continuam na ',
      h('a', { href: CENTRAL_ANTIGA, target: '_blank', rel: 'noopener' }, 'Central antiga'), ' até a troca.',
      ch.pausa_ate ? ` Rodadas automáticas pausadas até ${ch.pausa_ate}.` : '', ch.modo ? ` Modo: ${ch.modo}.` : ''),
    erro ? h('div', { class: 'alertas' }, erro) : null,
    h('div', { class: 'counters' }, h('span', { class: 'counter' + (cnt.urgentes ? ' crit' : '') }, h('b', {}, cnt.urgentes), 'vencem em < 6 h'),
      h('span', { class: 'counter' }, h('b', {}, cnt.para_resolver), 'para resolver'),
      cnt.proximo ? h('span', { class: 'counter' }, 'próximo vence ', h('b', {}, cnt.proximo)) : null),
    alertas.length ? h('div', { class: 'alertas' }, h('b', {}, `Avisos (${(extras.alertas || []).length})`), h('ul', {}, alertas.map(a => h('li', {}, a.texto)))) : null,
    h('div', { class: 'plats' }, LOJAS.map(([k, n]) => h('button', { class: 'plat', 'aria-pressed': String(loja === k),
      onclick: () => { loja = k; try { localStorage.setItem('cp-loja', k); } catch (e) {} tela(); } },
      `${n} (${filtrar(todos, k).length})`))),
    h('h2', {}, 'Resolver agora'),
    lista.length ? lista.map(i => cartao(i, agora)) : h('p', { class: 'sub' }, 'Nada para resolver agora.'),
    h('h2', {}, 'Acompanhar'),
    grupo('Em andamento', g.andamento), grupo('Parados há mais de 7 dias', g.parados, 'Devolução ou solicitação sem andar há uma semana.'),
    grupo('Renato (validação e desfecho)', g.renato), grupo('Entrega Direta', g.entrega_direta, 'Planilha da Entrega Direta e chamados à assistente.'),
    grupo('Conversas sem pendência', g.conversas, 'Nada a fazer; fecham sozinhas depois de 30 dias sem conversa.'),
    h('details', {}, h('summary', {}, 'Planilhas'),
      [['planilha_pendencias', 'Pendências da Entrega Direta'], ['planilha_erros', 'Erros de expedição'], ['planilha_creditos', 'Créditos'], ['planilha_validacoes', 'Validações']]
        .map(([k, n]) => h('details', {}, h('summary', {}, `${n} (${(extras[k] || []).length})`), tabela(extras[k])))),
    h('h2', {}, 'Buscar'), busca, achados,
    h('p', { class: 'sub' }, `Atualiza sozinho a cada minuto. ${casos.size} casos carregados.`));
}

if (perfil !== 'admin' || !senha) {
  app.replaceChildren(h('p', {}, 'Entre como administrador na página do estoque.'), h('a', { href: '../' }, 'Ir para o estoque'));
} else {
  carregar();
  setInterval(carregar, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
}
