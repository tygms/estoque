// Regras da tela do Renato (design 03/12). Puro: testado com node --test.
// Riscos que o comprador não citou também viram prova (operador 04/12): carcaça, partes metálicas, borrachas.
const ARRANHOES = { id: 'arranhoes', texto: 'Tem riscos ou arranhões (carcaça, metal ou borrachas gastas)?' };
const PERGUNTAS = {
  defeito: [{ id: 'funciona', texto: 'O produto liga e funciona?' }, { id: 'mau_uso', texto: 'Tem sinal de queda ou mau uso?' }, ARRANHOES],
  errado: [{ id: 'variante', texto: 'É a mesma variação do pedido (cor e modelo)?' }],
  faltando: [{ id: 'vazio', texto: 'O pacote veio vazio?' }, { id: 'caixa_original', texto: 'Voltou com a caixa do produto?' }, ARRANHOES],
  avariado: [{ id: 'caixa_envio', texto: 'A caixa de envio está amassada ou rasgada?' }, { id: 'danificado', texto: 'O produto está danificado?' }, ARRANHOES],
  mudou_ideia: [{ id: 'intacto', texto: 'Está intacto, sem uso?' }, { id: 'com_caixa', texto: 'Voltou com a caixa do produto?' }, ARRANHOES],
  // Devolução lacrada (sem abertura; operador 05/12: antes "intacta"): o pacote que nós enviamos e não foi entregue, voltando.
  ida: [{ id: 'chegou', texto: 'O pacote voltou ao galpão?' }],
  extravio: [{ id: 'chamado_aberto', texto: 'Você abriu o chamado na plataforma?' }],
};

// Abas da área Devoluções (junção 05/12).
export const ABAS = [{ id: 'conferir', nome: 'Conferir' },
  { id: 'intactas', nome: 'Devolução lacrada' }, { id: 'extraviadas', nome: 'Extraviadas' }, { id: 'respondidas', nome: 'Respondidas' },
  { id: 'antes', nome: 'Antes da central' }];  // 08/12: expiradas antes da central (achar pela busca; sem prazo)
export function aba(t) { return { ida: 'intactas', extravio: 'extraviadas', respondida: 'respondidas', antes_central: 'antes', fora: 'fora' }[t.faixa] || 'conferir'; }

// Item do estoque no ticket (operador 05/12): item já conhecido → fixo, sem perguntar; família conhecida e variante não
// (Alaxe "aleatória") → só as cores; erro de despacho (grupo "errado") → todos os itens da base + "Outro".
export function modoItem(t) {
  const ops = t.item_opcoes || [];
  if (t.grupo === 'errado') return ops.length ? 'todos' : null;
  if (t.item_id) return 'fixo';
  return ops.length ? 'cores' : null;
}
export const ITEM_OUTRO = 'outro';
export function rotuloItem(nome, modo) {
  if (modo !== 'cores') return nome;
  const v = String(nome).split(' · ')[1];
  return v ? v.replace(/\s*\([^)]*\)\s*$/, '') : nome;
}
export const faltaItem = (t, r) => ['cores', 'todos'].includes(modoItem(t)) && !r.item_id;

// Bolinha de cor no botão do item (variante pelo nome).
const CORES = [['azul claro', '#6fa8dc'], ['verde claro', '#93c47d'], ['preto', '#111'], ['branco', '#fff'], ['azul', '#1f5fbf'],
  ['vermelho', '#c62828'], ['rosa', '#e8789a'], ['verde', '#1b7a3d'], ['amarelo', '#f2c200'], ['roxo', '#6a3d9a'], ['lilás', '#b39ddb'],
  ['lilas', '#b39ddb'], ['cinza', '#888'], ['laranja', '#f57c00'], ['dourado', '#c9a227'], ['prata', '#c0c0c0'], ['marrom', '#6d4c41'],
  ['bege', '#d9c3a0'], ['transparente', '#e8f4fb']];
export function corDaVariante(nome) {
  const n = String(nome || '').toLowerCase();
  const achou = CORES.find(([c]) => new RegExp(`(^|[^a-zà-ú])${c}([^a-zà-ú]|$)`).test(n));
  return achou ? achou[1] : null;
}
export const TIKTOK_CAIXA = 'A política do TikTok não aceita reclamação só de caixa ou plástico de suporte: aprovar o reembolso ou indicar outro motivo real';

// Escrita da ficha (operador 09/12): só muda o que aparece na tela. O que é gravado (ids, peças, opções) continua igual,
// porque o texto da disputa e as respostas antigas usam esses valores.
const FRASES = {
  'carcaça riscada ou desgastada': 'A carcaça está riscada ou desgastada?', 'carcaça riscada ou com desgaste': 'A carcaça está riscada ou desgastada?',
  'carcaça riscada ou arranhada': 'A carcaça está riscada ou arranhada?', 'borrachas das mãos gastas': 'As borrachas das mãos estão gastas?',
  'analógico gasto': 'O analógico está gasto?', 'porta de carregamento com sinal de uso': 'A porta de carregamento tem sinal de uso?',
  'portas de carregamento com mau uso ou quebradas': 'As portas de carregamento têm mau uso ou estão quebradas?',
  'cabo de carregamento com mau uso': 'O cabo de carregamento tem sinal de mau uso?',
  'empunhadura riscada ou desgastada': 'A empunhadura está riscada ou desgastada?', 'sinal de queda ou mau uso': 'Tem sinal de queda ou mau uso?',
  'LED frontal funcionando': 'O LED da frente está funcionando?', 'espumas dos microfones com cortes ou mau uso': 'As espumas dos microfones têm cortes ou mau uso?',
  'ímã quebrado ou riscado': 'Algum ímã está quebrado ou riscado?', 'clipe quebrado ou riscado': 'Algum clipe está quebrado ou riscado?',
  'receptor quebrado ou entortado': 'O receptor está quebrado ou torto?', 'não liga ou não carrega': 'Tem problema para ligar ou carregar?',
  'não conecta no Bluetooth ou o som falha': 'Tem problema no Bluetooth ou no som?', 'luz RGB falhando': 'A luz RGB está falhando?',
  'liga e funciona: microfones': 'Os microfones ligam e funcionam?', 'liga e funciona: receptor': 'O receptor liga e funciona?',
  'liga e funciona: microfone direito': 'O microfone direito liga e funciona?', 'liga e funciona: microfone esquerdo': 'O microfone esquerdo liga e funciona?',
  'liga e funciona: microfone que voltou': 'O microfone que voltou liga e funciona?',
  'liga e funciona: controle': 'O controle liga e funciona?' };
const NOMES_PECA = { 'caixa': 'Caixa do produto', 'receptor USB 2.4 GHz': 'Receptor USB 2,4 GHz', '1 par de grips': 'Par de grips', 'cabo USB': 'Cabo USB',
  'carregador/cabo': 'Carregador ou cabo', '64 bits': '64 bits (pontas)', 'blister': 'Embalagem (blister)', 'entortado': 'Torto' };
export const bonito = x => { const t = String(x || '').trim(); return NOMES_PECA[t] || t.charAt(0).toUpperCase() + t.slice(1); };
const frase = (texto, dica) => (FRASES[texto] || bonito(texto) + '?').replace(/\?$/, (dica ? ` (${dica})` : '') + '?');

// A caixa já está em "O que faltou?": não perguntar de novo (operador 09/12). Resposta antiga continua mostrando.
export const PERGUNTAS_DA_CAIXA = ['com_caixa', 'caixa_original'];
const temCaixa = kit => (kit || []).some(x => /^(caixa|caixa externa|blister|embalagem)$/.test(x));

// Produto com inspeção própria (brain/10_PRODUCTS/INSPECAO.md, 04/12): os itens dela no lugar da pergunta geral de arranhões.
// Microfones (operador 09/12): item `teste` ("liga e funciona" por parte) entra no lugar do "Liga e funciona?" geral, em
// todo motivo. Com a resposta em andamento (r): parte que não voltou, pacote vazio ou produto de outro não são perguntados.
export function perguntas(grupo, inspecao = [], r = {}, kit = []) {
  if ((r.marcacoes || {}).nosso === 'nao') return [];  // não é o nosso: nada mais a conferir
  let base = PERGUNTAS[grupo] || PERGUNTAS.defeito;
  if (temCaixa(kit)) base = base.filter(p => !PERGUNTAS_DA_CAIXA.includes(p.id));
  if (!(inspecao || []).length) return base;
  const m = r.marcacoes || {}, falta = r.faltando || [], temTeste = inspecao.some(i => i.teste);
  // só acessório na lista (cabo) não substitui a pergunta geral de riscos; queda na lista substitui a do motivo (09/12)
  const doProduto = inspecao.some(i => !i.teste && !/^cabo/i.test(i.texto)), comQueda = inspecao.some(i => /^insp_sinal_de_queda/.test(i.id));
  if (falta.some(x => /cabo/i.test(x))) inspecao = inspecao.filter(i => !/^cabo/i.test(i.texto));
  inspecao = inspecao.filter(i => !(falta.includes('2 ímãs') && /^ímã/.test(i.texto)) && !(falta.includes('2 clipes') && /^clipe/.test(i.texto)));
  if (temTeste) {
    base = base.filter(p => p.id !== 'funciona');
    inspecao = m.vazio === 'sim' ? []
      : inspecao.filter(i => !(falta.includes('receptor') && /receptor/.test(i.texto)) && !(falta.includes('2 microfones') && /microfone/.test(i.texto)));
    // Um microfone só voltou (operador 14/12): direito e esquerdo viram uma pergunta, "o microfone que voltou".
    const mics = inspecao.filter(i => i.teste && /^microfone (direito|esquerdo)$/.test(i.parte || ''));
    if (falta.includes('1 microfone') && mics.length === 2)
      inspecao = inspecao.flatMap(i => i === mics[0] ? [{ ...i, id: 'func_microfones', texto: 'liga e funciona: microfone que voltou', parte: 'microfone que voltou' }]
        : i === mics[1] ? [] : [i]);
  }
  // Queda/mau uso por último: o Renato marca depois de olhar cada parte (operador 04/12).
  const fim = comQueda ? [] : base.filter(p => p.id === 'mau_uso');
  // Teste com "Não" abre o formulário do defeito (operador 14/12): o que falhou + observação.
  const testes = inspecao.filter(i => i.teste).map(i => ({ id: i.id, texto: frase(i.texto), defeito: true, opcoes: i.opcoes || [] }));
  const meio = base.filter(p => (p.id !== 'arranhoes' || !doProduto) && p.id !== 'mau_uso');
  return [...meio, ...testes,
    ...inspecao.filter(i => !i.teste).map(i => ({ id: i.id, texto: frase(i.texto, i.dica), inspecao: !i.ok, nome: i.texto, opcoes: i.opcoes || [] })),
    ...fim];
}

// Resposta que abre o detalhe (opções + observação): item da inspeção com "Sim"; teste de funcionamento com "Não".
export const abreDetalhe = (p, v) => !!((p.inspecao && v === 'sim') || (p.defeito && v === 'nao'));

// Peça que vem em par (microfones, clipes, ímãs): faltou → voltou um ou nenhum? Fica em `faltando` como "1 clipe" ou "2 clipes".
export const opcoesPar = item => ({ um: '1 ' + item.replace(/s$/, ''), nenhum: '2 ' + item });
export const entradaFalta = (item, faltando) => (faltando || []).find(x => x === item || x === opcoesPar(item).um || x === opcoesPar(item).nenhum);

// O que vai na resposta: só as perguntas que estão na tela. `funciona` (usado na disputa) = todas as partes ligam.
export function marcacoesFinais(t, r) {
  const m = r.marcacoes || {};
  if (m.nosso === 'nao') return { nosso: 'nao', nosso_obs: (m.nosso_obs || '').trim() };
  if (!(t.inspecao || []).length) return temCaixa(t.kit) ? Object.fromEntries(Object.entries(m).filter(([k]) => !PERGUNTAS_DA_CAIXA.includes(k))) : m;
  const out = m.nosso ? { nosso: m.nosso } : {};
  for (const p of perguntas(t.grupo, t.inspecao, r, t.kit)) for (const k of [p.id, ...(abreDetalhe(p, m[p.id]) ? [p.id + '_opc', p.id + '_obs'] : [])]) if (m[k] !== undefined) out[k] = m[k];
  if (t.inspecao.some(i => i.teste) && (PERGUNTAS[t.grupo] || PERGUNTAS.defeito).some(p => p.id === 'funciona')) {
    out.funciona = t.inspecao.filter(i => i.teste).every(i => out[i.id] === 'sim') ? 'sim' : 'nao';
  }
  return out;
}

// Venda com 2+ unidades (operador 09/12): cada unidade tem a sua conferência e o seu destino. `juntar` faz o resumo que a
// disputa e a Central leem: problema em uma vale para o pacote; destinos diferentes = "misto".
export const PACOTE = ['vazio', 'caixa_envio'];  // perguntas do pacote: só no produto 1
// Produto da venda pelo SKU curto + unidades (operador 09/12: a variante importa mais que o título do anúncio). Sem SKU na
// tabela: o título com a variante, marcado para confirmar. Não identificada: o item que já foi escolhido nela.
const comUn = (sku, un) => `${sku} · ${un} ${un > 1 ? 'unidades' : 'unidade'}`;
export function skuDaVenda(t, itens = []) {
  if (t.ni) return t.ni.item_id ? comUn((itens.find(i => i.id === t.ni.item_id) || {}).sku || t.ni.item_nome, Math.max(1, Number(t.ni.quantidade) || 1)) : '';
  if ((t.skus || []).length) return t.skus.map(s => comUn(s.sku, s.un)).join(' + ');
  if ((t.sku_confirmar || {}).sku) return `❓ ${comUn(t.sku_confirmar.sku, t.sku_confirmar.un)} (confirmar)`;
  return '❓ ' + comUn([t.produto, t.variante].filter(Boolean).join(' ') || 'Produto a confirmar', unidadesDe(t));
}
// Respondida sem SKU na tabela (o que o Renato disse): o SKU curto do item da resposta; sem item, o `produto` dela (aplicarSku
// já grava os SKUs; a não identificada juntada também, em `unificar`). Nunca o título do anúncio (operador 17/12).
export const skuDoItem = (itens, id) => (id && ((itens || []).find(i => i.id === id) || {}).sku) || '';
export function skuDaResposta(t, o, itens = []) {
  const nome = o && !o.nao_recebido && o.item_nome ? skuDoItem(itens, o.item_id) || o.produto : '';
  if (!nome) return skuDaVenda(t, itens);
  return `${nome} · ${(o.unidades || []).length || (o.unificado ? Math.max(1, Number(o.quantidade) || 1) : 1)} un.`;
}
// Sem SKU na tabela (operador 09/12): o Renato confirma a sugestão ou diz o que voltou (um ou mais produtos, com as unidades; "Outro" =
// escreve o modelo); só então abre a ficha de cada peça. `lista` = [{ item_id, un, modelo, sug }]. Sugestão confirmada (`sug`) vai direto
// ao estoque; o que ele escolheu vai sem item: vira pendência do admin na Central (app do estoque) e não mexe no saldo até lá.
export const faltaSku = t => !!t.sku_confirmar && !t.sku_ok;
export function faltaNaLista(lista) {
  for (const x of lista || []) {
    if (!x.item_id) return 'Escolha o produto.';
    if (x.item_id === ITEM_OUTRO && !(x.modelo || '').trim()) return 'Escreva o modelo do produto.';
    if (!/^\d+$/.test(String(x.un ?? '').trim()) || Number(x.un) < 1) return 'Coloque quantas unidades são.';
  }
  if (!(lista || []).length) return 'Escolha o produto.';
  return lista.reduce((a, x) => a + Number(x.un), 0) > 10 ? 'No máximo 10 unidades.' : '';
}
export function aplicarSku(t, lista, itens = []) {
  t = t.sku_base || t;  // trocar de produto parte sempre do ticket original
  if (!t.sku_confirmar || faltaNaLista(lista)) return t;
  const pecas = [], skus = [];
  for (const x of lista) {
    const un = Number(x.un), outro = x.item_id === ITEM_OUTRO, it = itens.find(i => i.id === x.item_id) || {};
    const sku = outro ? x.modelo.trim().slice(0, 60) : it.sku || it.nome || x.item_id, nome = outro ? 'Outro: ' + sku : it.nome || sku;
    const ficha = outro ? { kit: [], kit_pares: [], inspecao: [] } : (t.sku_fichas || {})[x.item_id] || {};
    skus.push({ sku, un });
    for (let i = 0; i < un; i++) pecas.push({ ...ficha, item_id: x.sug ? x.item_id : '', item_nome: x.sug ? nome : `Renato disse: ${nome}`, item_opcoes: [],
      rotulo: un > 1 ? `${sku} · ${'ABCDEFGHIJ'[i]}` : sku });
  }
  const { rotulo, ...p1 } = pecas[0];
  return { ...t, ...p1, sku_ok: true, sku_base: t, pendencia: lista.some(x => !x.sug), titulo: [t.produto, t.variante].filter(Boolean).join(' '),
    produto: skus.map(s => s.sku).join(' + '), variante: '', quantidade: 1, skus, unidades: pecas.length, ...(pecas.length > 1 ? { produtos: pecas } : {}) };
}
export const unidadesDe = t => Math.min(10, Math.max(1, Number(t.unidades) || 1));
export function juntar(us) {
  const vieram = us.filter(u => u.voltou !== 'nao'), m = {};
  for (const u of vieram) for (const [k, v] of Object.entries(u.marcacoes || {})) {
    if (k.endsWith('_opc')) m[k] = [...new Set([...(m[k] || []), ...v])];
    else if (k.endsWith('_obs')) { if (v || m[k]) m[k] = [m[k], v].filter(Boolean).join('; '); }
    else if (m[k] === undefined) m[k] = v;
    else if (m[k] !== v) m[k] = /^(funciona|func_|ok_|nosso|variante|intacto|com_caixa|caixa_original)/.test(k) ? 'nao' : 'sim';
  }
  const n = us.length - vieram.length, destinos = [...new Set(vieram.map(u => u.estoque).filter(Boolean))];
  return { marcacoes: m, faltando: [...new Set([...vieram.flatMap(u => u.faltando || []), ...(n ? [`${n} unidade${n > 1 ? 's' : ''}`] : [])])],
    outro: vieram.map(u => u.outro).filter(Boolean).join('; '), estoque: destinos.length > 1 ? 'misto' : destinos[0] || '',
    observacao: us.map((u, i) => u.observacao ? `Produto ${i + 1}: ${u.observacao}` : '').filter(Boolean).join(' | ') };
}
// Produto i da venda (operador 09/12): venda com itens diferentes traz `produtos`, cada um com peças, perguntas e item próprios.
export const produtoDe = (t, i) => (t.produtos || [])[i] ? { ...t, ...t.produtos[i] } : t;
export const rotuloProduto = (t, i) => (t.produtos || [])[i] ? t.produtos[i].rotulo : `Produto ${i + 1}`;
// Confere cada unidade; o aviso diz qual produto.
export function podeEnviarTodas(t, resumo, us) {
  if (us.length < 2) return podeEnviar(t, { ...resumo, ...us[0] });
  if (us.every(u => u.voltou === 'nao')) return { ok: false, motivo: 'nenhum produto voltou: use "Este pacote NÃO chegou"' };
  for (const [i, u] of us.entries()) {
    if (u.voltou === 'nao') continue;
    const v = podeEnviar(produtoDe(t, i), { ...resumo, ...u });
    if (!v.ok) return { ok: false, motivo: `${rotuloProduto(t, i)}: ${v.motivo}` };
  }
  return { ok: true };
}

export function podeEnviar(ticket, r) {
  const nao = motivo => ({ ok: false, motivo });
  if (r.pendentes > 0) return nao('aguarde terminar o envio dos arquivos');
  const m = r.marcacoes || {};
  if (ticket.grupo === 'extravio') {
    if (m.chamado_aberto !== 'sim') return nao(m.chamado_aberto === 'nao' ? 'abra o chamado antes de responder' : 'responda todas as perguntas');
    return (r.observacao || '').trim() ? { ok: true } : nao('escreva o número do chamado');
  }
  if (ticket.grupo === 'ida') {
    if (m.chegou === 'nao') return nao('só responda quando o pacote voltar');  // revisão 05/12: segue na aba
    if (m.chegou !== 'sim') return nao('responda todas as perguntas');
    if (!['sim', 'nao'].includes(r.estoque)) return nao('marque para onde vai: volta ao estoque ou troca com fornecedor');
    return { ok: true };
  }
  if (ticket.video_obrigatorio && !(r.videos > 0)) return nao('falta enviar: o vídeo do pacote');
  const naoNosso = m.nosso === 'nao';
  if ((r.faltamPadrao || []).length) return nao('falta enviar: ' + r.faltamPadrao.join(', '));
  // Operador 09/12 (261127BXESEBSK): em todo ticket. Não é o nosso → sem estoque e sem troca; basta dizer o que voltou.
  if (!['sim', 'nao'].includes(m.nosso)) return nao('responda se é o nosso produto');
  if (naoNosso) return { ok: true };  // escrever o que voltou é opcional (operador 11/12)
  const par = (ticket.kit_pares || []).find(x => (r.faltando || []).includes(x));
  if (par) return nao('diga quantos voltaram: ' + par);
  if (perguntas(ticket.grupo, ticket.inspecao, r, ticket.kit).some(p => !['sim', 'nao'].includes((r.marcacoes || {})[p.id]))) return nao('responda todas as perguntas');
  const semOpcao = perguntas(ticket.grupo, ticket.inspecao, r, ticket.kit).find(p => (p.opcoes || []).length && abreDetalhe(p, (r.marcacoes || {})[p.id])
    && !((r.marcacoes || {})[p.id + '_opc'] || []).length);
  if (semOpcao) return nao('marque pelo menos uma opção em: ' + semOpcao.texto);
  if (!['sim', 'nao'].includes(r.estoque)) return nao('marque para onde vai: volta ao estoque ou troca com fornecedor');
  const falta = (r.faltando || []).map(x => x.toLowerCase());
  // caixa e plástico interno andam juntos (operador 03/12): faltar só isso no TikTok não vale reclamação
  const resto = falta.filter(x => !['caixa', 'plástico interno', 'plastico interno'].includes(x));
  if (ticket.plataforma === 'tiktok' && falta.length && !resto.length && !(r.outro || '').trim()) return nao(TIKTOK_CAIXA);
  return { ok: true };
}

// Provas do Renato (operador 11/12). Shopee (operador 14/12): 3 por disputa, uma em cada campo guiado (vídeo do pacote, problema
// mais grave, problema menor); a 4ª ("mais uma") só no Mercado Livre e no TikTok, até serem mapeados.
const PROVAS = ['video_abertura', 'foto_close', 'foto_menor', 'foto_extra'];
export const camposDaPlataforma = plataforma => plataforma === 'shopee' ? PROVAS.slice(0, 3) : PROVAS.slice();
// Nova captura na Shopee troca a do campo (uma por campo); nas outras plataformas soma.
export const trocarNoCampo = (arquivos, campo, plataforma) => plataforma === 'shopee' ? (arquivos || []).filter(a => a.campo !== campo) : (arquivos || []).slice();
// O que vai na resposta: só os enviados; na Shopee, só os 3 campos e o mais novo de cada (rascunho antigo podia ter a 4ª).
export function evidenciasQueVao(arquivos, plataforma) {
  const ok = (arquivos || []).filter(a => a.estado === 'ok');
  if (plataforma !== 'shopee') return ok;
  const campos = camposDaPlataforma(plataforma);
  return ok.filter((a, i) => campos.includes(a.campo) && !ok.slice(i + 1).some(b => b.campo === a.campo));
}

const PADRAO = [['foto_close', 'a imagem do problema mais grave']];  // etiqueta e mesa aparecem no vídeo (operador 11/12)

// Arquivos do rascunho → contagem para podeEnviar (só 'ok' conta; 'enviando' bloqueia).
export function resumoArquivos(arquivos) {
  const ok = arquivos.filter(a => a.estado === 'ok');
  return { fotos: ok.filter(a => a.tipo.startsWith('image')).length, videos: ok.filter(a => a.campo === 'video_abertura' && a.tipo.startsWith('video')).length,
    pendentes: arquivos.filter(a => a.estado === 'enviando').length,
    faltamPadrao: PADRAO.filter(([c]) => !ok.some(a => a.campo === c)).map(([, n]) => n) };
}

// Devolução não identificada (operador 09/12): fotos, descrição, produto, quantidade e destino são obrigatórios.
export function faltaNaNi(n, temItens) {
  if (n.pendentes > 0) return 'Aguarde terminar o envio das fotos.';
  if (!['foto_caixa', 'foto_produto'].every(c => n.campos.includes(c)) || !n.descricao) return 'Precisa da foto da caixa, da foto do produto e de uma descrição curta.';
  if (temItens && !n.item_id) return 'Escolha qual produto voltou.';
  if (!/^[1-9]\d{0,3}$/.test(String(n.quantidade))) return 'Escreva a quantidade.';
  if (!['sim', 'nao'].includes(n.estoque)) return 'Marque para onde vai: volta ao estoque ou troca com fornecedor.';
  return '';
}

// 📊 Dados (operador 09/12): o Mac manda as linhas; aqui soma e filtra. Prejuízo, compensação e o que voltou seguem o período;
// o que está parado (troca, motoboys, plataformas, clientes) é a foto de agora.
export function periodo(qual, hoje = new Date()) {
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  if (qual === 'semana') { d.setDate(d.getDate() - (d.getDay() + 6) % 7); return [iso(d), iso(hoje)]; }  // segunda
  if (qual === 'mes') { d.setDate(1); return [iso(d), iso(hoje)]; }
  if (qual === 'mes_passado') { const fim = new Date(d.getFullYear(), d.getMonth(), 0); return [iso(new Date(fim.getFullYear(), fim.getMonth(), 1)), iso(fim)]; }
  return ['', ''];
}
// operador 11/12: custo da mercadoria = preço médio das compras do período (ponderado pela quantidade); sem compra no período, o custo da base
export function custoMedio(compras, base, item, ini = '', fim = '') {
  const media = cs => { const q = cs.reduce((a, c) => a + Number(c[2] || 0), 0); return q > 0 ? cs.reduce((a, c) => a + Number(c[2] || 0) * Number(c[3] || 0), 0) / q : null; };
  const todas = (compras || []).filter(c => c[0] === item);
  // sem compra no período: a média de todas (as compras seguem o mesmo padrão; operador 11/12); sem compra nenhuma, a base. Sem arredondar: só o valor final
  return media(todas.filter(([, d]) => (!ini || d >= ini) && (!fim || d <= fim))) ?? media(todas) ?? (base || {})[item] ?? null;
}
const r2 = v => Math.round(v * 100) / 100;
function comCusto(l, cm) {  // refaz o valor da linha com o custo médio do período
  if ((l.card === 'estoque' || l.card === 'troca') && l.custo && cm != null) return { ...l, valor: r2(l.unidades * cm) };
  if ((l.card === 'prejuizo' || l.card === 'antes_triagem') && l.custo && cm != null)  // reembolso sem devolução: custo das unidades − o que ficou na conta
    return { ...l, valor: r2(Math.max(0, l.unidades * cm - (l.recebido || 0))), mercadoriaCusto: r2(l.unidades * cm),
      resultado: r2((l.recebido || 0) - l.unidades * cm - (l.taxa || 0) - (l.taxa_venda || 0)) };
  if (l.card === 'compensacao' && l.venda != null) {
    // dinheiro = lucro (venda − mercadoria) + frete; a mercadoria paga vira estoque (Compensação do Flex)
    const mercadoria = l.venda > 0 && l.item && cm != null ? r2(l.unidades * cm) : 0;
    const lucro = r2(l.venda - mercadoria);  // pagou abaixo do custo: venda compensada negativa (operador 11/12: é o certo)
    return { ...l, lucro, mercadoria, valor: r2(lucro + (l.frete || 0)) };
  }
  if (l.card === 'compensacao') return { ...l, lucro: r2(l.valor || 0), mercadoria: 0 };
  return l;
}
// Prejuízo absorvido Flex (operador 14/12): pedido enviado pelo Flex (Entrega Direta), entregue e devolvido — o frete pago que não rendeu.
// Só um recorte: o financeiro já lança o gasto total do Flex no mês, então não soma no prejuízo absorvido nem no resultado. O "a receber
// dos motoboys" (compensações, ativos em trânsito, fretes a creditar da fatura) vai junto só como evidência, sem abater.
function segunda(d) { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toISOString().slice(0, 10); }
function flexNaoRendeu(linhas, noPeriodo, soma) {
  const ls = linhas.filter(l => l.card === 'flex' && noPeriodo(l)), meses = {};
  for (const l of ls) { const m = String(l.data || '').slice(0, 7) || 'sem data', s = l.data ? segunda(l.data) : 'sem data';
    const g = meses[m] = meses[m] || { mes: m, linhas: [], semanas: {} }; g.linhas.push(l); (g.semanas[s] = g.semanas[s] || { ini: s, linhas: [] }).linhas.push(l); }
  const ord = (a, b) => String(b).localeCompare(String(a));
  // operador 14/12: só compensações de crédito e fretes a creditar (frete pago na fatura de pedido que não saiu); os ativos em trânsito
  // ficam mais abaixo no painel. Um pedido num lugar só: a compensação vence; o mesmo pedido não repete.
  const k = l => (l.loja || '') + ':' + l.pedido, vistos = new Set();
  const unico = ls => ls.filter(l => !vistos.has(k(l)) && vistos.add(k(l)));
  const grupo = g => ({ linhas: g, total: soma(g) });
  const compensacoes = grupo(unico(linhas.filter(l => l.card === 'compensacao' && l.origem === 'motoboys')));
  const fretes = grupo(unico(linhas.filter(l => l.card === 'flex_frete')));
  const aReceber = { compensacoes, fretes, total: Math.round((compensacoes.total + fretes.total) * 100) / 100 };
  return { linhas: ls, total: soma(ls), aReceber,
    meses: Object.keys(meses).sort(ord).map(k => ({ mes: k, linhas: meses[k].linhas, total: soma(meses[k].linhas),
      semanas: Object.keys(meses[k].semanas).sort(ord).map(w => ({ ini: w, linhas: meses[k].semanas[w].linhas, total: soma(meses[k].semanas[w].linhas) })) })) };
}
export function resumoPainel(linhas, ini = '', fim = '', compras = [], base = {}) {
  linhas = linhas.map(l => comCusto(l, l.item ? custoMedio(compras, base, l.item, ini, fim) : null));
  const noPeriodo = l => (!ini || (l.data && l.data >= ini)) && (!fim || !l.data || l.data <= fim);
  const soma = (ls, k = 'valor') => Math.round(ls.reduce((a, l) => a + (Number(l[k]) || 0), 0) * 100) / 100;
  const card = (nome, filtra) => { const ls = linhas.filter(l => l.card === nome && (!filtra || noPeriodo(l)));
    return { linhas: ls, total: soma(ls), pecas: ls.reduce((a, l) => a + (l.qtd || 1), 0), semValor: ls.filter(l => l.valor == null).length }; };
  const p = card('prejuizo', true), c = card('compensacao', true);
  Object.assign(p, { produto: p.total, taxa: soma(p.linhas, 'taxa'), taxaVenda: soma(p.linhas, 'taxa_venda') });
  p.total = Math.round((p.produto + p.taxa + p.taxaVenda) * 100) / 100;
  p.frete = soma(p.linhas, 'frete');  // operador 11/12: o prejuízo da devolução mostra o frete e as taxas separados
  p.taxas = Math.round((p.taxa + p.taxaVenda - p.frete) * 100) / 100;
  p.porLoja = {};  // operador 11/12: custo de cada plataforma, explícito
  for (const l of p.linhas) { const k = l.loja || 'outra'; p.porLoja[k] = Math.round(((p.porLoja[k] || 0) + (Number(l.valor) || 0) + (Number(l.taxa) || 0) + (Number(l.taxa_venda) || 0)) * 100) / 100; }
  const ok = c.linhas.filter(l => l.confirmado);
  c.confirmadas = ok; c.aReceber = c.linhas.filter(l => !l.confirmado);
  Object.assign(c, { confirmada: soma(ok), aConfirmar: soma(c.linhas.filter(l => !l.confirmado)),
    lucro: soma(ok, 'lucro'), frete: soma(ok, 'frete') });
  const flex = c.linhas.filter(l => l.mercadoria > 0).map(l => ({ ...l, valor: l.mercadoria }));  // voltou depois do desconto: conta nos dois lugares até o estorno
  const compensacaoFlex = { linhas: flex, total: soma(flex), confirmada: soma(flex.filter(l => l.confirmado)) };
  // grupos para a página (operador 11/12): por loja; o que os motoboys pagaram fica num grupo só
  const grupos = (ls, so, chave = l => l.canal || l.loja || 'outra') => { const g = {}; for (const l of ls.filter(so || (() => true))) { const k = chave(l);
    (g[k] = g[k] || { linhas: [], total: 0 }).linhas.push(l); g[k].total = r2(g[k].total + (Number(l.valor) || 0) + (Number(l.taxa) || 0) + (Number(l.taxa_venda) || 0)); } return g; };
  const at = card('antes_triagem', true); at.total = Math.round(at.linhas.reduce((a, l) => a + (Number(l.taxa) || 0) + (Number(l.taxa_venda) || 0), 0) * 100) / 100;
  const semDev = l => l.custo && l.recebido != null;  // reembolso sem devolução: tópico à parte (operador 11/12)
  p.grupos = grupos(p.linhas, null, l => l.loja || 'outra');  // a loja junta tudo; o sem devolução leva etiqueta
  const tot = ls => r2(ls.reduce((a, l) => a + (Number(l.valor) || 0) + (Number(l.taxa) || 0) + (Number(l.taxa_venda) || 0), 0));
  const sd = p.linhas.filter(semDev), sdAntes = at.linhas.filter(semDev).map(l => ({ ...l, antesDaTriagem: true }));
  p.semDevolucao = { linhas: [...sd, ...sdAntes], total: tot(sd), antes: tot(sdAntes) };  // antes da triagem: listado com etiqueta, fora do total
  c.grupos = grupos(c.linhas, l => l.confirmado); compensacaoFlex.grupos = grupos(flex);
  const balanco = Math.round((c.confirmada - p.total) * 100) / 100;  // o que entrou de volta (loja, disputa, motoboys) − o que perdemos
  const estoque = card('estoque', true); estoque.grupos = grupos(estoque.linhas);
  at.linhas = at.linhas.filter(l => !semDev(l)); at.total = r2(at.linhas.reduce((a, l) => a + (Number(l.taxa) || 0) + (Number(l.taxa_venda) || 0), 0));
  const prejuizoFlex = flexNaoRendeu(linhas, noPeriodo, soma);  // 14/12: recorte informativo, fora do prejuízo e do resultado
  const fx = Object.fromEntries(linhas.filter(l => l.card === 'flex').map(l => [l.loja + ':' + l.pedido, l.valor]));
  for (const ls of [p.linhas, at.linhas, estoque.linhas]) ls.forEach(l => { const v = fx[l.loja + ':' + l.pedido]; if (v) l.flexFrete = v; });
  for (const l of card('sem_custo', true).linhas) { const v = fx[l.loja + ':' + l.pedido]; if (v) l.flexFrete = v; }
  return { prejuizo: p, compensacao: c, compensacaoFlex, prejuizoFlex, semCusto: card('sem_custo', true), antesTriagem: at, balanco, estoque, troca: card('troca'), motoboy: card('motoboy'), plataforma: card('plataforma'), cliente: card('cliente') };
}
// Onde está a mercadoria de uma devolução respondida (aba Respondidas).
// De qual pedido é este código? Número do pedido, da devolução ou rastreio (o Mac manda em `codigos`; operador 09/12).
const norma = x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function donoExato(tickets, codigo) {
  const k = norma(codigo);
  return k.length < 8 ? null : tickets.find(t => !/^(ida|extravio):/.test(t.uid) && [t.pedido, ...(t.codigos || [])].some(x => norma(x) === k))
    || tickets.find(t => norma(t.pedido) === k) || null;
}
// Operador 17/12 (Jadlog): "Pedido 639946979" (texto da etiqueta) também acha pelo número de dentro.
export function donoDoCodigo(tickets, codigo) {
  const d = donoExato(tickets, codigo);
  if (d || !PEDIDO_NO_TEXTO.test(String(codigo || ''))) return d;
  for (const c of codigosLidos(codigo)) { const x = donoExato(tickets, c); if (x) return x; }
  return null;
}
// O Renato digita o código do pacote: exato primeiro; senão, quem contém o pedaço digitado (5 letras ou mais).
export function acharPacote(tickets, codigo) {
  const k = norma(codigo), cods = t => [t.pedido, ...(t.codigos || [])].map(norma);
  if (k.length < 5) return [];
  const exato = tickets.filter(t => cods(t).includes(k));
  return (exato.length ? exato : tickets.filter(t => cods(t).some(c => c.includes(k)))).slice(0, 6);
}
// Pendência "Pacote sem pedido" do estoque (11/12): o caso provisório do Mac é NI + data e hora do registro (12 números).
export const codigoNi = n => 'NI' + String(n.em || '').replace(/\D/g, '').slice(0, 12);
export function niDoCaso(lista, caso) {
  const k = String(caso || '').split(':').pop();
  return /^NI\d{12}$/.test(k) ? lista.find(n => codigoNi(n) === k) || null : null;
}
// Operador 17/12: no computador cada card é um link (botão do scroll / Ctrl / Cmd abre em nova aba).
// Ticket: ?t=<uid>; pacote sem pedido: ?pacote=<NI> (o mesmo link da pendência do estoque).
export function linkDoTicket(t) {
  if (!t) return null;
  if (t.ni) { const k = codigoNi(t.ni); return /^NI\d{12}$/.test(k) ? '?pacote=' + encodeURIComponent(k) : null; }
  return t.uid ? '?t=' + encodeURIComponent(t.uid) : null;
}
// Clique que fica na página (como antes): botão esquerdo sem Ctrl/Cmd/Shift/Alt; o resto o navegador abre em nova aba.
export const cliqueSimples = e => !e.defaultPrevented && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
export const uidDaUrl = busca => new URLSearchParams(busca || '').get('t') || null;
// De quem pode ser o pacote sem pedido: mesmo produto, ainda não conferido. Os que o Renato procura vêm primeiro.
export function candidatos(tickets, item, conferido) {
  const peso = t => t.procurar ? 0 : ['urgente', 'nao_localizada'].includes(t.faixa) ? 1 : t.faixa === 'a_caminho' ? 3 : 2;
  return !item ? [] : tickets.filter(t => (t.item_id === item || (t.item_opcoes || []).some(o => o.id === item)) && !conferido(t)).sort((a, b) => peso(a) - peso(b)).slice(0, 8);
}
// Lista enxuta (10/12): as fichas iguais de vários tickets vêm uma vez só em `partes`; aqui voltam para cada ticket.
export function expandir(d) {
  if (!d.partes) return d;
  return { ...d, partes: undefined, tickets: d.tickets.map(({ _p, ...t }) => { for (const k in _p || {}) t[k] = JSON.parse(JSON.stringify(d.partes[_p[k]])); return t; }) };
}
// Um pacote, um registro (operador 09/12): a não identificada que é de um pedido entra na resposta do pedido (destino, descrição,
// fotos) e sai da lista. "Não chegou" deixa de valer; resposta completa do Renato fica, só ganha as fotos.
export function unificar(d) {
  const respostas = { ...d.respostas }, soltas = [];
  for (const n of d.nao_identificadas || []) {
    const t = ['sim', 'nao'].includes(n.estoque) ? donoDoCodigo(d.tickets, n.pedido) || donoDoCodigo(d.tickets, n.rastreio) : null;
    if (!t || /^(ida|extravio):/.test(t.uid)) { soltas.push(n); continue; }
    const o = respostas[t.uid], vale = o && !o.nao_recebido && o.estoque;
    respostas[t.uid] = vale ? { ...o, unificado: n, arquivos: [...(o.arquivos || []), ...(n.arquivos || [])], nomes: [...(o.nomes || []), ...(n.nomes || [])] }
      : { marcacoes: { nosso: 'sim' }, faltando: [], outro: '', estoque: n.estoque, observacao: n.descricao || '', variante: '',
        // operador 17/12: o SKU curto do item escolhido; senão os SKUs da venda; senão vazio (skuDaVenda decide). Nunca o título.
        produto: skuDoItem(d.itens, n.item_id) || (t.skus || []).map(s => s.sku).join(' + '),
        item_id: n.item_id || '', item_nome: n.item_nome || '', quantidade: n.quantidade || 1, arquivos: n.arquivos || [], nomes: n.nomes || [], em: n.em,
        unificado: n, antes: o || null };
  }
  return { ...d, respostas, respondidos: Object.keys(respostas), nao_identificadas: soltas };
}
// Operador 11/12: o pedido mostra que o pacote veio sem ID e foi vinculado, com o rastreio (para conferir no Correio).
export const tagUnificado = o => o && o.unificado ? `🔗 Pacote sem ID vinculado · ${o.unificado.rastreio ? 'rastreio ' + o.unificado.rastreio : 'sem rastreio'}` : '';
// Ordem da tela principal (operador 10/12): urgente, no prazo, procurar de novo, a caminho e, no fim, as vencidas.
export function grupoDaFila(t) {
  if (t.procurar) return 'procurar';
  if (['urgente', 'nao_localizada'].includes(t.faixa)) return 'urgente';
  return t.faixa === 'vencida' ? 'vencida' : 'prazo';
}
// Operador 17/12: Respondidas é só o que o Renato respondeu e decidiu. "Não chegou" de outro (admin, sistema) não conta:
// o pacote fica em Procurar para o Renato seguir procurando. Resposta antiga sem "por" é do Renato.
export const autorDe = o => o ? o.por || 'renato' : '';
export const naoChegouDeOutro = o => !!(o && o.nao_recebido && autorDe(o) !== 'renato');
// Pacote não achado e disputa aberta (operador 09/12): a resposta "não chegou" de antes não vale; volta para ele procurar.
export function contaComoRespondida(t, o) {
  if (!o || naoChegouDeOutro(o)) return false;
  return !(t.procurar && o.nao_recebido && new Date(o.em) < new Date(t.procurar.desde));
}
const NOME_AUTOR = { admin: 'admin', renato: 'Renato' };
export const nomeDoAutor = o => NOME_AUTOR[autorDe(o)] || 'sistema';
export const tagNaoChegouDeOutro = o => naoChegouDeOutro(o) ? `Não chegou (marcado pelo ${nomeDoAutor(o)}) — procurar` : '';
// Ticket que o Mac pôs em Respondidas com o "não chegou" de outro: volta para Procurar (nada some da tela).
export function procurarSeNaoChegouDeOutro(d) {
  const r = d.respostas || {};
  return { ...d, tickets: (d.tickets || []).map(t => t.faixa === 'respondida' && naoChegouDeOutro(r[t.uid])
    ? { ...t, faixa: 'amanha', procurar: t.procurar || { desde: r[t.uid].em } } : t) };
}
export function situacao(o) {
  if (!o || o.nao_recebido) return ['⏳ Não chegou', 'semana'];
  if ((o.marcacoes || {}).nosso === 'nao' && !o.estoque) return ['❌ Prejuízo', 'urgente'];
  return { sim: ['✓ No estoque', 'feito'], nao: ['🔁 Espera troca', 'amanha'], misto: ['✓🔁 Estoque e troca', 'amanha'] }[o.estoque] || ['🔒 Respondida', 'feito'];
}

// Notificação de "chegou" (operador 03/12): o que chegou ontem (a passada das 22h registra); avisa o dia todo e
// expira no dia seguinte, sem acumular.
export function novidade(chegouEm, agora = new Date()) {
  if (!chegouEm) return false;
  const d = new Date(chegouEm), hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const ontem = new Date(hoje); ontem.setDate(hoje.getDate() - 1);
  return !isNaN(d) && d >= ontem && d < hoje;
}

// 'foto_etiqueta_2.jpg' → 'foto_etiqueta' (o backend nomeia <campo>_<n>.<ext>)
export function campoDoNome(nome) { return String(nome).replace(/_\d+\.[a-z0-9]+$/i, ''); }

// Lupa: pedido ou rastreio contém o termo.
export function buscar(lista, termo) {
  const q = String(termo || '').trim().toUpperCase();
  if (!q) return [];
  return lista.filter(t => [t.pedido, t.rastreio, ...(t.codigos || [])].some(x => String(x || '').toUpperCase().includes(q)));
}

// Leitor da busca (operador 10/12): o que a câmera leu → códigos de devolução. CEP, site e pedaço de código não valem.
const RASTREIO = /BR\d{12}[A-Z0-9](?![A-Z0-9])|[A-Z]{2}\d{9}BR|2[6-9](?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[A-Z0-9]{8,9}(?![A-Z0-9])/g;
// Etiqueta da Jadlog (operador 17/12): "Pedido 639946979" é o rastreio da volta do TikTok.
const PEDIDO_NO_TEXTO = /PEDIDO\W{0,3}[A-Z0-9]{9,20}(?![A-Z0-9])/i;
const PEDIDOS_NO_TEXTO = /PEDIDO\W{0,3}([A-Z0-9]{9,20})(?![A-Z0-9])/g;
export function codigosLidos(texto) {
  let t = String(texto || '').trim();
  if (t.startsWith('{')) { try { t = String(JSON.parse(t).id || ''); } catch (e) { return []; } }  // Mercado Livre: {"id":"<envio>"}
  t = t.toUpperCase();
  return [...new Set([...(/^\d{9,20}$/.test(t) ? [t] : []), ...(t.match(RASTREIO) || []), ...[...t.matchAll(PEDIDOS_NO_TEXTO)].map(m => m[1])])];
}
// Código inteiro igual. Mais de um pedido com o mesmo código: devolve todos, quem confere escolhe.
export function acharLido(lista, textos) {
  const cods = [...new Set(textos.flatMap(codigosLidos))];
  for (const t of textos.map(norma)) if (t.length >= 9 && !cods.includes(t)) cods.push(t);
  for (const codigo of cods) {
    const achados = lista.filter(t => [t.pedido, t.rastreio, ...(t.codigos || [])].some(x => norma(x) === codigo));
    if (achados.length) return { codigo, achados };
  }
  // Operador 17/12: QR com vários campos — o texto lido contém um código nosso (9+ letras/números). Só um código achado vale.
  const dentro = new Map();
  for (const t of textos.map(norma)) for (const x of lista) for (const c of [x.pedido, x.rastreio, ...(x.codigos || [])].map(norma))
    if (c.length >= 9 && t.length > c.length && t.includes(c)) (dentro.get(c) || dentro.set(c, new Set()).get(c)).add(x);
  if (dentro.size === 1) { const [[codigo, xs]] = dentro; return { codigo, achados: [...xs] }; }
  return { codigo: textos.flatMap(codigosLidos)[0] || '', achados: [] };
}
// Etiqueta da Jadlog (operador 17/12): rastreio de 14 números; a barra e o QR trazem "<14 números>$<números>" e não o pedido.
export const pareceJadlog = x => /^\d{14}(\$\d+)?$/.test(String(x || '').trim());
// Não achou a etiqueta (operador 17/12): o Renato diz a transportadora e vê um exemplo de onde está o número.
export const TRANSPORTADORAS = [
  { id: 'imile', nome: 'iMile', imagem: 'exemplos/imile-inteira.jpg', texto: 'Escreva aqui o número desta parte da etiqueta. Pode escrever só os números.' },
  { id: 'jadlog', nome: 'Jadlog', imagem: 'exemplos/jadlog-inteira.jpg', texto: 'Escreva aqui o número desta parte da etiqueta. Pode escrever só os números.' },
  { id: 'nenhuma', nome: 'Nenhuma dessas', imagem: '', texto: '', pular: true },
];
export const transportadora = id => TRANSPORTADORAS.find(t => t.id === id) || null;
// Número digitado da etiqueta: acha como o leitor (pedido, rastreio, códigos); senão, um número inteiro dentro de um código
// ("3320162435620" acha "Ref. 3320162435620-Return"). Pedaço de número não vale.
export function acharPeloNumero(lista, numero) {
  const n = String(numero || '').trim();
  if (!n) return [];
  const r = acharLido(lista, [n]).achados;
  if (r.length || !/^\d{9,20}$/.test(n)) return r;
  return lista.filter(t => [t.pedido, t.rastreio, ...(t.codigos || [])].some(x => (String(x || '').match(/\d+/g) || []).includes(n))).slice(0, 6);
}
// Busca na hora (operador 17/12): o backend acha o pedido no índice do Mac ({plataforma, pedido, codigo}). Sem esperar o ciclo.
const LOJA = { shopee: 'Shopee', tiktok: 'TikTok', mercadolivre: 'Mercado Livre', kwai: 'Kwai' };
// Operador 17/12: o índice traz o produto do pedido quando é certo; só vale item da base (o formulário o deixa marcado).
export function produtoDoAchado(a, itens = []) {
  const i = a && a.item_id ? (itens || []).find(x => x.id === a.item_id) : null;
  // operador 17/12: o nome é o SKU curto do item (dados.itens); o `n` do índice só se a base não tiver o SKU
  return i ? { item_id: i.id, nome: i.sku || a.item_nome || i.nome || i.id, quantidade: Math.max(1, Math.floor(Number(a.quantidade) || 1)) } : null;
}
export const rotuloAchado = (a, itens = []) => {
  const p = produtoDoAchado(a, itens) || (a.item_nome ? { nome: a.item_nome, quantidade: Math.max(1, Math.floor(Number(a.quantidade) || 1)) } : null);
  return `✓ Encontrado: pedido ${a.pedido} (${LOJA[a.plataforma] || a.plataforma})` + (p ? ` — ${p.nome} · ${p.quantidade} un` : '');
};
// O Renato manteve o produto do pedido ("confere") ou trocou pelo "Não é este produto" ("outro"); sem produto no índice, nada.
export const produtoPedidoNi = (prod, itemId) => !prod ? '' : prod.item_id === itemId ? 'confere' : 'outro';
// O pedido achado já está na lista: abre a conferência dele (o ticket normal antes da lacrada).
export const ticketsDoAchado = (lista, a) => !a ? [] : lista.filter(t => t.plataforma === a.plataforma && norma(t.pedido) === norma(a.pedido))
  .sort((x, y) => /^(ida|extravio):/.test(x.uid) - /^(ida|extravio):/.test(y.uid));
// Pacote sem pedido registrado já ligado ao pedido achado (o backend confere o código no índice).
export const niAchado = (a, produtoPedido = '') => a ? { plataforma: a.plataforma, pedido: a.pedido, achado: true, codigo_achado: a.codigo,
  ...(produtoPedido ? { produto_pedido: produtoPedido } : {}) } : {};
// Câmera do "Chegou pacote" (operador 17/12): leu e não achou → botão "Não acho o pedido"; ~6 s lendo sem achar → em destaque.
// Botão "Não acho o pedido" (operador 17/12): primeiro a câmera tenta ler; o botão só aparece depois do tempo médio (mediana) de uma leitura
// boa neste aparelho + 6 s. Sem medida ainda: 3 s + 6 s. Teto de 20 s.
export const NAO_ACHO_MS = 6000;
export function atrasoNaoAcho(tempos) {
  const t = (tempos || []).filter(x => x > 0).sort((a, b) => a - b);
  const mediana = t.length ? t[Math.floor((t.length - 1) / 2)] : 3000;
  return Math.min(20000, mediana + NAO_ACHO_MS);
}
export const guardarTempo = (tempos, novo, max = 30) => [...(tempos || []), novo].slice(-max);
export const estadoNaoAcho = (desde, agora, atraso = atrasoNaoAcho([])) => !desde ? '' : agora - desde >= atraso ? 'destaque' : '';
// O "Pedido" impresso na etiqueta, digitado pelo Renato, vai junto nos lidos.
export function lidosComPedido(lidos, pedido) {
  const p = String(pedido || '').trim();
  return juntarLidos(lidos, p ? ['Pedido ' + p] : []);
}
// Teste do leitor do admin (operador 17/12): cada área lida soma na lista (barra e depois QR); o mesmo texto e formato não repete.
export function somarLeituras(antes, novos) {
  const out = [...(antes || [])];
  for (const l of novos || []) if (l && !out.some(x => x.texto === l.texto && x.formato === l.formato)) out.push(l);
  return out;
}
// Pacote sem pedido (operador 17/12): tudo o que a câmera leu vai junto, para o Mac achar o pedido por qualquer um. Sem repetir,
// até 10 textos de até 200 letras.
export function juntarLidos(antes, novos) {
  const out = [...(antes || [])];
  for (const x of novos || []) {
    const t = String(x == null ? '' : x).trim().slice(0, 200);
    if (t && !out.includes(t) && out.length < 10) out.push(t);
  }
  return out;
}

// Imagem colada pelo admin (operador 17/12): entre os códigos lidos, o que parece de devolução. Shopee BR…, Correios XX#########BR
// e o da Shopee (26…, 27…) vêm antes; depois iMile (33 + 11 dígitos) e ML (11 dígitos); depois outro número; nada conhecido: o texto como veio.
const PESO = c => /^(BR\d{12}[A-Z0-9]|[A-Z]{2}\d{9}BR|2[6-9](?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[A-Z0-9]{8,9})$/.test(c) ? 4 : /^(33\d{11}|\d{11})$/.test(c) ? 3 : 2;
export function melhorLido(lidos) {
  let melhor = null, peso = 0;
  for (const { texto, formato } of lidos || []) {
    const cods = codigosLidos(texto), bruto = String(texto || '').trim();
    for (const [c, p] of cods.length ? cods.map(c => [c, PESO(c)]) : bruto ? [[bruto, 1]] : []) if (p > peso) { melhor = { codigo: c, formato }; peso = p; }
  }
  return melhor;
}

// Teste do leitor (operador 17/12, 2ª versão): mostra todos os códigos da etiqueta para ver qual traz o pedido.
// lidos: [{ texto, formato, pos? }] (pos = 4 cantos do zxing, já na imagem de verdade). Sem repetir pelo texto (fica o 1º lido);
// o que parece de devolução primeiro, depois de cima para baixo. codigo = o código de devolução de dentro ('' se nenhum).
const caixaDe = pos => {
  const ps = pos ? [pos.topLeft, pos.topRight, pos.bottomRight, pos.bottomLeft].filter(p => p && isFinite(p.x) && isFinite(p.y)) : [];
  if (!ps.length) return null;
  const xs = ps.map(p => p.x), ys = ps.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, l: Math.max(...xs) - x, a: Math.max(...ys) - y };
};
export function listaLidos(lidos) {
  const vistos = new Map();
  for (const { texto, formato, pos } of lidos || []) {
    const t = String(texto || '').trim();
    if (!t || vistos.has(t)) continue;
    const cods = codigosLidos(t), peso = cods.length ? Math.max(...cods.map(PESO)) : 1;
    vistos.set(t, { texto: t, formato, codigo: cods.sort((a, b) => PESO(b) - PESO(a))[0] || '', caixa: caixaDe(pos), peso });
  }
  return [...vistos.values()].sort((a, b) => b.peso - a.peso || (a.caixa ? a.caixa.y : 1e9) - (b.caixa ? b.caixa.y : 1e9))
    .map(({ peso, ...l }) => l);
}
// QR com JSON ({"id":…}): mostra arrumado, uma chave por linha. O resto como veio.
export function textoLido(texto) {
  const t = String(texto == null ? '' : texto).trim();
  if (/^[{[]/.test(t)) { try { return JSON.stringify(JSON.parse(t), null, 2); } catch (e) {} }
  return t;
}
// Toque na imagem mostrada (rect = getBoundingClientRect) → ponto na imagem de verdade (tamanho natural).
export function pontoNaImagem(cx, cy, rect, largura, altura) {
  const lim = (v, max) => Math.min(max, Math.max(0, v));
  return { x: lim((cx - rect.left) * largura / rect.width, largura), y: lim((cy - rect.top) * altura / rect.height, altura) };
}
// Quadrado em volta do toque: 18% do lado menor (entre 120 e 1200 px, nunca maior que a imagem), sem sair da imagem.
// (Operador 17/12: o de 35% pegava a etiqueta quase toda e não lia o código de barras.)
export function recorteNoToque(p, largura, altura, fracao = 0.18) {
  const menor = Math.min(largura, altura), lado = Math.round(Math.min(menor, Math.max(120, Math.min(1200, menor * fracao))));
  const lim = (v, max) => Math.round(Math.min(max - lado, Math.max(0, v - lado / 2)));
  return { x: lim(p.x, largura), y: lim(p.y, altura), lado };
}
// Mexeu o dedo/mouse mais de 12 px na tela: está marcando uma área (não é um toque).
export const foiArrasto = (dx, dy) => Math.hypot(dx, dy) > 12;
// Área marcada arrastando (dois pontos já na imagem de verdade) → { x, y, l, a }. Lado no mínimo 40 px, sem sair da imagem.
export function areaMarcada(p0, p1, largura, altura, minimo = 40) {
  const eixo = (a, b, max) => {
    const m = Math.min(minimo, max); let ini = Math.min(a, b), tam = Math.abs(a - b);
    if (tam < m) { ini -= (m - tam) / 2; tam = m; }
    ini = Math.min(max - tam, Math.max(0, ini));
    return [Math.round(ini), Math.round(tam)];
  };
  const [x, l] = eixo(p0.x, p1.x, largura), [y, a] = eixo(p0.y, p1.y, altura);
  return { x, y, l, a };
}
// Recorte pequeno: aumenta até ~1000 px no lado maior (o leitor não acha barras finas); grande demais: até 2400.
export function escalaDaArea(l, a, alvo = 1000, limite = 2400) {
  const maior = Math.max(l, a);
  return maior > limite ? limite / maior : Math.max(1, alvo / maior);
}
// Giros para ler uma área: reto, em pé (código de barras vertical), de cabeça para baixo e um pouco tortos (foto de lado).
// Primeiro todos na foto como veio; depois todos de novo com contraste (foto com brilho).
const GIROS_AREA = [0, 90, 180, 270, 10, -10, 20, -20, 80, 100, 70, 110];
export const giroDaArea = () => [false, true].flatMap(realce => GIROS_AREA.map(graus => ({ graus, realce })));
// Imagem inteira: [escala, graus]. 90°: código de barras em pé.
export const GIROS_IMAGEM = [[1, 0], [1, 90], [0.5, 0], [2, 0], [1, 15], [1, -15], [1, 45], [1, -45]];
// Contraste para foto com brilho: deixa cinza e estica do mais escuro (1%) ao mais claro (99%) para 0…255. Mexe no próprio RGBA.
export function realcar(d) {
  const n = d.length / 4, cinza = new Uint8ClampedArray(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const g = Math.round(0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]); cinza[i] = g; hist[g]++; }
  let lo = 0, hi = 255, soma = 0;
  for (let g = 0; g < 256; g++) { soma += hist[g]; if (soma > n * 0.01) { lo = g; break; } }
  soma = 0;
  for (let g = 0; g < 256; g++) { soma += hist[g]; if (soma >= n * 0.99) { hi = g; break; } }
  const k = hi > lo ? 255 / (hi - lo) : 1, base = hi > lo ? lo : 0;
  for (let i = 0; i < n; i++) { const v = Math.round((cinza[i] - base) * k); d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; }
  return d;
}
// O que leu na área marcada (lista de listaLidos).
export function textoDaArea(lista) {
  const l = (lista || [])[0];
  if (!l) return 'Nada lido nesta área — tente marcar só o código de barras';
  return 'Neste ponto: ' + l.texto + (l.formato ? ' (' + l.formato + ')' : '');
}
// Ponto lido numa tentativa (imagem aumentada `base` e girada `graus`, tela W×H, imagem desenhada l×a, recorte em ox,oy)
// → ponto na imagem de verdade. É o desenho do leitor ao contrário.
export function pontoDeVolta(p, { base, graus, l, a, W, H, ox = 0, oy = 0 }) {
  const rad = -graus * Math.PI / 180, dx = p.x - W / 2, dy = p.y - H / 2;
  const vx = dx * Math.cos(rad) - dy * Math.sin(rad), vy = dx * Math.sin(rad) + dy * Math.cos(rad);
  return { x: (vx + l / 2) / base + ox, y: (vy + a / 2) / base + oy };
}
// Tocou dentro da caixa de um código da lista: é ele (caixa dentro de caixa: a menor).
export function lidoNoPonto(lista, p) {
  const dentro = (lista || []).filter(l => l.caixa && p.x >= l.caixa.x && p.x <= l.caixa.x + l.caixa.l && p.y >= l.caixa.y && p.y <= l.caixa.y + l.caixa.a);
  return dentro.sort((a, b) => a.caixa.l * a.caixa.a - b.caixa.l * b.caixa.a)[0] || null;
}

// Senha digitada vale 6 horas no aparelho, renovadas a cada uso (operador 04/12).
export const SESSAO_MIN = 360;
export function sessaoValida(desde, agora = Date.now()) {
  return Number(desde) > 0 && agora - Number(desde) < SESSAO_MIN * 60000;
}

// Rótulo do prazo do Renato (04/12: "Para amanhã" aparecia para o que vence hoje).
export function rotuloPrazo(prazo, agora = new Date()) {
  if (!prazo) return '';
  const d = new Date(prazo); if (isNaN(d)) return '';
  const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((dia(d) - dia(agora)) / 864e5), hh = d.toTimeString().slice(0, 5);
  if (n <= 0) return `Hoje até ${hh}`;
  if (n === 1) return `Amanhã até ${hh}`;
  return `Até ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hh}`;
}

// Contador ao vivo até o alvo do ticket (operador 04/12): desce até zerar.
export function falta(alvo, agora = new Date()) {
  if (!alvo) return '';
  const ms = new Date(alvo) - agora; if (isNaN(ms)) return '';
  if (ms <= 0) return 'vencido';
  const min = Math.floor(ms / 60000), d = Math.floor(min / 1440), hh = Math.floor((min % 1440) / 60), mm = min % 60;
  if (d) return `faltam ${d} dia${d > 1 ? 's' : ''} ${hh}h`;
  return hh ? `faltam ${hh}h ${mm}min` : `faltam ${mm}min`;
}
