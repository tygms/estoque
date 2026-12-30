// Pesquisa aguardando, sem limite (operador 29/12): todas contadas, nos blocos da tela Pesquisa. Cada cartão começa pequeno; tocar
// abre o cartão inteiro; rolando, vêm mais. O que ele escreve num cartão fica guardado até salvar, mesmo que a tela mude.
// O resto do app entra por parâmetro (h, post, cartaoInteiro…), para o teste rodar sem navegador (pesquisa_lista.test.mjs).
// Carregado à parte pelo app.js: se este arquivo falhar, só a lista para; o resto do app abre.
// ---------- Pesquisa aguardando: a lista sem limite (operador 29/12) ----------
// O servidor manda só o índice [id, margem, un/mês, hora em que entrou]; o cartão e o detalhe vêm quando aparecem na tela.
// O que ainda não virou linha no servidor continua vindo inteiro em `pacotes` (servidor antigo ou carga pela metade): junta pelo id.
export function juntarPesquisa(pacotes, indice) {
  const no = new Set((indice || []).map(x => x[0]));
  return [...(pacotes || []).filter(p => !(p && p.tipo === 'pesquisa' && no.has(p.id))),
    ...(indice || []).map(([id, margem_pct, un_mes, entrou]) => ({ tipo: 'pesquisa', caso: `pesquisa:${id}`, id, margem_pct, un_mes, entrou, leve: true }))];
}
// A ordem é a da tela Pesquisa: do que mais vende para o que menos vende e, por cima, os blocos da margem (`gruposMargem` do regras.js).
export function blocosPesquisa(itens, gruposMargem) {
  return gruposMargem([...(itens || [])].sort((a, b) => (Number(b.un_mes) || 0) - (Number(a.un_mes) || 0)), 'margem_pct')
    .map(g => (g.chave === 'sem' ? { ...g, titulo: 'Sem conta (sem uma margem certa na pesquisa)' } : g));
}
// Visto: uma marca só, com a hora do cartão mais novo ("pq" + ms em base 36). Id por cartão, com milhares, seriam centenas de envios.
const horaDaMarca = v => (/^pq[0-9a-z]{6,12}$/.test(v) ? parseInt(v.slice(2), 36) : 0);
export function marcasPesquisa(itens, idVisto) {
  const horas = (itens || []).filter(p => p.entrou).reduce((m, p) => Math.max(m, p.entrou), 0);
  return [...(itens || []).filter(p => !p.entrou).map(p => idVisto(`pac-pesqparada|pesquisa:${p.caso}`)), ...(horas ? [`pq${horas.toString(36)}`] : [])];
}
export function jaViuPesquisa(vistos) {
  let ate = 0; for (const v of vistos) ate = Math.max(ate, horaDaMarca(v));
  return p => !!p.entrou && p.entrou <= ate;
}
// A margem é o texto do próprio cartão (diz de quem ela é: líder, par, kit); a do par exato entra quando o texto só traz a do líder.
export function linhaPesquisa(p, r = {}) {
  if (p.margem_pct == null) return ['sem conta', r.sem_conta && `: ${r.sem_conta}`, r.margem && ` · no cartão: ${r.margem}`].filter(Boolean).join('');
  return [`margem ${r.margem || `${Number(p.margem_pct).toFixed(1).replace('.', ',')}%`}`, r.par_margem, p.un_mes != null && `${p.un_mes} un/mês`].filter(Boolean).join(' · ');
}

export const POR_VEZ = 20;
const PEDIDO = 60, LIMITE = 30000, PAUSA = 2000;  // resumos por pedido (o servidor aceita 200); espera de cada pedido; entre tentativas (ms)

const semRede = e => (e && e.name === 'AbortError' ? 'internet lenta' : e instanceof TypeError ? 'sem internet' : e instanceof SyntaxError ? 'o Google não respondeu' : (e && e.message) || String(e));

export function criarListaPesquisa({ h, post, dataBr, cartaoInteiro, gruposMargem, letraOpcao, valorDecisao, idVisto, aoMudar, agora = Date.now, Observador = globalThis.IntersectionObserver }) {
  const resumos = new Map(), docs = new Map(), abertas = new Set();  // id → resumo (null = saiu) / cartão inteiro; ids abertos
  const respondidas = new Map();  // id → hora em que o item entrou: se parar de novo, entra com outra hora e aparece
  const rascunhos = new Map(), entrou = new Map();
  let mostrar = POR_VEZ, atual = null, obs = null;

  function cartao(p, novo) {
    const caixa = h('div', { class: 'card pesq-leve', 'data-pesq': p.id });
    const pintar = (erro = '') => {
      const r = p.leve ? resumos.get(p.id) : p, aberta = abertas.has(p.id), doc = p.leve ? docs.get(p.id) : p;
      if (r === null) { caixa.replaceChildren(h('div', { class: 'sub' }, `${p.id}: já saiu da lista.`)); return; }
      const rot = r && r.foto && { lider: 'foto do líder', outro: 'foto de outro anúncio' }[r.foto_de];
      const cab = h('button', { class: 'sec pesq-cab', 'aria-expanded': aberta ? 'true' : 'false', onclick: abrir },
        h('span', { class: 'pesq-lado' }, r && r.foto ? h('img', { src: r.foto, alt: rot || '', loading: 'lazy' }) : h('span', { class: 'pesq-semfoto' }, '📦'), rot && h('span', { class: 'pesq-rot' }, rot)),
        h('span', { class: 'pesq-txt' },
          (novo || (r && r.sem_par)) && h('div', {}, novo && h('span', { class: 'tag' }, '🆕 novo'), r && r.sem_par && h('span', { class: 'tag pesq-sempar' }, '⚠️ sem par exato')),
          h('b', {}, `${aberta ? '▾' : '▸'} ${r ? r.produto || p.id : p.id}`),
          h('div', { class: p.margem_pct == null ? 'sub' : 'pesq-margem' }, linhaPesquisa(p, r || {})),
          r ? h('div', { class: 'sub' }, [[r.fornecedor, r.codigo].filter(Boolean).join(' '), p.id, `parado desde ${dataBr(r.em)}`].filter(Boolean).join(' · '))
            : h('div', { class: 'sub' }, erro ? '' : 'carregando…'),
          r && r.problema && !aberta && h('div', { class: 'pesq-prob' }, r.problema)));
      caixa.replaceChildren(cab, ...(erro ? [h('p', { class: 'erro' }, erro)] : []), ...(aberta ? [doc ? cartaoInteiro(doc) : h('p', { class: 'sub' }, 'abrindo…')] : []));
    };
    const trazer = async () => {
      try {
        const { doc } = await post('pesq_detalhe', { id: p.id }, LIMITE);
        if (!doc || doc.id !== p.id) throw new Error('a lista mudou');  // a planilha andou no meio da leitura: nunca abrir o cartão de outro
        docs.set(p.id, doc); pintar();
      } catch (e) {
        abertas.delete(p.id); if (e.message === 'caso') resumos.set(p.id, null);
        pintar(`Não abriu: ${semRede(e)}. Toque de novo.`);
      }
    };
    function abrir() {
      if (abertas.has(p.id)) { abertas.delete(p.id); pintar(); return; }
      abertas.add(p.id); pintar(); if (p.leve && !docs.has(p.id)) trazer();
    }
    pintar();
    if (p.leve && abertas.has(p.id) && !docs.has(p.id)) trazer();
    return { p, el: caixa, pintar };
  }

  async function buscar(ids) {
    for (let i = 0; i < ids.length; i += PEDIDO) {
      const lote = ids.slice(i, i + PEDIDO), r = await post('pesq_cartoes', { ids: lote }, LIMITE);
      r.cartoes.forEach(c => resumos.set(c.id, c));
      lote.forEach(id => { if (!resumos.has(id)) resumos.set(id, null); });  // saiu da lista enquanto a tela estava aberta
    }
  }

  function corpo(itens, ehNovo) {
    const topo = h('p', { class: 'sub' }), lista = h('div', {}), pe = h('div', {}), feitos = [];  // feitos: cartões na tela
    const fila = [];  // o que ainda não apareceu: { bloco } (título) e { p, bloco }
    blocosPesquisa(itens, gruposMargem).forEach(g => { const b = { titulo: g.titulo, n: g.cards.length, el: h('h3', {}, `${g.titulo} (${g.cards.length})`) };
      fila.push({ bloco: b }, ...g.cards.map(p => ({ p, bloco: b }))); });
    let faltam = itens.length, buscando = false, falhouEm = 0;
    itens.forEach(p => entrou.set(p.id, p.entrou || 0));
    const contar = () => {
      const n = feitos.length + faltam;
      topo.textContent = `${n} ${n === 1 ? 'pesquisa espera' : 'pesquisas esperam'} você. Maior margem primeiro. Toque no produto para abrir.`;
      pe.replaceChildren(faltam ? h('button', { class: 'sec enviar', onclick: mais }, `Mostrar mais (faltam ${faltam})`) : h('p', { class: 'sub' }, 'Fim da lista.'));
    };
    const completar = async () => {  // resumos que faltam na tela; se falhar, tenta de novo quando a rede volta ou ele rola
      const falta = feitos.filter(c => c.p.leve && !resumos.has(c.p.id));
      if (!falta.length || buscando) return;
      buscando = true; let erro = '';
      try { await buscar(falta.map(c => c.p.id)); falhouEm = 0; } catch (e) { erro = `Não carregou: ${semRede(e)}. Tento de novo quando você rolar.`; falhouEm = agora(); }
      buscando = false;
      falta.forEach(c => c.pintar(resumos.has(c.p.id) ? '' : erro));
      if (!erro) completar();  // os que apareceram enquanto este pedido andava
    };
    const ate = n => {
      while (fila.length && feitos.length < n) {
        const x = fila.shift();
        if (!x.p) { lista.append(x.bloco.el); continue; }
        const c = cartao(x.p, ehNovo(x.p)); c.bloco = x.bloco; lista.append(c.el); feitos.push(c); faltam--;
      }
      contar(); completar();
    };
    function mais() { mostrar = feitos.length + POR_VEZ; ate(mostrar); }
    atual = {
      retomar: (rede = false) => { if (falhouEm && (rede || agora() - falhouEm >= PAUSA)) completar(); },
      // Respondida: sai só o cartão dela; os outros ficam como estão, com o que ele escreveu
      tirar: id => {
        const i = feitos.findIndex(c => c.p.id === id), j = i < 0 ? fila.findIndex(x => x.p && x.p.id === id) : -1;
        const x = i >= 0 ? feitos.splice(i, 1)[0] : j >= 0 ? fila.splice(j, 1)[0] : null;
        if (!x) return;
        if (x.el) x.el.remove(); else faltam--;
        x.bloco.n--; x.bloco.el.textContent = `${x.bloco.titulo} (${x.bloco.n})`; if (!x.bloco.n) x.bloco.el.remove();
        mostrar = Math.max(POR_VEZ, feitos.length); contar();
      },
    };
    ate(mostrar);
    if (obs) obs.disconnect();
    if (Observador) {
      obs = new Observador(es => { if (es.some(e => e.isIntersecting) && faltam) { mais(); obs.unobserve(pe); obs.observe(pe); } }, { rootMargin: '600px' });
      obs.observe(pe);
    }
    return [topo, lista, pe];
  }

  // Operador 17/12: escolher A, B, C (ou Outro, escrevendo) e salvar; sai daqui como respondida e o Claude olha depois.
  async function salvar(p, r) {
    const comprida = String(r.texto || '').trim().length > 1500;  // 29/12: antes o fim da resposta era cortado sem dizer
    if (comprida) { r.erro = `Sua resposta tem ${r.texto.trim().length} letras e cabem 1500. Encurte e salve de novo.`; r.pintar(); return; }
    const v = valorDecisao(p.id, r.outro ? '' : r.letra, r.texto);
    if (!v) { r.erro = r.outro ? 'Escreva a resposta.' : 'Escolha uma opção.'; r.pintar(); return; }
    r.salvando = true; r.erro = ''; r.pintar();
    try { await post('pv_controle', { chave: 'pesq_decisao', valor: v, parada: p.em || '' }, LIMITE); }
    catch (e) { r.salvando = false; r.erro = `Não salvou: ${semRede(e)}. Sua resposta continua aqui. Toque em Salvar de novo.`; r.pintar(); return; }
    rascunhos.delete(p.id); respondidas.set(p.id, entrou.get(p.id) || 0); abertas.delete(p.id);
    if (atual) atual.tirar(p.id);
    aoMudar();
  }
  function decisao(p, opcoes) {
    let r = rascunhos.get(p.id);
    if (!r || r.em !== p.em) rascunhos.set(p.id, r = { em: p.em, letra: '', outro: false, texto: '', erro: '', salvando: false });  // parou de novo = outra pergunta
    const txt = h('textarea', { rows: 3, placeholder: 'Escreva sua resposta (opcional nas letras, obrigatória no Outro)', style: 'width:100%;margin-top:6px' });
    txt.value = r.texto; txt.oninput = () => { r.texto = txt.value; };
    const escolher = (letra, outro) => () => { r.letra = letra; r.outro = outro; r.pintar(); if (outro) setTimeout(() => txt.focus(), 0); };
    const bts = (opcoes || []).map((o, i) => [letraOpcao(o, i), o]).map(([l, o]) => [l, false, h('button', { 'data-l': l, style: 'text-align:left', onclick: escolher(l, false) }, o)]);
    bts.push(['', true, h('button', { 'data-l': 'outro', onclick: escolher('', true) }, '✏️ Outro')]);
    const bt = h('button', { class: 'enviar', onclick: () => salvar(p, r) }), msg = h('p', { class: 'erro', role: 'alert' });
    r.pintar = () => {
      bts.forEach(([l, outro, b]) => { b.className = (outro ? r.outro : !r.outro && r.letra === l) ? 'on' : 'sec'; b.disabled = r.salvando; });
      txt.hidden = !r.outro && !r.letra; txt.disabled = r.salvando;
      bt.disabled = r.salvando; bt.textContent = r.salvando ? 'Salvando…' : 'Salvar resposta'; msg.textContent = r.erro;
    };
    r.pintar();
    return h('div', { style: 'margin-top:8px' }, h('div', { class: 'opcoes', style: 'flex-direction:column;align-items:stretch' }, bts.map(b => b[2])), txt, bt, msg);
  }

  return { corpo, decisao, juntar: juntarPesquisa, jaViu: jaViuPesquisa, marcas: itens => marcasPesquisa(itens, idVisto), retomar: rede => { if (atual) atual.retomar(rede); }, respondida: p => respondidas.has(p.id) && respondidas.get(p.id) === (p.entrou || 0),
    limpar: () => { resumos.clear(); docs.clear(); }, doComeco: () => { mostrar = POR_VEZ; } };
}
