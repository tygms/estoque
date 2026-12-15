// Pendências por categoria (operador 14/12): uma linha por categoria com o número; toca → abre a lista; toca de novo → fecha.

// Pacote devolvido (vem do Mac, `pacotes` em apps/shopee-posvenda/posvenda/app_central.py): a categoria sai do tipo + título.
export const CATS_PACOTE = [
  ['lacrada', '📦 Chamados de lacradas: a plataforma diz que voltou e o Renato não achou', p => p.tipo === 'chamado' && /voltou em .* e o Renato não achou/.test(p.titulo)],
  ['extravio', '📦 Extravio que a plataforma não pagou', p => p.tipo === 'chamado' && /extravio/i.test(p.titulo)],
  ['naoachado', '📦 Pacote não achado há 15 dias ou mais (abrir chamado)', p => p.tipo === 'chamado' && /não achado há/.test(p.titulo)],
  ['desfecho', '📦 Desfecho automático: aguardando validação do Renato', p => p.tipo === 'disputa' && /desfecho automático/.test(p.titulo)],
  ['naoretorna', '📦 Produtos que não retornam', p => p.tipo === 'disputa' && /produto que não retorna/.test(p.titulo)],
  ['full', '🚚 Retirada no Full', p => p.tipo === 'disputa' && /retirada no Full/i.test(p.titulo)],
  ['sempedido', '📦 Pacote sem pedido', p => p.tipo === 'sem_pedido'],
];
export function categoriaPacote(p) {
  const c = CATS_PACOTE.find(([, , f]) => f(p || {}));
  return c ? c[0] : 'outros';
}
export const TITULO_PACOTE = { ...Object.fromEntries(CATS_PACOTE.map(([k, t]) => [k, t])), outros: '📦 Outros pacotes devolvidos a resolver' };

// "Pesquisa de mercado — o Victor atualizou": sai da lista quando o admin já tratou o card depois da novidade (validou/aprovou,
// mandou a um filtro, fez pergunta nova ou nota). `nv` = pesquisaNovidade(c).
export function pesquisaTratada(c, nv) {
  if (!c || !nv || !nv.em) return false;
  const depois = em => !!em && String(em) >= String(nv.em);
  if (!nv.pergunta && c.etapa && c.resposta && nv.id === c.resposta.id) return true;  // etapa vale só para a resposta atual
  if (depois(c.situacao_desde) || depois(c.pergunta_desde) || depois(c.nota && c.nota.em)) return true;
  return (c.perguntas_hist || []).some(x => depois(x.em));
}

// Aviso unificado do pedido (operador 14/12; o Mac junta em `unificar_avisos`): contador e a lista de cada notificação.
export const contadorAviso = a => (a && a.n > 1 ? `×${a.n}` : '');
export function historicoAviso(a) {
  const hora = em => (em ? `${em.slice(8, 10)}/${em.slice(5, 7)} ${em.slice(11, 16)}` : '—');
  return ((a && a.n > 1 && a.itens) || []).map(i => `${hora(i.em)} · ${i.codigo ? `#${i.codigo} ` : ''}notificou: ${i.texto}`);
}
