// 🛵 Motoboys (operador 14/12): campo da Entrega Direta (Shopee Entrega Direta/Rápida e ML Flex — Falcão Flex).
// O Mac junta o status de cada pedido das leituras que já existem (robô das devoluções 15h/21h45, exportações, faturas,
// planilha dos motoboys, chamados) em apps/shopee-posvenda/posvenda/motoboys.py e manda junto com os robôs
// (`dados.robos.motoboys`). Falha seguida de entregue tira a marca, mas fica na linha do tempo. Só admin.

export const FILTROS_MOTOBOY = [
  ['falha', '❌ Falhou na entrega'], ['em_rota', '🛵 Saiu e não consta entregue'], ['devolvido', '↩️ Devolução ou reembolso na loja'],
  ['nao_saiu', '🚫 Não saiu: a conferir'], ['pacote_a_voltar', '📦 Aguardando motoboy devolver o pacote'], ['evidencia', '📸 Foto da entrega pedida'],
  ['desconto', '💸 Desconto: falta descontar, descontado ou creditado'], ['falhou_antes', '✅ Falhou e depois entregue'],
  ['historico', '🗄️ Histórico (antes do corte)'], ['todos', 'Todos'],
];
export const ROTULO_MOTOBOY = { em_rota: 'saiu', entregue: 'entregue', falha: 'falhou na entrega', devolvido: 'devolvido', nao_saiu: 'não saiu' };
const LOJA = { shopee: 'Shopee', mercadolivre: 'Mercado Livre' };

export const pedidosMotoboy = m => ((m && m.pedidos) || []);
export function contarMotoboys(m) {
  const c = { ...((m && m.contagem) || {}) };
  c.todos = pedidosMotoboy(m).length;
  return c;
}
// `busca`: parte do nº do pedido ou do rastreio (sem diferença de maiúscula)
export function filtrarMotoboys(m, filtro = 'falha', busca = '') {
  const b = String(busca || '').trim().toUpperCase();
  return pedidosMotoboy(m).filter(p => (filtro === 'todos' || (p.filtros || []).includes(filtro))
    && (!b || String(p.pedido).toUpperCase().includes(b) || String(p.rastreio || '').toUpperCase().includes(b)));
}
export const tituloMotoboy = p => `${p.pedido} · ${LOJA[p.p] || p.p}${p.rastreio ? ` · ${p.rastreio}` : ''}`;
// A marca do pedido (o que pede olhar agora); sem marca, o status de agora
// (29/12) linha encerrada na planilha principal ("Não cobrar dos motoboys") vem sem marca: mostra a situação dela, sem vermelho.
// Devolvido: o Mac manda o texto verdadeiro em `rotulo` (reembolsado sem devolver o produto não é "entregue e depois devolvido").
export const situacaoMotoboy = p => p.marca || p.situacao || (p.status ? `${(p.status === 'devolvido' && p.rotulo) || ROTULO_MOTOBOY[p.status] || p.status}${p.desde ? ` em ${p.desde.slice(8, 10)}/${p.desde.slice(5, 7)}` : ''}` : 'sem leitura');
// O que não coube na tela aparece contado; linha aberta da planilha principal entra sempre.
export function foraDoPainel(m) {
  const n = (m && m.fora) || 0;
  if (!n) return '';
  const nomes = Object.fromEntries(FILTROS_MOTOBOY), por = Object.entries(m.fora_por_filtro || {}).map(([k, v]) => `${v} em "${(nomes[k] || k).replace(/^\S+ /, '')}"`);
  return `${n} pedido(s) não couberam nesta tela${por.length ? ` (${por.join(', ')})` : ''}. São os mais antigos; nenhum com linha aberta na planilha principal ficou de fora.`
    .replace('nenhum com linha aberta na planilha principal ficou de fora', (m.fora_abertas || []).length ? `com linha aberta de fora: ${m.fora_abertas.join(', ')}` : 'nenhum com linha aberta na planilha principal ficou de fora');
}
// Linha do tempo, o mais novo em cima: "09/12 · falhou na entrega · texto" (nota sem status: só o texto)
export const linhaTempoMotoboy = p => (p.hist || []).map(([dia, st, txt]) => [dia, st ? ROTULO_MOTOBOY[st] || st : '', txt].filter(Boolean).join(' · '));
// Operador 14/12 (noite): o painel é índice; a cobrança é pela devolução lacrada e pelos Chamados de lacradas (lado motoboys).
// "Pacote a voltar" conta as mesmas lacradas; as de antes do corte (antes das tratativas com a Yasmin) ficam no Histórico.
const dm = d => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : '');
export function conciliacaoLacradas(m) {
  const l = m && m.lacradas;
  if (!l) return '';
  const fora = l.fora_da_lacrada || [];
  return `Pacote a voltar = devoluções lacradas dos motoboys (página do Renato e Chamados de lacradas): ${l.motoboys} = ${l.abertas} abertas aqui + ${l.antes_do_corte} de antes de ${dm(m.corte)} (filtro Histórico).`
    + (fora.length ? ` ⚠️ ${fora.length} pacote(s) a voltar fora da devolução lacrada: ${fora.join(', ')}.` : '');
}
export const avisoLacrada = p => (p.fora_lacrada ? '⚠️ fora da devolução lacrada do Renato e dos Chamados de lacradas (motoboys)'
  : p.na_lacrada ? '📦 na devolução lacrada (motoboys)' : '');
