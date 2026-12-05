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

export function bonifUnit(item, preco, cfg) {
  const cb = Number(item?.custo_base) || preco;  // sem custo base: a primeira compra vira o custo base (operador 04/12)
  if (!cb) return { base: 0, extra: 0, un: 0 };
  if (preco > cb) return { base: 0, extra: 0, un: 0 };  // acima do preço base: sem bonificação (operador 04/12)
  const base = r4(cb * cfg.pct_base);
  const extra = r4(cfg.pct_extra * Math.max(0, cb - preco));
  return { base, extra, un: r4(base + extra) };
}

export function bonifCompra(item, qtd, preco, cfg) {
  const u = bonifUnit(item, preco, cfg);
  return { ...u, total: r2(u.un * qtd) };
}

// Saldo por item: última contagem (ou 0) + compras e ajustes com data depois dela.
export function saldos(itens, contagens, compras, ajustes) {
  const ult = {};
  for (const c of contagens) if (!ult[c.item_id] || c.em > ult[c.item_id].em) ult[c.item_id] = c;
  const s = {};
  for (const it of itens) s[it.id] = ult[it.id] ? Number(ult[it.id].qtd) : 0;
  for (const m of [...compras, ...ajustes]) {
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
// Trava (operador 04/12 20h): comprovante anexado E "Finalizar pedido". A prazo: trava ao finalizar (o pagamento vem depois).
export const pedidoTravado = p => !!p.finalizado_em && ((p.comprovantes || []).length > 0 || p.prazo === 'sim');
export function resumoPedido(pedido, compras, itens) {
  const linhas = compras.filter(c => c.pedido_id === pedido.id).map(c => {
    const it = itens[c.item_id];
    return { id: c.id, nome: it ? `${it.produto}${it.variante ? ' · ' + it.variante : ''}` : `Outro: ${c.outro_nome || ''}`,
      qtd: Number(c.qtd), preco: Number(c.preco), valor: r2(Number(c.qtd) * Number(c.preco)), bonif: r2(Number(c.bonif_total || 0)) };
  });
  const soma = k => r2(linhas.reduce((a, l) => a + l[k], 0));
  return { linhas, unidades: linhas.reduce((a, l) => a + l.qtd, 0), valor: soma('valor'), bonif: soma('bonif') };
}
// Só pedido finalizado e com produto (revisão 05/12: pedido abandonado não vira pendência eterna).
export const pedidosAPagar = (pedidos, compras = []) => pedidos.filter(p => p.prazo === 'sim' && !p.pago_em && p.finalizado_em
  && compras.some(c => c.pedido_id === p.id));
export const comprasSemPedido = compras => compras.filter(c => !c.pedido_id);
// Quanto sai no mês (Financeiro): compra/custo parcelado entra 1/n por mês; o resto no mês em que foi lançado.
export function valorNoMes(pedidos, compras, custos, mes) {
  const ped = Object.fromEntries(pedidos.map(p => [p.id, p]));
  let c = 0;
  for (const x of compras) {
    const p = ped[x.pedido_id], v = Number(x.qtd) * Number(x.preco);
    c += p ? parcelaDoMes(v, p.parcelas, mesDe(p.em), mes) : (mesDe(x.em) === mes ? v : 0);
  }
  const k = custos.reduce((a, x) => a + parcelaDoMes(Number(x.valor), x.parcelas, mesDe(x.em), mes), 0);
  return { compras: r2(c), custos: r2(k) };
}
