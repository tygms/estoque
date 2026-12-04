// Central de Estoque — tela (plano 04/12). Dados: backend Apps Script (backend/CONTRATO.md). Regras: regras.js.
import { numero, inteiro, agoraSP, mesDe, bonifCompra, saldos, bonifMes, fechamento, sessaoValida, reduzirDims } from './regras.js?v=202612041404';

const API = 'https://script.google.com/macros/s/AKfycbx7lL3V6Q-HZq0x0SKEjXfhGTDTtnn78f8CTotzV72eD95AcAV9WBo2lKE6rrjoS-PbUw/exec';
const app = document.getElementById('app');
const status = document.getElementById('status');
const montar = (...xs) => { app.replaceChildren(...xs.flat(2).filter(x => x != null && x !== false)); window.scrollTo(0, 0); };
const h = (tag, attrs = {}, ...filhos) => { const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; k.startsWith('on') ? e[k] = v : e.setAttribute(k, v === true ? '' : v); }
  for (const f of filhos.flat()) if (f != null && f !== false) e.append(f.nodeType ? f : String(f)); return e; };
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

async function post(acao, corpo = {}) {
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ acao, senha, dispositivo: DISP, ...corpo }) });
  const j = await r.json();
  if (['senha', 'bloqueado', 'senha_vencida'].includes(j.erro)) { sair(); throw new Error(j.erro); }
  if (j.erro) throw new Error(j.erro);
  return j;
}
function sair() { senha = ''; perfil = ''; dados = null; guardar('senha', null); guardar('perfil', null); guardar('desde', null); }
document.getElementById('sair').onclick = () => { sair(); telaEntrar(); };

const MSG = { senha: 'Senha errada.', bloqueado: 'Este celular foi bloqueado por senha errada. Peça o desbloqueio.',
  senha_vencida: 'A senha venceu. Peça uma nova.' };
function telaEntrar(msg = '') {
  dados = null; document.getElementById('sair').hidden = true; status.textContent = '';
  const inp = h('input', { type: 'tel', inputmode: 'numeric', maxlength: '6', placeholder: 'Senha (6 números)' });
  const bt = h('button', { class: 'enviar', onclick: async () => {
    senha = inp.value.trim(); bt.disabled = true;
    try {
      const r = await post('entrar'); perfil = r.perfil;
      guardar('senha', senha); guardar('perfil', perfil); guardar('desde', String(Date.now()));
      await carregar(); telaInicio();
    } catch (e) { telaEntrar(MSG[e.message] || 'Sem conexão. Tente de novo.'); }
  } }, 'Entrar');
  inp.onkeydown = e => { if (e.key === 'Enter') bt.click(); };
  montar(h('img', { src: 'logo.png?v=202612041404', alt: 'Logo', class: 'logo' }),
    h('div', { class: 'card' }, h('h2', {}, 'Central de Estoque'), inp, msg && h('p', { class: 'erro' }, msg), bt));
}

async function carregar() {
  status.textContent = 'carregando…';
  dados = await post('listar');
  perfil = dados.perfil;
  status.textContent = '';
  document.getElementById('sair').hidden = false;
}
const mesAgora = () => mesDe(agoraSP());
const itensAtivos = () => dados.itens.filter(i => i.ativo);
const fisicos = () => itensAtivos().filter(i => !(i.kit || []).length);  // kit não tem estoque próprio
const porId = () => Object.fromEntries(dados.itens.map(i => [i.id, i]));
const nomeItem = i => i ? `${i.produto}${i.variante ? ' · ' + i.variante : ''}` : '';

// ---------- Início ----------
function cifrao(valor = bonifMes(dados.compras, mesAgora()).total) {
  const p = dados.cfg.pessoas || [];
  const nomes = p[0] && p[1] ? `${p[0]} e ${p[1]}` : '2 pessoas';
  return h('div', { class: 'cifrao', id: 'cifrao' }, h('span', { class: 'ic' }, '💲'),
    h('div', {}, h('div', { class: 'sub' }, `Bonificação de ${nomeMes(mesAgora())}`),
      h('div', { class: 'v', id: 'cifrao-v' }, reais(valor)),
      h('div', { class: 'sub', id: 'cifrao-m' }, `${reais(valor / 2)} para cada (${nomes})`)));
}

function pendencias() { return dados.compras.filter(c => !c.item_id); }

function telaInicio() {
  const b = (txt, fn) => h('button', { onclick: fn }, txt);
  const pend = admin() ? pendencias().length : 0;
  montar(cifrao(),
    h('div', { class: 'grande' },
      b('🛒 Comprei', ir(telaComprei)), b('💸 Paguei um custo', ir(telaCusto)),
      b('📋 Contar estoque', ir(telaContar)), b('📦 Estoque', ir(telaEstoque)),
      admin() && b('🧾 Compras lançadas', ir(telaCompras)), admin() && b('➕➖ Ajuste de estoque', ir(telaAjuste)),
      admin() && b('⚙️ Base', ir(telaBase)), admin() && b('📊 Financeiro', ir(telaFinanceiro)),
      admin() && b(`⚠️ Pendências${pend ? ` (${pend})` : ''}`, ir(telaPendencias))),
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
function campoComprovante() {
  const inp = h('input', { type: 'file', accept: 'image/*,application/pdf' });
  return { el: h('div', {}, h('label', {}, 'Comprovante (foto ou PDF)'), inp), arquivo: () => inp.files[0] || null };
}

// Dupla confirmação (operador 04/12): lançamento não pode ser alterado depois; mostra o registro e pede o ok.
const NAO = new Error('');
function confirmar(titulo, linhas) {
  return new Promise(ok => {
    let decidido = false;
    const fim = v => { if (decidido) return; decidido = true; fechar(); ok(v); };
    const fechar = abrirModal(h('b', {}, titulo),
      h('p', { class: 'erro' }, 'Confirma que deseja lançar este registro? Depois de lançado não poderá ser alterado.'),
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

// ---------- Comprei ----------
function telaComprei() {
  const id = novoId('c');
  let produto = null, item = null, modo = null, outro = false, fileId = null;
  const comp = campoComprovante();
  const caixa = h('div');
  const produtos = [...new Set(fisicos().map(i => i.produto))];
  const desenhar = () => {
    const filhos = [h('h2', {}, '1. Produto'),
      h('div', { class: 'opcoes' }, produtos.map(p => h('button', { class: p === produto && !outro ? 'on' : 'sec',
        onclick: () => { produto = p; outro = false; const vs = fisicos().filter(i => i.produto === p); item = vs.length === 1 ? vs[0] : null; modo = null; desenhar(); } }, p)),
        h('button', { class: outro ? 'on' : 'sec', onclick: () => { outro = true; produto = null; item = null; modo = 'avulso'; desenhar(); } }, 'Outro'))];
    if (outro) filhos.push(h('label', {}, 'Nome do produto'), h('input', { type: 'text', id: 'outro_nome', maxlength: '80' }));
    if (produto) {
      const vs = fisicos().filter(i => i.produto === produto);
      if (vs.length > 1) filhos.push(h('h2', {}, '2. Variante'), h('div', { class: 'opcoes' }, vs.map(v => h('button', { class: v === item ? 'on' : 'sec',
        onclick: () => { item = v; modo = null; desenhar(); } }, v.variante || v.produto))));
    }
    if (item) {
      const cx = Number(item.un_caixa) || 0;
      if (!modo) modo = cx ? 'caixa' : 'avulso';
      filhos.push(h('h2', {}, 'Como veio'), h('div', { class: 'opcoes' },
        cx ? h('button', { class: modo === 'caixa' ? 'on' : 'sec', onclick: () => { modo = 'caixa'; desenhar(); } }, `Caixa (${cx})`) : null,
        h('button', { class: modo === 'avulso' ? 'on' : 'sec', onclick: () => { modo = 'avulso'; desenhar(); } }, 'Avulso')));
    }
    if (item || outro) {
      const cx = item ? Number(item.un_caixa) || 0 : 0;
      const qtd = h('input', { type: 'tel', inputmode: 'numeric', id: 'qtd', value: modo === 'caixa' ? '1' : '' });
      const preco = h('input', { type: 'text', inputmode: 'decimal', id: 'preco', value: item && item.custo_atual ? String(item.custo_atual).replace('.', ',') : '' });
      const prev = h('div', { class: 'prev' });
      const atualizar = () => {
        const q = inteiro(qtd.value), p = numero(preco.value);
        const un = q > 0 ? q * (modo === 'caixa' ? cx : 1) : 0;
        if (!item || !un || !p) { prev.textContent = un ? `${un} unidades` : ''; prev.hidden = !un; return; }
        const b = bonifCompra(item, un, p, dados.cfg); prev.hidden = false;
        prev.textContent = `${un} unidades · ${reais(un * p)} · bonificação ${reais(b.total)} (${reais(b.un)} por unidade)`;
      };
      qtd.oninput = preco.oninput = atualizar;
      const [bt, msg] = botaoSalvar('Salvar compra', async () => {
        const q = inteiro(qtd.value), p = numero(preco.value);
        const nome = outro ? (document.getElementById('outro_nome').value || '').trim() : '';
        if (outro && !nome) throw new Error('escreva o nome do produto');
        if (!(q > 0)) throw new Error('quantidade');
        if (!p) throw new Error('preço por unidade');
        const un = q * (modo === 'caixa' ? cx : 1);
        const b = item ? bonifCompra(item, un, p, dados.cfg) : null;
        if (!(await confirmar('Lançar compra', [['Produto', item ? nomeItem(item) : `Outro: ${nome}`],
          ['Quantidade', modo === 'caixa' ? `${q} caixa(s) = ${un} un` : `${un} un`], ['Preço por unidade', reais(p)], ['Total', reais(un * p)],
          ['Bonificação', b ? reais(b.total) : 'depois que o item for ligado'], ['Comprovante', comp.arquivo() ? comp.arquivo().name : 'sem comprovante']]))) throw NAO;
        if (!fileId && comp.arquivo()) { const a = await lerComprovante(comp.arquivo()); fileId = (await post('arquivo', a)).file_id; }
        const antes = bonifMes(dados.compras, mesAgora()).total;
        const r = await post('compra', { id, item_id: item ? item.id : '', outro_nome: nome, qtd: q * (modo === 'caixa' ? cx : 1), preco: p, file_id: fileId || '' });
        await carregar(); voltarInicio();
        const depois = bonifMes(dados.compras, mesAgora()).total;
        subir(antes, depois, r.bonif ? r.bonif.total : 0);
      });
      filhos.push(h('label', {}, modo === 'caixa' ? `Quantas caixas (de ${cx})` : 'Quantas unidades'), qtd,
        h('label', {}, 'Preço por unidade (R$)'), preco, prev, comp.el, bt, msg);
      setTimeout(atualizar, 0);
    }
    caixa.replaceChildren(...filhos);
  };
  desenhar();
  montar(h('h2', {}, '🛒 Comprei'), caixa, h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Custo ----------
function telaCusto() {
  const id = novoId('k');
  let cat = null, fileId = null;
  const comp = campoComprovante();
  const valor = h('input', { type: 'text', inputmode: 'decimal' });
  const motivo = h('input', { type: 'text', maxlength: '200', placeholder: 'Ex.: motoboy do Flex de hoje' });
  const cats = h('div', { class: 'opcoes' });
  const pintar = () => cats.replaceChildren(...dados.cfg.categorias.map(c => h('button', { class: c === cat ? 'on' : 'sec', onclick: () => { cat = c; pintar(); } }, c)));
  pintar();
  const [bt, msg] = botaoSalvar('Salvar custo', async () => {
    if (!cat) throw new Error('escolha a categoria');
    const v = numero(valor.value); if (!v) throw new Error('valor');
    if (cat === 'Outro' && !motivo.value.trim()) throw new Error('escreva o motivo');
    if (!(await confirmar('Lançar custo', [['Categoria', cat], ['Valor', reais(v)], ['Motivo', motivo.value.trim() || '—'],
      ['Comprovante', comp.arquivo() ? comp.arquivo().name : 'sem comprovante']]))) throw NAO;
    if (!fileId && comp.arquivo()) { const a = await lerComprovante(comp.arquivo()); fileId = (await post('arquivo', a)).file_id; }
    await post('custo', { id, categoria: cat, valor: v, motivo: motivo.value.trim(), file_id: fileId || '' });
    await carregar(); voltarInicio(); plim();
  });
  montar(h('h2', {}, '💸 Paguei um custo'), h('label', {}, 'Categoria'), cats, h('label', {}, 'Valor (R$)'), valor,
    h('label', {}, 'Motivo'), motivo, comp.el, bt, msg, h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Contar ----------
function telaContar() {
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
    h('p', { class: 'sub' }, 'Escreva quantas unidades tem de cada um. Deixe em branco o que não contou; 0 = acabou.'),
    Object.entries(grupos).map(([p, its]) => h('div', { class: 'card' }, h('b', {}, p),
      its.map(i => { const inp = h('input', { type: 'tel', inputmode: 'numeric' }); campos[i.id] = inp;
        return h('div', { class: 'linha' }, h('span', {}, i.variante || p), inp); }))),
    bt, msg, h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Estoque ----------
function telaEstoque() {
  const s = saldos(fisicos(), dados.contagens, dados.compras, dados.ajustes);
  const ult = dados.contagens.reduce((a, c) => (c.em > a ? c.em : a), '');
  const contado = new Set(dados.contagens.map(c => c.item_id));
  const grupos = {};
  for (const i of fisicos()) (grupos[i.produto] ||= []).push(i);
  montar(h('h2', {}, '📦 Estoque agora'),
    h('p', { class: 'sub' }, ult ? `Último balanço: ${quando(ult)}. Saldo = contagem + compras depois dela. Saídas de pedido entram na próxima etapa.` : 'Ainda não houve balanço.'),
    Object.entries(grupos).map(([p, its]) => h('div', { class: 'card' }, h('b', {}, p),
      its.map(i => h('div', { class: 'linha' }, h('span', {}, i.variante || p), contado.has(i.id) || s[i.id]
        ? h('b', { class: s[i.id] <= 0 ? 'neg' : '' }, String(s[i.id])) : h('span', { class: 'sub' }, 'não contado'))))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Pendências (admin) ----------
function telaPendencias() {
  const its = porId();
  const sel = () => h('select', {}, h('option', { value: '' }, 'Escolha o item…'), fisicos().map(i => h('option', { value: i.id }, nomeItem(i))));
  const outros = dados.compras.filter(c => !c.item_id);
  montar(h('h2', {}, '⚠️ Pendências'),
    h('h2', {}, `Compras "Outro" sem item (${outros.length})`),
    outros.length ? outros.map(c => { const s = sel(); const [bt, msg] = botaoSalvar('Ligar a este item', async () => {
      if (!s.value) throw new Error('escolha o item'); await post('ligar', { compra_id: c.id, item_id: s.value }); await carregar(); telaPendencias(); });
      return h('div', { class: 'card' }, h('b', {}, c.outro_nome), h('div', { class: 'sub' }, `${quando(c.em)} · ${c.qtd} un · ${reais(c.preco)} · ${c.quem}`), s, bt, msg); })
      : h('p', { class: 'sub' }, 'Nenhuma.'),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Compras lançadas (admin): a marca do preço alterado fica na própria compra ----------
function telaCompras(mes = mesAgora()) {
  const its = porId();
  const meses = [...new Set([mesAgora(), ...dados.compras.map(c => c.em.slice(0, 7))])].sort().reverse();
  const ls = dados.compras.filter(c => c.em.slice(0, 7) === mes).sort((a, b) => (a.em < b.em ? 1 : -1));
  montar(h('h2', {}, '🧾 Compras lançadas'),
    h('select', { onchange: e => telaCompras(e.target.value) }, meses.map(m => { const o = h('option', { value: m }, nomeMes(m)); if (m === mes) o.selected = true; return o; })),
    ls.length ? ls.map(c => h('div', { class: 'card' },
      c.preco_alterado === 'sim' && h('span', { class: 'tag' }, 'Victor alterou o preço de compra'),
      h('div', {}, h('b', {}, c.item_id ? nomeItem(its[c.item_id]) : `Outro: ${c.outro_nome}`)),
      h('div', { class: 'sub' }, `${quando(c.em)} · ${c.quem} · ${c.qtd} un × ${reais(c.preco)} = ${reais(c.qtd * c.preco)}`),
      h('div', { class: 'sub' }, `Bonificação ${reais(c.bonif_total)} (${c.mes_bonif ? nomeMes(c.mes_bonif) : ''})` +
        (c.preco_alterado === 'sim' && its[c.item_id] ? ` · base atual ${reais(its[c.item_id].custo_atual)}` : '')),
      c.file_id && h('button', { class: 'sec', onclick: () => verComprovante(c.file_id) }, 'ver comprovante')))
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
    h('label', {}, 'Item'), sel, h('label', {}, 'Entrou ou saiu'), tipo, h('label', {}, 'Quantidade'), qtd, h('label', {}, 'Motivo'), motivo, bt, msg,
    ultimos.length && h('h2', {}, 'Últimos ajustes'),
    ultimos.map(a => h('div', { class: 'linha' }, h('span', {}, `${quando(a.em)} · ${nomeItem(its[a.item_id])} · ${a.motivo}`), h('b', {}, `${Number(a.qtd) > 0 ? '+' : ''}${a.qtd}`))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Base (admin) ----------
function editarItem(it) {
  const novo = !it; it = it || { id: '', produto: '', variante: '', codigo: '', un_caixa: '', custo_base: '', custo_atual: '', kit: [], ativo: true };
  const f = {};
  const campo = (k, rot, attrs = {}) => { f[k] = h('input', { type: 'text', value: String(it[k] ?? '').replace(/^(\d+)\.(\d+)$/, '$1,$2'), ...attrs }); return [h('label', {}, rot), f[k]]; };
  const ativo = h('input', { type: 'checkbox' }); ativo.checked = it.ativo !== false;
  const kit = h('input', { type: 'text', value: (it.kit || []).map(k => `${k.qtd}x${k.item_id}`).join('+'), placeholder: 'ex.: 2xp4' });
  const [bt, msg] = botaoSalvar('Salvar item', async () => {
    const id = (f.id.value || '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{1,40}$/.test(id)) throw new Error('id: só letras minúsculas, números, _ e -');
    const k = kit.value.replace(/\s/g, '') ? kit.value.replace(/\s/g, '').split('+').map(p => { const m = p.match(/^(\d+)x([a-z0-9_-]+)$/);
      if (!m) throw new Error('kit no formato 2xp4'); return { item_id: m[2], qtd: Number(m[1]) }; }) : [];
    const n = x => x.trim() === '' ? null : numero(x);
    await post('item', { item: { id, produto: f.produto.value.trim(), variante: f.variante.value.trim(), codigo: f.codigo.value.trim(),
      un_caixa: n(f.un_caixa.value), custo_base: n(f.custo_base.value), custo_atual: n(f.custo_atual.value), kit: k, ativo: ativo.checked } });
    fechar(); await carregar(); telaBase();
  });
  const fechar = abrirModal(h('b', {}, novo ? 'Novo item' : nomeItem(it)),
    campo('id', 'Id (não muda depois)', novo ? {} : { readonly: true }), campo('produto', 'Produto'), campo('variante', 'Variante'),
    campo('codigo', 'Código da etiqueta (ex.: ALX_P)'), campo('un_caixa', 'Unidades por caixa', { inputmode: 'numeric' }),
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
    const s = saldos(fisicos(), dados.contagens, dados.compras, dados.ajustes);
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
    h('p', { class: 'sub' }, `Bonificação: ${String(dados.cfg.pct_base * 100).replace('.', ',')}% do custo base + ${String(dados.cfg.pct_extra * 100).replace('.', ',')}% da redução.`),
    Object.entries(grupos).map(([p, its]) => h('div', { class: 'card' }, h('b', {}, p),
      its.map(i => h('div', { class: 'linha', onclick: () => editarItem(i) },
        h('span', {}, `${i.variante || '—'} `, h('span', { class: 'sub' }, i.codigo || 'sem código'), !i.ativo && h('span', { class: 'sub' }, ' (inativo)')),
        h('span', { class: 'sub' }, i.kit && i.kit.length ? 'kit' : `${i.custo_base ? reais(i.custo_base) : 'sem custo'} / ${i.custo_atual ? reais(i.custo_atual) : '—'}`))))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- Financeiro (admin) ----------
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
  const totCustos = custos.reduce((a, c) => a + Number(c.valor), 0), totCompras = Object.values(porProd).reduce((a, p) => a + p.valor, 0);
  const b = bonifMes(dados.compras, mes);
  const link = c => c.file_id ? h('button', { class: 'sec', onclick: () => verComprovante(c.file_id) }, 'ver') : null;
  montar(h('h2', {}, '📊 Financeiro'),
    h('select', { onchange: e => telaFinanceiro(e.target.value) }, meses.map(m => { const o = h('option', { value: m }, nomeMes(m)); if (m === mes) o.selected = true; return o; })),
    h('div', { class: 'card' }, h('div', { class: 'linha' }, h('b', {}, 'Compras de mercadoria'), h('b', {}, reais(totCompras))),
      h('div', { class: 'linha' }, h('b', {}, 'Custos da operação'), h('b', {}, reais(totCustos))),
      h('div', { class: 'linha' }, h('b', {}, 'Bonificação do mês'), h('b', {}, reais(b.total)))),
    h('h2', {}, 'Custos por categoria'),
    Object.keys(porCat).length ? Object.entries(porCat).map(([cat, ls]) => h('div', { class: 'card' },
      h('div', { class: 'linha' }, h('b', {}, cat), h('b', {}, reais(ls.reduce((a, c) => a + Number(c.valor), 0)))),
      ls.map(c => h('div', { class: 'linha' }, h('span', {}, `${quando(c.em)} · ${c.motivo || ''} `, h('span', { class: 'sub' }, c.quem)),
        h('span', {}, reais(c.valor), ' ', link(c))))))
      : h('p', { class: 'sub' }, 'Nenhum custo no mês.'),
    h('h2', {}, 'Compras por produto'),
    Object.keys(porProd).length ? h('div', { class: 'card' }, Object.entries(porProd).map(([p, v]) => h('div', { class: 'linha' }, h('span', {}, `${p} · ${v.qtd} un`), h('b', {}, reais(v.valor)))))
      : h('p', { class: 'sub' }, 'Nenhuma compra no mês.'),
    compras.some(c => c.file_id) && h('h2', {}, 'Comprovantes das compras'),
    compras.filter(c => c.file_id).map(c => h('div', { class: 'linha' }, h('span', {}, `${quando(c.em)} · ${nomeItem(its[c.item_id]) || c.outro_nome} · ${c.qtd} un`), link(c))),
    h('button', { class: 'sec enviar', onclick: voltarInicio }, 'Voltar'));
}

// ---------- início ----------
(async () => {
  if (!senha) return telaEntrar();
  try { await carregar(); telaInicio(); } catch (e) { telaEntrar(MSG[e.message] || ''); }
})();
