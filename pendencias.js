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

// Operador 17/12: o aviso do pedido leva botões para o pedido na loja e para a validação do Renato (nova aba). Só endereço
// conhecido (o link vem do Mac, mas não abre nada fora da loja e da página do Renato).
const HOSTS_AVISO = ['seller-br.tiktok.com', 'seller.shopee.com.br', 'vendedores.mercadolivre.com.br', 'www.mercadolivre.com.br', 'tygms.github.io'];
const linkSeguro = u => { try { const x = new URL(u); return x.protocol === 'https:' && HOSTS_AVISO.includes(x.hostname) ? x.href : null; } catch (e) { return null; } };
export function linksAviso(a) {
  const out = [], loja = a && linkSeguro(a.link_loja), ren = a && linkSeguro(a.link_renato);
  if (loja) out.push({ rotulo: `Ir para o ${a.loja || 'pedido'}`, url: loja });
  if (ren) out.push({ rotulo: 'Validação do Renato', url: ren });
  return out;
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
        pdf: f.arquivo ? { texto: juntar(f.arquivo, f.pagina && `página ${f.pagina}`), link: f.link_pdf || null } : null,
        // 15/12: a página (e o recorte do produto) em pasta privada do Drive; a tela abre pelo `baixar` (admin)
        imagem: f.pagina_id || f.recorte_id ? { recorte: f.recorte_id || null, pagina: f.pagina_id || null } : null }
    : (x.fornecedor || x.codigo || x.custo) ? { texto: juntar([x.fornecedor, x.codigo].filter(Boolean).join(' '), custo(x.custo), x.un_cx && `cx ${x.un_cx}`), pdf: null, imagem: null } : null;
  const anuncios = (x.anuncios || []).map(a => ({
    texto: juntar(a.mlb || (a.rank_pos != null ? `#${a.rank_pos} do ranking` : ''), !a.link_ml && 'anúncio não identificado',
      papel(a.papel), a.vendedor, brl(a.preco),
      a.un_30d != null && a.un_30d !== '' && `${a.un_30d} un em 30 dias`, a.margem && `margem ${a.margem}`),
    titulo: a.titulo || '', foto: a.foto || null,  // 15/12: foto de capa ao lado da linha
    // 15/12 (operador): só o link do próprio anúncio; busca pelo título é proibida (não garante o anúncio analisado)
    links: [a.link_ml && ['Anúncio no ML', a.link_ml], a.link_nubi && ['Métrica no Nubimetrics', a.link_nubi]].filter(Boolean),
    caminho: !a.link_nubi && a.caminho_nubi ? `Nubimetrics: ${a.caminho_nubi}` : '',
  }));
  const busca = x.busca_ml && x.busca_ml.link ? [`Todos os anúncios da busca "${x.busca_ml.termo}" no ML`, x.busca_ml.link]
    : x.link_ranking ? ['Ranking da folha no Nubimetrics', x.link_ranking] : null;
  return { problema: x.problema || x.motivo || '', produto, anuncios, busca,
    referencia: juntar(x.referencia, x.margem && `margem ${x.margem}`), decidir: x.decidir || '', opcoes: x.opcoes || [] };
}

// ---------- O que conta (operador 15/12: "81 pendências e eu travo") ----------
// O número das Pendências conta só o que o operador PODE e PRECISA resolver agora. Cada categoria declara aqui, num lugar só,
// o seu tipo; categoria que não está aqui conta (nada some sem querer). Regra também em
// .claude/skills/posvenda-orquestrador/references/devolucoes-renato-pagina.md ("Pendências do operador").
export const TIPOS_PEND = {
  acionavel: 'Acionável agora (conta)',
  agendada: 'Agendada (aparece e conta numa data)',
  automatica: 'Automática (não conta, só informa)',
  informativa: 'Informativa (não conta)',
};
export const DIAS_DESFECHO = 7;  // desfecho automático parado além disso sem a validação do Renato passa a contar
export const ANTES_FECHAMENTO = 2;  // descontos da equipe aparecem 2 dias antes do último dia do mês (fechamento)
export const REGRAS_PEND = {
  perguntas: { tipo: 'acionavel', regra: 'pergunta do admin ao Victor' },
  pesquisa: { tipo: 'acionavel', regra: 'decisão do operador; a decisão tira na hora' },
  descontos: { tipo: 'agendada', regra: `aparece e conta a partir de ${ANTES_FECHAMENTO} dias antes do último dia do mês (fechamento); de mês passado conta já` },
  pagar: { tipo: 'acionavel', regra: 'conhecido: o "visto" tira do número; volta a contar quando muda' },
  atrasados: { tipo: 'acionavel', regra: 'compra que passou da data' },
  trocas: { tipo: 'acionavel', regra: 'troca com fornecedor a resolver' },
  cores: { tipo: 'acionavel', regra: 'cor negativa no estoque' },
  renato: { tipo: 'acionavel', regra: 'devolução do Renato sem item' },
  outros: { tipo: 'acionavel', regra: 'compra "Outro" sem item' },
  'pac-lacrada': { tipo: 'acionavel', regra: 'plataforma conta como 1 item ("tratar com a Shopee/ML num dia"); motoboys é automática (cobrança diária da Yasmin, chamado nº); chamado da plataforma já aberto é informativo' },
  'pac-extravio': { tipo: 'acionavel', regra: 'extravio que a plataforma não pagou' },
  'pac-naoachado': { tipo: 'acionavel', regra: 'pacote não achado há 15 dias: abrir chamado' },
  'pac-desfecho': { tipo: 'informativa', regra: `a plataforma fechou sozinha; falta o Renato validar. Conta só parado há mais de ${DIAS_DESFECHO} dias` },
  'pac-naoretorna': { tipo: 'acionavel', regra: 'falar com a loja; pedido que também é lacrada aparece só nas lacradas' },
  'pac-full': { tipo: 'agendada', regra: 'aparece e conta quando o produto chega ao Full (o ML abre a retirada)' },
  'pac-sempedido': { tipo: 'acionavel', regra: 'pacote sem pedido' },
  'pac-pesqparada': { tipo: 'acionavel', regra: 'decisão do operador na pesquisa; a decisão tira na hora' },
  'pac-outros': { tipo: 'acionavel', regra: 'pacote devolvido sem categoria' },
};
export const regraPend = chave => REGRAS_PEND[chave] || { tipo: 'acionavel', regra: '' };

const dia = s => String(s || '').slice(0, 10);
const dm = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');
const diasEntre = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5);
const somar = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
export const diaFechamento = hoje => new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7), 0)).toISOString().slice(0, 10);
export const inicioDescontos = hoje => somar(diaFechamento(hoje), -ANTES_FECHAMENTO);
const fullPronta = p => !!(p && (p.chegou_full_em || p.prazo_iso || (p.full && Number(p.full.nao_aptas) > 0)));

export function tipoItemPend(chave, item, hoje, escolhidos = {}) {
  const x = item || {};
  if (chave === 'pac-lacrada') {
    if (x.tipo === 'lote') return x.lado === 'motoboys' ? 'automatica' : 'informativa';
    return ladoLacrada(x, escolhidos) === 'motoboys' ? 'automatica' : 'acionavel';
  }
  if (chave === 'pac-desfecho') return x.em && diasEntre(dia(x.em), hoje) > DIAS_DESFECHO ? 'acionavel' : 'informativa';
  if (chave === 'pac-full') return fullPronta(x) ? 'acionavel' : 'agendada';
  if (chave === 'descontos')
    return hoje >= inicioDescontos(hoje) || (x.linhas || []).some(l => dia(l.em).slice(0, 7) < hoje.slice(0, 7)) ? 'acionavel' : 'agendada';
  return regraPend(chave).tipo;
}
// Por que o item ainda não conta (agendada/informativa): a data em que passa a contar.
export function quandoContaPend(chave, item, hoje) {
  const x = item || {};
  if (chave === 'pac-desfecho') return x.em ? `conta a partir de ${dm(somar(dia(x.em), DIAS_DESFECHO + 1))} se o Renato não validar` : '';
  if (chave === 'pac-full') return `aparece quando o produto chegar ao Full (a caminho desde ${dm(dia(x.em))}; o robô confere o Controle de estoque todo dia)`;
  if (chave === 'descontos') return `aparece em ${dm(inicioDescontos(hoje))} (fechamento do mês em ${dm(diaFechamento(hoje))})`;
  return '';
}

// Lacrada dos motoboys: o chamado diário da mensagem da Yasmin (posvenda/yasmin.py `abrir_chamado`) e quantas vezes já cobrou.
export function textoCobranca(p, pacs) {
  const lote = (pacs || []).find(l => l.tipo === 'lote' && l.lado === 'motoboys' && (l.pedidos || []).some(x => x.caso === p.caso && x.status === 'aberto'));
  if (!lote) return 'em cobrança automática — entra no chamado da próxima mensagem da Yasmin';
  const x = lote.pedidos.find(y => y.caso === p.caso), n = Number(x.cobrancas) || 1, ult = (x.cobrado_em || []).slice(-1)[0];
  return `em cobrança automática — chamado nº ${lote.numero || lote.chamado}, cobrado ${n} ${n === 1 ? 'vez' : 'vezes'}`
    + (ult ? ` (${n === 1 ? '' : 'última '}${dm(ult)})` : '');
}
// Pedido que é lacrada (solta ou num chamado) e também "produto que não retorna": fica só nas lacradas.
export function semRepetirLacradas(ps) {
  const lac = new Set();
  for (const p of ps || []) {
    if (p.tipo === 'lote') (p.pedidos || []).forEach(x => lac.add(x.caso));
    else if (categoriaPacote(p) === 'lacrada') lac.add(p.caso);
  }
  return (ps || []).filter(p => !(categoriaPacote(p) === 'naoretorna' && lac.has(p.caso)));
}

// "Visto" por item: id curto (FNV-1a) de categoria + item + o que, mudando, faz voltar a contar. "há N dias" não é mudança.
export function idVisto(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
function assinatura(item) {
  const x = item || {};
  if (x.g) return `g:${x.g.grupo}:${x.g.valor}`;
  if (x.c) return `c:${x.c.id}:${x.c.valor}`;
  if (x.pessoa && x.total != null) return `d:${x.pessoa}:${x.total}`;
  if (x.tipo === 'lote') return `lote:${x.caso}:${(x.pedidos || []).filter(y => y.status === 'aberto').length}`;
  if (x.caso) return `${x.tipo}:${x.caso}`;
  return String(x.id || x.compra_id || x.grupo || JSON.stringify(x));
}
// O que conta da categoria: um item por pendência acionável; as lacradas da plataforma num item só.
export function unidadesPend(chave, itens, hoje, assin = assinatura, escolhidos = {}) {
  const conta = (itens || []).filter(x => tipoItemPend(chave, x, hoje, escolhidos) === 'acionavel');
  if (chave === 'pac-lacrada') {
    if (!conta.length) return [];
    const casos = conta.map(p => p.caso).sort();
    return [{ id: idVisto(`${chave}|${casos.join(',')}`), itens: conta,
      titulo: `🏢 ${conta.length} lacrada${conta.length > 1 ? 's' : ''} da plataforma — tratar com a Shopee/ML num dia` }];
  }
  return conta.map(x => ({ id: idVisto(`${chave}|${assin(x)}`), itens: [x] }));
}
export function contagemPend(cats, vistos, hoje, escolhidos = {}) {
  return (cats || []).map(c => { const contam = unidadesPend(c.chave, c.itens, hoje, c.assin || assinatura, escolhidos);
    const ja = c.jaViu ? c.jaViu(vistos) : () => false;  // 29/12: a pesquisa usa marca de hora
    return { ...c, contam, novas: contam.filter(u => !vistos.has(u.id) && !ja(u.itens[0])) }; });
}
export const totalNovas = cs => (cs || []).reduce((a, c) => a + c.novas.length, 0);
export function rotuloContador(c) {
  if (c.novas.length) return `+${c.novas.length} nova${c.novas.length > 1 ? 's' : ''}`;
  if (c.contam.length) return `${c.contam.length} vista${c.contam.length > 1 ? 's' : ''}`;
  return `${c.itens.length} · não conta`;
}
// Para o Mac (pv_controle aviso_ok, até 200 caracteres): "visto:id1,id2,…"; o Mac devolve em robos.pend_vistos.
export function lotesVisto(ids) {
  const out = []; let cur = [];
  for (const id of ids) {
    if (cur.length && `visto:${[...cur, id].join(',')}`.length > 200) { out.push(`visto:${cur.join(',')}`); cur = []; }
    cur.push(id);
  }
  if (cur.length) out.push(`visto:${cur.join(',')}`);
  return out;
}

// Pesquisa parada (operador 17/12): as opções (a)/(b)/(c) viram botões; "Outro" abre o texto. Salvar manda ao Mac
// "<id>|<letra ou vazio>|<texto>" (pv_controle pesq_decisao) e o cartão sai como respondido.
export const letraOpcao = (o, i) => ((/^\s*\(?([a-d])\)/i.exec(String(o || '')) || [])[1] || 'abcd'[i] || '').toLowerCase();
export function valorDecisao(id, letra, texto) {
  const t = String(texto || '').trim().slice(0, 1500), l = /^[a-d]$/.test(letra || '') ? letra : '';
  return id && (l || t) ? `${id}|${l}|${t}` : null;
}
