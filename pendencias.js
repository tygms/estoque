// Pendências por categoria (operador 14/12): uma linha por categoria com o número; toca → abre a lista; toca de novo → fecha.

// Pacote devolvido (vem do Mac, `pacotes` em apps/shopee-posvenda/posvenda/app_central.py): a categoria sai do tipo + título.
export const CATS_PACOTE = [
  // operador 14/12: toda lacrada que precisa de cobrança (motoboys até o pacote voltar; plataforma com a volta ou 15 dias), em dois tópicos
  // Uma categoria só (operador 14/12: nada de aba "pacotes a resolver" à parte), com filtro motoboys / plataforma / chamados abertos
  ['lacrada', '📦 Chamados de lacradas', p => p.tipo === 'lote' || (p.tipo === 'chamado' && (p.lacrada || /voltou em .* e o Renato não achou|Entrega Direta — o motoboy/.test(p.titulo || '')))],
  ['extravio', '📦 Extravio que a plataforma não pagou', p => p.tipo === 'chamado' && /extravio/i.test(p.titulo)],
  ['naoachado', '📦 Pacote não achado há 15 dias ou mais (abrir chamado)', p => p.tipo === 'chamado' && /não achado há/.test(p.titulo)],
  ['desfecho', '📦 Desfecho automático: aguardando validação do Renato', p => p.tipo === 'disputa' && /desfecho automático/.test(p.titulo)],
  ['naoretorna', '📦 Produtos que não retornam', p => p.tipo === 'disputa' && /produto que não retorna/.test(p.titulo)],
  ['full', '🚚 Retirada no Full', p => p.tipo === 'disputa' && /retirada no Full/i.test(p.titulo)],
  ['sempedido', '📦 Pacote sem pedido', p => p.tipo === 'sem_pedido'],
  // 14/12: produto/folha da esteira de pesquisa parado à espera da decisão do operador (a esteira segue; o Mac manda em `pacotes`)
  ['pesqparada', '🔎 Pesquisa: aguardando sua decisão', p => p.tipo === 'pesquisa'],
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

// Lacradas (operador 14/12): dois tópicos; o lado vem sugerido pelo envio (Entrega Direta/Flex = motoboys; Shopee Express, Turbo e
// coleta do ML = plataforma) e o operador pode trocar no cartão (`escolhidos`: caso → lado).
export const LADOS = {
  motoboys: '🛵 Responsabilidade motoboys — cobrar na fatura (cobrança da Yasmin) até o pacote voltar',
  plataforma: '🏢 Responsabilidade plataforma — chamado na plataforma',
};
export function ladoLacrada(p, escolhidos = {}) {
  if (p && escolhidos[p.caso]) return escolhidos[p.caso];
  if (p && (p.lado === 'motoboys' || p.lado === 'plataforma')) return p.lado;
  return /motoboys|Entrega Direta|Flex/.test((p && p.texto) || '') ? 'motoboys' : 'plataforma';
}
export function topicosLacradas(ls, escolhidos = {}) {
  return ['motoboys', 'plataforma'].map(lado => ({ lado, titulo: LADOS[lado], itens: (ls || []).filter(p => ladoLacrada(p, escolhidos) === lado) }))
    .filter(t => t.itens.length);
}
// Chamado em lote: um número só para os selecionados (M = motoboys, P = plataforma + AAMMDDHHMM); o da plataforma vai junto.
export function idChamado(lado, d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return (lado === 'motoboys' ? 'M' : 'P') + z(d.getFullYear() % 100) + z(d.getMonth() + 1) + z(d.getDate()) + z(d.getHours()) + z(d.getMinutes());
}
export const STATUS_CHAMADO = [['aberto', 'Ainda aberto'], ['voltou', 'Voltou'], ['descontou', 'Descontou'], ['creditou', 'Creditou']];
// Operador 15/12: "Descontou" num chamado dos motoboys pede "Fatura nº" (e, opcional, a data do pagamento); vai como `referencia`.
// Sem número, vale a referência do chamado (o Mac põe "chamado motoboys nº …").
export function referenciaDesconto(fatura, data) {
  const n = String(fatura || '').replace(/\D/g, '').slice(0, 8);
  if (!n) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(data || ''));
  return `fatura ${n}` + (m ? `, pagamento de ${m[3]}/${m[2]}` : '');
}
export function pacoteChamado(chamado, status, referencia) {
  return { acao: 'chamado_status', chamado, status, ...(status === 'descontou' && referencia ? { referencia } : {}) };
}
export function contarChamado(lote) {
  const n = Object.fromEntries(STATUS_CHAMADO.map(([k]) => [k, 0]));
  for (const x of (lote && lote.pedidos) || []) if (x.status in n) n[x.status]++;
  return n;
}
// Filtro dentro de "Chamados de lacradas": todas, por lado, ou só os chamados já abertos (lote) para marcar o que resolveram.
export const FILTROS_LACRADA = [['todas', 'Todas'], ['motoboys', 'Motoboys'], ['plataforma', 'Plataforma'], ['chamados', 'Chamados abertos']];
export function filtrarLacradas(ls, filtro = 'todas', escolhidos = {}) {
  const lotes = (ls || []).filter(p => p.tipo === 'lote'), soltas = (ls || []).filter(p => p.tipo !== 'lote');
  if (filtro === 'chamados') return { lotes, soltas: [] };
  if (filtro === 'motoboys' || filtro === 'plataforma')
    return { lotes: lotes.filter(p => p.lado === filtro), soltas: soltas.filter(p => ladoLacrada(p, escolhidos) === filtro) };
  return { lotes, soltas };
}

// Pesquisa parada (operador 14/12): linhas do cartão. Sai sozinha quando o operador decide ou o produto é retomado.
const brl = n => (n == null || n === '' || !isFinite(Number(n)) ? '' : `R$ ${Number(n).toFixed(2).replace('.', ',')}`);
export function linhasPesquisaParada(p) {
  const x = p || {}, custo = brl(x.custo);
  const forn = [x.fornecedor, x.codigo].filter(Boolean).join(' ') + (custo ? ` · custo ${custo}${x.un_cx ? ` · cx ${x.un_cx}` : ''}` : '');
  return [
    forn && ['Fornecedor', forn],
    x.motivo && ['Motivo da parada', x.motivo],
    (x.referencia || x.margem) && ['Referência e margem', [x.referencia, x.margem && `margem ${x.margem}`].filter(Boolean).join(' · ')],
    x.decidir && ['Decidir', x.decidir],
  ].filter(Boolean);
}
// 15/12 (operador: "não consigo decidir, faltam a informação e os links"): o cartão em tópicos, como as perguntas do chat —
// problema, produto do fornecedor (com a página do PDF), anúncios do ML (link do anúncio e da métrica no Nubimetrics), a busca
// inteira no ML (folha: o ranking no Nubimetrics) e o que decidir. Pendência antiga, sem os campos novos, cai no motivo e no fornecedor.
const PAPEL = { exato: 'par exato', par: 'par exato', par_exato: 'par exato', lider: 'líder', lider_funcao: 'líder da função',
  mesma_funcao: 'mesma função', par_mesma_funcao: 'mesma função', referencia_preco_entrada: 'referência de preço de entrada' };
const papel = s => (s ? PAPEL[s] || String(s).replace(/_/g, ' ') : '');
export function topicosPesquisaParada(p) {
  const x = p || {}, f = x.fornecedor_item, custo = v => (brl(v) ? `custo ${brl(v)}` : '');
  const juntar = (...l) => l.filter(v => v !== '' && v != null && v !== false).join(' · ');
  const produto = x.folha ? null : f
    ? { texto: juntar(f.nome, [f.fornecedor, f.codigo].filter(Boolean).join(' '), custo(f.custo), f.un_cx && `cx ${f.un_cx}`),
        pdf: f.arquivo ? { texto: juntar(f.arquivo, f.pagina && `página ${f.pagina}`), link: f.link_pdf || null } : null }
    : (x.fornecedor || x.codigo || x.custo) ? { texto: juntar([x.fornecedor, x.codigo].filter(Boolean).join(' '), custo(x.custo), x.un_cx && `cx ${x.un_cx}`), pdf: null } : null;
  const anuncios = (x.anuncios || []).map(a => ({
    texto: juntar(a.mlb || (a.rank_pos != null ? `#${a.rank_pos} do ranking` : ''), papel(a.papel), a.vendedor, brl(a.preco),
      a.un_30d != null && a.un_30d !== '' && `${a.un_30d} un em 30 dias`, a.margem && `margem ${a.margem}`),
    titulo: a.titulo || '',
    links: [a.link_ml ? ['Anúncio no ML', a.link_ml] : a.busca_titulo && ['Buscar no ML pelo título', a.busca_titulo],
      a.link_nubi && ['Métrica no Nubimetrics', a.link_nubi]].filter(Boolean),
    caminho: !a.link_nubi && a.caminho_nubi ? `Nubimetrics: ${a.caminho_nubi}` : '',
  }));
  const busca = x.busca_ml && x.busca_ml.link ? [`Todos os anúncios da busca "${x.busca_ml.termo}" no ML`, x.busca_ml.link]
    : x.link_ranking ? ['Ranking da folha no Nubimetrics', x.link_ranking] : null;
  return { problema: x.problema || x.motivo || '', produto, anuncios, busca,
    referencia: juntar(x.referencia, x.margem && `margem ${x.margem}`), decidir: x.decidir || '', opcoes: x.opcoes || [] };
}
