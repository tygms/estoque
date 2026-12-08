// Central de pendências no app (fase 1a, 08/12; desenho docs/superpowers/specs/2026-12-08-central-no-app-design.md).
// A aba de cada caso vem da MESMA lógica da Central antiga (logica.js, cópia de apps/shopee-posvenda/central/src);
// aqui só o que é novo: lista única das 3 lojas por prazo (Resolver agora), Acompanhar, cartão em 3 linhas.
// Funções puras: recebem a lógica (L), os perfis (P) e o "agora" (ISO local).

const DIA_ZERO = '2026-12-04';  // operador 05/12: o que venceu antes é da plataforma, não do Renato
const SEIS_HORAS = 6 * 3600e3, SETE_DIAS = 7 * 86400e3;
const ms = iso => { if (!iso) return null; const t = new Date(String(iso).length === 10 ? iso + 'T23:59:00' : iso).getTime(); return isNaN(t) ? null : t; };
const dois = n => String(n).padStart(2, '0');

function motivoNovo(doc) {
  const v = doc.validacao || {};
  if (doc.etapa === 'aguardando_desfecho' && v.acao_renato === 'nao_tratado' && (v.limite || '') >= DIA_ZERO && !doc.desfecho) return 'Desfecho a decidir';
  if ((doc.registro_entrega || {}).codigo === 'cobrar_posicao') return 'Cobrar posição dos motoboys';
  return null;
}

export function resolverAgora(docs, L, P, agora) {
  const itens = [];
  for (const doc of docs) {
    if (L.abaDoCaso(doc, P[doc.plataforma]) === 'decidir') itens.push({ doc, motivo: 'Decidir', prazo: doc.prazo || null });
    else { const m = motivoNovo(doc); if (m) itens.push({ doc, motivo: m, prazo: doc.prazo || null }); }
  }
  return itens.map((x, i) => ({ ...x, i, p: ms(x.prazo) }))
    .sort((a, b) => (a.p === null) - (b.p === null) || (a.p ?? 0) - (b.p ?? 0) || a.i - b.i)
    .map(({ doc, motivo, prazo }) => ({ doc, motivo, prazo }));
}

export function acompanhar(docs, L, P, agora) {
  const resolver = new Set(resolverAgora(docs, L, P, agora).map(i => i.doc.id));
  const g = { andamento: [], parados: [], conversas: [], renato: [], entrega_direta: [], historico: [] };
  const limite = ms(agora) - SETE_DIAS;
  for (const doc of docs) {
    if (resolver.has(doc.id)) continue;
    const aba = L.abaDoCaso(doc, P[doc.plataforma]);
    if (aba === 'validacao') g.renato.push(doc);
    else if (aba === 'historico') g.historico.push(doc);
    else if (aba === 'entrega_direta' || ehEntregaDireta(doc)) g.entrega_direta.push(doc);
    else {
      const ult = Math.max(...(doc.ultimas || []).map(u => ms(u.em) ?? 0), 0);
      const parado = ult && ult < limite;
      // backtest 08/12: conversa sem pendência parada não é "parado" (fecha sozinha em 30 dias); parado = devolução sem andar
      (!parado ? g.andamento : doc.etapa === 'mensagem' ? g.conversas : g.parados).push(doc);
    }
  }
  return g;
}

// Entrega Direta (backtest 08/12): a marca do caso quase nunca vem; vale também registro na planilha ou chamado à assistente.
const ASSISTENTE = ['ticket_whatsapp', 'anexar_evidencia', 'reanexar_evidencia'];
function ehEntregaDireta(doc) {
  return !!(doc.entrega_direta || doc.registro_entrega || (doc.partes || []).some(p => ASSISTENTE.includes(p.acao_extra)));
}

export function filtrar(itens, loja) { return !loja || loja === 'todas' ? itens : itens.filter(i => (i.doc || i).plataforma === loja); }

export function quando(iso, agora) {
  const t = ms(iso); if (t === null) return null;
  const d = new Date(t), a = new Date(ms(agora));
  const hora = `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  return d.toDateString() === a.toDateString() ? hora : `${dois(d.getDate())}/${dois(d.getMonth() + 1)} ${hora}`;
}

export function contadores(itens, agora) {
  const agoraMs = ms(agora), comPrazo = itens.filter(i => ms(i.prazo) !== null);
  return { para_resolver: itens.length, urgentes: comPrazo.filter(i => ms(i.prazo) - agoraMs < SEIS_HORAS).length,
           proximo: comPrazo.length ? quando(comPrazo[0].prazo, agora) : null };
}

const corta = (t, n = 160) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
export function cartao3(doc) {
  const pend = (doc.partes || []).filter(p => p.estado === 'pendente' || p.estado === 'falhou');
  const tipo = doc.entrega_direta ? 'Entrega Direta' : doc.mediacao ? 'Mediação'
    : pend.some(p => p.tipo === 'D') ? 'Devolução' : pend.some(p => p.tipo === 'A') ? 'Avaliação'
    : /^(chat|pergunta):/.test(String(doc.pedido || '')) ? 'Pré-venda' : 'Pergunta';
  const fala = [...(doc.ultimas || [])].reverse().find(u => u.quem === 'cliente');
  const prop = pend.find(p => p.mensagem);
  return { tipo, cliente: corta(doc.problema || (fala && fala.texto)), proposta: prop ? corta(prop.mensagem) : '' };
}
