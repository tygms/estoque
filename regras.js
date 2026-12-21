// Regras puras da Central de Estoque (testadas em regras.test.mjs). Sem DOM, sem rede.
const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;

// "35,5" | "R$ 1.234,50" | "1.5" → número > 0; senão null.
export function numero(txt) {
  if (txt === null || txt === undefined) return null;
  let s = String(txt).replace(/R\$|\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');  // "1.500" = mil e quinhentos (revisão I-2)
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export const mesDe = (isoLocal) => String(isoLocal).slice(0, 7);

// Contagem: só número inteiro; "1.000" = mil (revisão M-1). Outra coisa → null.
export function inteiro(txt) {
  const s = String(txt ?? '').trim().replace(/^(\d{1,3})((\.\d{3})+)$/, (m) => m.replace(/\./g, ''));
  return /^\d+$/.test(s) ? Number(s) : null;
}

export const mesSeguinte = (m) => { let a = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)) + 1; if (n > 12) { n = 1; a++; } return `${a}-${String(n).padStart(2, '0')}`; };

// Mês da bonificação: o da data; se já fechado, o seguinte ainda aberto (revisão I-4).
export function mesBonif(isoLocal, fechados) {
  let m = mesDe(isoLocal);
  while (fechados.includes(m)) m = mesSeguinte(m);
  return m;
}

// Data/hora local de São Paulo ("AAAA-MM-DDTHH:MM") a partir de ms UTC.
export function agoraSP(ms = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}.${String(((ms % 1000) + 1000) % 1000).padStart(3, '0')}`;
}

// Compra acima da base (operador 21/12): a bonificação cai na proporção do que subiu, sem ficar negativa.
// Até dez/2026 tira 10% do que subiu (regra da planilha); a partir de jan/2027, 30%.
export function pctReducao(mes) { return String(mes || '') >= '2027-01' ? 0.30 : 0.10; }

export function bonifUnit(item, preco, cfg, mes = mesDe(agoraSP())) {
  const cb = Number(item?.custo_base) || preco;  // sem custo base: a primeira compra vira o custo base (operador 04/12)
  if (!cb) return { base: 0, extra: 0, un: 0 };
  const base = r4(cb * cfg.pct_base);
  const extra = preco > cb ? -r4(pctReducao(mes) * (preco - cb)) : r4(cfg.pct_extra * (cb - preco));
  return { base, extra, un: r4(Math.max(0, base + extra)) };
}

export function bonifCompra(item, qtd, preco, cfg, mes) {
  const u = bonifUnit(item, preco, cfg, mes);
  return { ...u, total: r2(u.un * qtd) };
}

// Saldo por item: última contagem (ou 0) + compras e ajustes − saídas de pedido (Etapa 2) com data depois dela.
// Devolução que o Renato manda voltar ao estoque soma direto (operador 09/12): volta à prateleira e sai no próximo pedido.
export function saldos(itens, contagens, compras, ajustes, saidas = [], movimentos = []) {
  const ult = {};
  for (const c of contagens) if (!ult[c.item_id] || c.em > ult[c.item_id].em) ult[c.item_id] = c;
  const s = {};
  for (const it of itens) s[it.id] = ult[it.id] ? Number(ult[it.id].qtd) : 0;
  for (const m of [...compras, ...ajustes, ...movimentos.filter(x => x.saldo === 'retorno'), ...saidas.map(x => ({ ...x, qtd: -Number(x.qtd) }))]) {
    if (!m.item_id || !(m.item_id in s)) continue;
    const c = ult[m.item_id];
    if (c && m.em <= c.em) continue;
    s[m.item_id] += Number(m.qtd);
  }
  return s;
}

export function bonifMes(compras, mes) {
  const linhas = compras.filter(c => c.mes_bonif === mes);
  const total = r2(linhas.reduce((a, c) => a + Number(c.bonif_total || 0), 0));
  return { total, metade: r2(total / 2), linhas };
}

// Sobra de estoque no fechamento sai da bonificação: das compras do mês mais recentes para trás.
export function fechamento(compras, mes, saldoFinal) {
  const doMes = compras.filter(c => c.mes_bonif === mes && c.item_id);
  const passa = [];
  let tirar = 0;
  const porItem = {};
  for (const c of doMes) (porItem[c.item_id] ||= []).push(c);
  for (const [item, lista] of Object.entries(porItem)) {
    const comprado = lista.reduce((a, c) => a + Number(c.qtd), 0);
    let falta = Math.min(Math.max(0, Number(saldoFinal[item]) || 0), comprado);
    for (const c of [...lista].sort((a, b) => (a.em < b.em ? 1 : -1))) {
      if (falta <= 0) break;
      const q = Math.min(falta, Number(c.qtd));
      passa.push({ id: c.id, qtd: q });
      tirar += q * Number(c.bonif_un);
      falta -= q;
    }
  }
  const total = doMes.reduce((a, c) => a + Number(c.bonif_total || 0), 0);
  return { pagar: r2(total - tirar), passa };
}

const DURACAO = { victor: 12 * 3600e3, admin: 30 * 86400e3 };
export const sessaoValida = (perfil, desdeMs, agoraMs) => !!DURACAO[perfil] && agoraMs - desdeMs <= DURACAO[perfil];

export function reduzirDims(w, h, max = 1280) {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

// Texto do carimbo da etiqueta (Etapa 2): código, nunca nome do produto.
export const carimbo = (linhas, itens) =>
  '!! ' + linhas.map(l => `${l.qtd}x ${itens[l.item_id]?.codigo || l.item_id}`).join(' + ') + ' !!';

// Caixa mista (Alaxe): cada cor recebe o padrão da caixa × nº de caixas; o Victor ajusta na tela (operador 04/12).
export const distribuirCaixa = (cores, caixas) =>
  Object.fromEntries(cores.map(c => [c.id, (Number(c.padrao_caixa) || 0) * caixas]));

// Contagem: o Victor faz uma vez (balanço); depois o estoque vem da UpSeller. Admin conta sempre.
export const podeContar = (perfil, contagens) => perfil === 'admin' || !contagens.some(c => c.quem === 'victor');

// Saldos laterais por item (operador 04/12): retorno de devoluções, incompletos (falta caixa/cabo), troca com fornecedor
// e negado (o fornecedor recusou: inativo, tenta outro fornecedor).
export function baldes(movimentos) {
  const r = {};
  for (const m of movimentos) {
    if (!['retorno', 'incompleto', 'troca', 'negado'].includes(m.saldo)) continue;
    (r[m.item_id] ||= { retorno: 0, incompleto: 0, troca: 0, negado: 0 })[m.saldo] += Number(m.qtd);
  }
  return r;
}

// O que o Renato disse que voltou ("… Renato disse: Controle P3 · preto (TY_P-3)") → id do item, só para vir escolhido; o admin confirma.
export function itemDoMotivo(motivo, itens, nome) {
  const d = (String(motivo || '').split('Renato disse: ')[1] || '');
  return (itens.filter(i => nome(i) && (d === nome(i) || d.startsWith(nome(i) + ' '))).sort((a, b) => nome(b).length - nome(a).length)[0] || {}).id || '';
}

// Devoluções sem item que ainda valem: a desfeita (soma zero no mesmo pedido) sai da pendência (operador 09/12).
export function movSemItem(movimentos) {
  const vazios = movimentos.filter(m => !m.item_id), soma = {};
  for (const m of vazios) soma[m.ref] = (soma[m.ref] || 0) + Number(m.qtd);
  return vazios.filter(m => soma[m.ref] !== 0);
}

// Compra a prazo ainda não paga (débito com o fornecedor).
export const aPagar = (compras) => compras.filter(c => c.prazo && !c.pago_em);

// Pedido a partir da ref do movimento do Renato (uid "plataforma:pedido"), para o admin ligar o item certo (04/12).
export function pedidoDaRef(ref) {
  const s = String(ref || '');
  return s.includes(':') ? s.slice(s.lastIndexOf(':') + 1) : s;
}

// Login único (junção 05/12): mesmo lugar, cada um na sua área.
export const AREAS = { admin: ['estoque', 'devolucoes'], victor: ['estoque'], renato: ['devolucoes'] };
export const destinoDoPerfil = perfil => (AREAS[perfil] || []).includes('estoque') ? null : AREAS[perfil] ? 'devolucoes/' : null;

// ---------- Pedido de compra (spec 04/12 19h/20h) ----------
const somaMes = (m, k) => { let a = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)) - 1 + k; a += Math.floor(n / 12); n = ((n % 12) + 12) % 12 + 1; return `${a}-${String(n).padStart(2, '0')}`; };
// Parcelado no cartão: 1/n em cada mês a partir do mês da compra; a última parcela fecha a conta.
export function parcelaDoMes(valor, parcelas, mesInicio, mes) {
  const n = Math.max(1, parseInt(parcelas, 10) || 1), v = Number(valor) || 0;
  for (let k = 0; k < n; k++) if (somaMes(mesInicio, k) === mes) {
    const c = Math.round(v * 100), p = Math.floor(c / n);  // em centavos (revisão 05/12)
    return (k < n - 1 ? p : c - p * (n - 1)) / 100;
  }
  return 0;
}
// A pagar (operador 05/12): uma pendência por compra; as cores lançadas juntas têm o mesmo grupo.
// Revisão 17/12: em centavos por linha (Σ arredonda(qtd × preço × 100)), a mesma conta do servidor (pagarJunto_ no Code.gs);
// preço com 3–4 casas (77,5515) não deixa a tela e o servidor com 1 centavo de diferença.
export const centavosCompra = linhas => linhas.reduce((a, c) => a + Math.round(Number(c.qtd) * Number(c.preco) * 100), 0);
export function comprasAPagar(compras) {
  const gs = new Map();
  for (const c of aPagar(compras)) { const k = c.grupo || c.id; if (!gs.has(k)) gs.set(k, { grupo: k, em: c.em, linhas: [], valor: 0, pago_parcial: 0 });
    const g = gs.get(k); g.linhas.push(c); g.pago_parcial = Math.max(g.pago_parcial, Number(c.pago_parcial) || 0); }
  // Compra parcial (07/12): a pendência é só o que falta pagar.
  return [...gs.values()].map(g => { const t = centavosCompra(g.linhas);
    return { ...g, total: t / 100, valor: (t - Math.round(g.pago_parcial * 100)) / 100 }; });
}
// Um comprovante para várias compras a prazo (operador 17/12): a soma das partes tem de bater com o valor do comprovante.
export const reaisTxt = v => { const [i, d] = (Math.round((Number(v) || 0) * 100) / 100).toFixed(2).split('.'); return `R$ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d}`; };
export function somaComprovante(valor, partes) {
  const v = Number(valor) || 0, soma = r2(partes.reduce((a, p) => a + (Number(p.valor) || 0), 0)), dif = r2(v - soma);
  const lista = partes.map(p => `${p.nome} ${reaisTxt(p.valor)}`).join(' + '), bate = v > 0 && dif === 0;
  const texto = bate ? `Comprovante ${reaisTxt(v)} = ${lista} ✓`
    : `Comprovante ${reaisTxt(v)} ≠ ${lista} = ${reaisTxt(soma)} · ${dif < 0 ? 'faltam' : 'sobram'} ${reaisTxt(Math.abs(dif))} no comprovante`;
  return { soma, dif, bate, texto };
}
// Erro do pagar_junto (revisão 17/12) em português curto; recarregar: a lista estava velha (fechar e marcar de novo).
const ERROS_JUNTO = { compra: 'Uma das compras já foi paga ou excluída. Feche e confira a lista.', custo: 'Um dos custos já foi pago ou excluído. Feche e confira a lista.',
  repetida: 'A mesma conta entrou duas vezes. Feche e marque de novo.', partes: 'Marque pelo menos duas contas. Feche e marque de novo.' };
export function erroPagarJunto(e, partes) {
  const d = (e && e.dados) || {}, m = d.erro || (e && e.message);
  if (m === 'valor_parte') { const p = partes.find(x => (x.grupo || x.custo_id) === d.ref);
    return { texto: `O valor de ${p ? p.nome : 'uma das contas'} agora é ${reaisTxt(d.deve)}. Feche, confira a lista e marque de novo.`, recarregar: true }; }
  if (ERROS_JUNTO[m]) return { texto: ERROS_JUNTO[m], recarregar: true };
  if (m === 'valor') return { texto: 'Confira o valor do comprovante.', recarregar: false };
  if (m === 'arquivo') return { texto: 'O comprovante não subiu. Toque de novo.', recarregar: false, reenviar: true };
  return null;
}
// Coluna pago_junto (JSON {file_id, valor_total, em, partes:[{tipo, ref, nome, valor}]}) da compra ou do custo pago junto.
export function pagoJunto(l) {
  const t = l && l.pago_junto; if (!t) return null; if (typeof t === 'object') return t;
  try { const o = JSON.parse(t); return o && Array.isArray(o.partes) ? o : null; } catch (e) { return null; }
}
export function tagPagoJunto(l, ref) {
  const pj = pagoJunto(l); if (!pj) return null;
  const p = pj.partes.find(x => x.ref === ref);
  return p ? `Pago junto · esta parte ${reaisTxt(p.valor)} de ${reaisTxt(pj.valor_total)}` : `Pago junto · comprovante de ${reaisTxt(pj.valor_total)}`;
}
export const listaPagoJunto = l => { const pj = pagoJunto(l); return pj ? `Este comprovante pagou: ${pj.partes.map(p => `${p.nome} ${reaisTxt(p.valor)}`).join(' · ')}` : null; };
// Quanto sai no mês (Financeiro): compra/custo parcelado entra 1/n por mês; o resto no mês em que foi lançado.
export function valorNoMes(compras, custos, mes) {
  const c = compras.reduce((a, x) => a + parcelaDoMes(Number(x.qtd) * Number(x.preco), x.parcelas, mesDe(x.em), mes), 0);
  const k = custos.reduce((a, x) => a + parcelaDoMes(Number(x.valor), x.parcelas, mesDe(x.em), mes), 0);
  return { compras: r2(c), custos: r2(k) };
}

// Item da equipe (operador 09/12): compra "Outro" que é de alguém da equipe, paga com o caixa, descontada no fim do mês.
const chavePessoa = p => String(p || '').trim().toLowerCase();
export function descontosEquipe(compras) {
  const por = {};
  for (const c of compras) {
    if (c.item_id || c.equipe !== 'sim' || c.descontado_em || !chavePessoa(c.pessoa)) continue;
    const k = chavePessoa(c.pessoa);
    if (!por[k]) por[k] = { pessoa: String(c.pessoa).trim(), total: 0, linhas: [] };
    por[k].linhas.push(c); por[k].total = r2(por[k].total + Number(c.qtd) * Number(c.preco));
  }
  return Object.values(por).sort((a, b) => a.pessoa.localeCompare(b.pessoa, 'pt-BR'));
}
// "Outro" da empresa que ainda não está ligado a um item da Base (item da equipe não entra).
export function outrosSemItem(compras) { return compras.filter(c => !c.item_id && c.equipe !== 'sim'); }

// Cor trocada no envio (operador 09/12): quantas da cor saíram em cada dia, os pedidos e quantas já foram marcadas.
// Pedido cancelado antes de sair não conta como enviado.
export const saidasReais = (saidas, ajustes) => { const c = new Set(ajustes.filter(a => String(a.id).startsWith('canc-')).map(a => a.id.slice(5))); return saidas.filter(s => !c.has(String(s.id).slice(4))); };
// Respostas do Victor na pesquisa de produto que o administrador ainda não tratou (operador 10/12), da mais nova para a mais velha.
// 13/12: a resposta do Victor só à pergunta do admin também é novidade; vale a mais nova das duas (um só "visto" por card).
export const respostaPergunta = c => { const hs = ((c && c.perguntas_hist) || []).filter(x => x.resposta_id); return hs.length ? hs[hs.length - 1] : null; };
export function pesquisaNovidade(c) {
  const r = c.resposta, p = respostaPergunta(c);
  if (p && (!r || p.resposta_em > r.em)) return c.visto !== p.resposta_id ? { id: p.resposta_id, em: p.resposta_em, pergunta: p.pergunta, resposta: p.resposta } : null;
  return r && r.quem === 'victor' && r.status !== 'reaberto' && c.visto !== r.id ? { id: r.id, em: r.em } : null;
}
export const pesquisaNovas = cards => (cards || []).filter(c => pesquisaNovidade(c))
  .sort((a, b) => (pesquisaNovidade(a).em < pesquisaNovidade(b).em ? 1 : -1));
// Perguntas do admin ao Victor ainda sem resposta dele (13/12), da mais velha para a mais nova.
export const pesquisaPerguntas = cards => (cards || []).filter(c => c.pergunta).sort((a, b) => (a.pergunta_desde < b.pergunta_desde ? -1 : 1));
export const QUEM = { admin: 'Administrador', victor: 'Victor', renato: 'Renato', sistema: 'Sistema' };
// "há 18 min" (hora do servidor é a de São Paulo, sem fuso).
export function haQuanto(em, agora = Date.now()) {
  const min = Math.floor((agora - Date.parse(/Z|[+-]\d\d:\d\d$/.test(em) ? em : em + '-03:00')) / 6e4);
  if (!(min >= 1)) return 'agora mesmo';
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  const d = Math.floor(min / 1440); return `há ${d} dia${d > 1 ? 's' : ''}`;
}
export function saidasPorDia(saidas, trocas, itemId) {
  const por = {};
  for (const s of saidas) if (s.item_id === itemId) { const dia = s.em.slice(0, 10);
    const d = (por[dia] ||= { dia, qtd: 0, trocadas: 0, pedidos: [] }); d.qtd += Number(s.qtd); if (!d.pedidos.includes(s.pedido)) d.pedidos.push(s.pedido); }
  for (const t of trocas) if (t.pediu === itemId && por[t.dia]) por[t.dia].trocadas += Number(t.qtd);
  return Object.values(por).sort((a, b) => b.dia.localeCompare(a.dia));
}
const COR = /\b(pret[oa]|branc[oa]|bege|azul|rosa|verde|cinza|amarel[oa]|vermelh[oa])\b/i;
export const outrasCores = (itens, it) => itens.filter(i => i.produto === it.produto && i.id !== it.id && COR.test(i.variante || ''));
export const coresNegativas = (itens, saldo) => itens.filter(i => COR.test(i.variante || '') && saldo[i.id] < 0 && outrasCores(itens, i).length);

// Recebimento a prazo (operador 11/12): parte da compra que ainda não chegou. Fica fora do saldo por um ajuste
// pe-<compra>-s (−N, "chega AAAA-MM-DD") e volta com pe-<compra>-e (+N) quando chega. Devolve os que ainda não chegaram.
export const idPendente = (compraId, lado) => `pe-${compraId}-${lado}`;
export function pendentesEntrada(ajustes, hoje = '') {
  const ids = new Set(ajustes.map(a => a.id));
  return ajustes.filter(a => /^pe-.+-s$/.test(a.id) && !ids.has(a.id.replace(/-s$/, '-e'))).map(a => {
    const chega = (String(a.motivo).match(/chega (\d{4}-\d\d-\d\d)/) || [])[1] || '';
    return { id: a.id, compra_id: a.id.slice(3, -2), item_id: a.item_id, qtd: -Number(a.qtd), chega, em: a.em, atrasado: !!(hoje && chega && chega < hoje) };
  }).sort((a, b) => (a.chega < b.chega ? -1 : 1));
}

// ---------- Pesquisa de produto: fluxo das respostas do Victor (operador 12/12) ----------
// Dias úteis = segunda a sexta (feriado não entra). Datas "AAAA-MM-DD" (a hora, se vier, é ignorada).
const diaUTC = d => new Date(String(d).slice(0, 10) + 'T12:00:00Z');
const util = dt => dt.getUTCDay() % 6 !== 0;
export function somarDiasUteis(dia, n) {
  const dt = diaUTC(dia);
  for (let k = 0; k < n;) { dt.setUTCDate(dt.getUTCDate() + 1); if (util(dt)) k++; }
  return dt.toISOString().slice(0, 10);
}
// Quantos dias úteis depois de `a` até `b` (inclui b, não inclui a).
export function diasUteisEntre(a, b) {
  const dt = diaUTC(a), fim = String(b).slice(0, 10); let n = 0;
  while (dt.toISOString().slice(0, 10) < fim) { dt.setUTCDate(dt.getUTCDate() + 1); if (util(dt)) n++; }
  return n;
}
// Lembrete ao Victor (regra num lugar só; operador 12/12: só "aguardando"): o card volta para ele cobrar o fornecedor a
// cada `a_cada` dias úteis depois da 1ª resposta assim (`desde`), até `vezes` vezes. Cada resposta dele depois de um
// lembrete conta como cobrada. Respondeu depois do último e o fornecedor não deu retorno → 'sem_retorno' (aba Sem contato).
export const LEMBRETE_PESQ = { a_cada: 3, vezes: 3, contatos: ['aguardando'] };
export function lembretePesquisa(desde, ultima, hoje) {
  const { a_cada, vezes } = LEMBRETE_PESQ;
  const marcos = Array.from({ length: vezes }, (_, k) => somarDiasUteis(desde, a_cada * (k + 1))), dHoje = String(hoje).slice(0, 10), dUlt = String(ultima).slice(0, 10);
  const vencidos = marcos.filter(m => m <= dHoje).length, cobrados = marcos.filter(m => m <= dUlt).length;
  if (cobrados >= vezes) return { estado: 'sem_retorno', vez: vezes, proximo: '' };
  if (vencidos > cobrados) return { estado: 'cobrar', vez: vencidos, proximo: '' };
  return { estado: 'esperando', vez: cobrados, proximo: marcos[cobrados] };
}
// "❌ Não é o mesmo produto" (operador 13/12): o Victor não escolhe a aba; a mesma regra do servidor (pesquisa_responder
// status nao_mesmo): catálogo do fornecedor ou outro anúncio do ML → indireta (aba "Correspondência corrigida"); só a
// marca/código das fotos dos compradores → fornecedor_a_buscar; nada → sem_correspondencia.
export function destinoNaoMesmo({ marca_vista, catalogo, similares } = {}) {
  if (catalogo || (similares || []).length) return 'indireta';
  return marca_vista ? 'fornecedor_a_buscar' : 'sem_correspondencia';
}
// 14/12 (operador): um botão só — correspondência indireta (catálogo ou outro anúncio parecido) vai para "Sem correspondência",
// com a tag "🔀 Correspondência indireta" para revalidar quando chegar catálogo novo.
export const ABA_DO_STATUS = { indireta: 'semcorr', fornecedor_a_buscar: 'fornbuscar', sem_correspondencia: 'semcorr', fora_catalogo: 'foracat' };
// Fora de estoque no fornecedor (operador 14/12): o Victor respondeu "sem estoque" → Aguardando estoque; em 15 dias volta aos
// Abertos dele para perguntar de novo ao fornecedor.
export const ESGOTADO_DIAS = 15;
export const ESTOQUE_DIAS = 30;  // aguardando estoque (14/12): lembrete ao Victor em 30 dias para perguntar se chegou
export function somarDias(dia, n) { const d = new Date(String(dia).slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export const reperguntarEm = r => (r && r.contato === 'sim' && r.disponivel === 'esgotado' && r.em ? somarDias(r.em, ESGOTADO_DIAS) : null);
// Similar que o Victor mandou é o mesmo anúncio do card (ou um anúncio dele sem a tag indireta)? → correspondência direta (14/12).
const mlbsDe = t => (String(t || '').match(/MLBU?-?\d{6,}/gi) || []).map(x => x.replace('-', '').toUpperCase());
export function similarDireto(c, link) {
  const ids = new Set(mlbsDe(link)); if (!ids.size || !c) return false;
  const diretos = [c.mlb, c.link_ml, ...(c.anuncios || []).filter(a => a.indireta !== true).flatMap(a => [a.mlb, a.link_ml])];
  return diretos.some(x => mlbsDe(x).some(m => ids.has(m)));
}
// Situação do card vinda do Mac (13/12; 14/12): fornecedor a buscar · fora do catálogo (o fornecedor vende no ML e não põe no
// catálogo: Inova/Basike) · aguardando disponibilidade/estoque (o par existe no catálogo, esgotado; ex. B-max BM031C-1).
export const ABA_DA_SITUACAO = { fornecedor_a_buscar: 'fornbuscar', fora_catalogo: 'foracat', aguardando_estoque: 'estoque' };
// "= <produto do fornecedor>" do título (14/12): sai do título e vira o campo vinculado (o código identificado do card).
export function tituloVinculado(c) {
  const t = String((c && c.titulo) || ''), i = t.lastIndexOf(' = '), suf = i > 0 ? t.slice(i + 3) : '';
  // fica quando o "= …" é o vendedor/anúncio do ML (tem MLB) ou está dentro de parênteses (mesma regra do `est pesquisa publicar`)
  const tira = suf && !/MLB/i.test(suf) && (suf.match(/\(/g) || []).length === (suf.match(/\)/g) || []).length;
  return { titulo: tira ? t.slice(0, i).trim() : t, vinculado: String((c && c.vinculado) || '').trim() };
}
// Aba do card (12/12): Abertos (para ligar; inclui aguardando com lembrete) · Respondidos (tem preço do Victor, falta
// validar) · Validados (análise minuciosa) · Aprovados (criação do anúncio) · Sem contato ("não consegui contato" ou
// aguardando sem retorno depois das cobranças; "Tentar de novo" volta a Abertos) · Sem correspondência · Indireta.
// Pergunta do admin em aberto (13/12): para o Victor (`victor` = true) o card volta a Abertos; o admin o vê onde estiver.
// Fornecedor a buscar (13/12): situação do card vinda do Mac (o servidor só manda enquanto o Victor não responde de novo)
// ou resposta "não é o mesmo produto" só com a marca/código vistos nas fotos dos compradores.
export function abaPesquisa(c, hoje = '', victor = false) {
  const r = c.resposta;
  // 14/12: fora do catálogo e aguardando estoque valem antes da pergunta (o Victor só responde quando o fornecedor mandar catálogo)
  if (c.situacao === 'fora_catalogo' || c.situacao === 'aguardando_estoque') return ABA_DA_SITUACAO[c.situacao];
  if (victor && c.pergunta) return 'abertos';
  if (ABA_DA_SITUACAO[c.situacao]) return ABA_DA_SITUACAO[c.situacao];
  if (!r || r.status === 'reaberto') return 'abertos';
  if (ABA_DO_STATUS[r.status]) return ABA_DO_STATUS[r.status];
  if (r.contato === 'nao') return 'semcontato';
  if (r.contato !== 'sim') {
    const lem = LEMBRETE_PESQ.contatos.includes(r.contato) && r.em ? lembretePesquisa(r.espera_desde || r.em, r.em, hoje || r.em) : null;
    return lem && lem.estado === 'sem_retorno' ? 'semcontato' : 'abertos';
  }
  if (r.disponivel === 'esgotado' && !c.etapa) return victor && hoje && String(hoje).slice(0, 10) >= reperguntarEm(r) ? 'abertos' : 'estoque';
  return c.etapa === 'aprovado' ? 'aprovados' : c.etapa === 'validado' ? 'validados' : c.renegociar ? 'renegociar' : 'respondidos';
}
// Blocos por faixa de margem (régua do operador 08/11), do maior para o menor em cada faixa. `campo`: margem_pct (a da
// pesquisa, nos Abertos) ou margem_victor (com o preço do Victor, nos Respondidos).
const FAIXAS_PESQ = [['20', '20% ou mais', 20], ['15', '15% a 20%', 15], ['10', '10% a 15%', 10], ['abaixo', 'Abaixo de 10%', -Infinity]];
export function gruposMargem(cards, campo) {
  const g = [...FAIXAS_PESQ.map(([chave, titulo]) => ({ chave, titulo, cards: [] })), { chave: 'sem', titulo: 'Sem conta (falta o preço de venda do card)', cards: [] }];
  for (const c of cards || []) {
    const m = c[campo] == null || c[campo] === '' ? null : Number(c[campo]);
    g[m === null ? 4 : FAIXAS_PESQ.findIndex(f => m >= f[2] - 1e-9)].cards.push(c);
  }
  g.forEach(x => x.cards.sort((a, b) => Number(b[campo]) - Number(a[campo])));
  return g.filter(x => x.cards.length);
}
// Abertos para o Victor: a mesma ordem, com "Prioridade N" no lugar da faixa (o servidor não manda o número da margem).
export function gruposPrioridade(cards) {
  const m = new Map();
  for (const c of cards || []) { const k = c.prioridade || 99; if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, cs]) => ({ chave: String(k), titulo: k === 99 ? 'Sem prioridade' : `Prioridade ${k}`,
    cards: cs.sort((a, b) => (a.ordem || 1e9) - (b.ordem || 1e9)) }));
}

// PDF da análise da pesquisa (13/12): botão só para o admin; o servidor nem manda o pdf_id ao Victor (margem e preço de venda).
export const pdfAnalise = (c, perfil) => perfil === 'admin' && c && /^[A-Za-z0-9_-]{1,100}$/.test(String(c.pdf_id || '')) ? c.pdf_id : null;
// Simulação padrão da renegociação (operador 14/12, relógio KP-1028; só admin): a venda fica no preço do NOSSO anúncio
// (custo_ideal_preco ou o do card) e o custo cai do analisado para as metas — primeiro 10% (custo_max), depois 20% (custo_ideal).
// Mesma conta do margemConta_ do servidor e do simulacao_renegociacao do margem.py. O Victor não recebe preço de venda: [].
export function simulacaoRenegociacao(c) {
  if (!c) return [];
  const pv = Number(c.custo_ideal_preco || c.preco_venda), cp = Number(c.comissao_pct);
  if (!(pv > 0) || c.comissao_pct == null || c.comissao_pct === '' || !(cp >= 0)) return [];
  const imp = c.imposto_pct == null || c.imposto_pct === '' ? 0.04 : Number(c.imposto_pct), tf = Number(c.taxa_fixa) || 0;
  const fr = Number(c.custo_ideal_frete != null && c.custo_ideal_frete !== '' ? c.custo_ideal_frete : c.frete) || 0;
  return [[10, c.custo_max], [20, c.custo_ideal]].filter(([, k]) => Number(k) > 0).map(([meta, k]) => {
    const custo = Number(k), comissao = r2(pv * cp), imposto = r2(pv * imp), lucro = r2(pv - custo - comissao - tf - fr - imposto);
    return { meta, preco_venda: pv, custo, imposto_rs: imposto, comissao_rs: comissao, taxa_fixa: tf, frete: fr, lucro_rs: lucro, margem_pct: Math.round(lucro / pv * 1000) / 10 };
  });
}
