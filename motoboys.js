// 🛵 Motoboys (operador 14/12): campo da Entrega Direta (Shopee Entrega Direta/Rápida e ML Flex — Falcão Flex).
// O Mac junta o status de cada pedido das leituras que já existem (robô das devoluções 15h/21h45, exportações, faturas,
// planilha dos motoboys, chamados) em apps/shopee-posvenda/posvenda/motoboys.py e manda junto com os robôs
// (`dados.robos.motoboys`). Falha seguida de entregue tira a marca, mas fica na linha do tempo. Só admin.

export const FILTROS_MOTOBOY = [
  ['falha', '❌ Falhou na entrega'], ['em_rota', '🛵 Saiu e não consta entregue'], ['devolvido', '↩️ Entregue e depois devolvido'],
  ['nao_saiu', '🚫 Não saiu (cobrado)'], ['pacote_a_voltar', '📦 Pacote a voltar'], ['evidencia', '📸 Evidência pedida'],
  ['desconto', '💸 Descontado / creditado'], ['falhou_antes', '✅ Falhou e depois entregue'], ['todos', 'Todos'],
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
export const situacaoMotoboy = p => p.marca || (p.status ? `${ROTULO_MOTOBOY[p.status] || p.status}${p.desde ? ` em ${p.desde.slice(8, 10)}/${p.desde.slice(5, 7)}` : ''}` : 'sem leitura');
// Linha do tempo, o mais novo em cima: "09/12 · falhou na entrega · texto" (nota sem status: só o texto)
export const linhaTempoMotoboy = p => (p.hist || []).map(([dia, st, txt]) => [dia, st ? ROTULO_MOTOBOY[st] || st : '', txt].filter(Boolean).join(' · '));
