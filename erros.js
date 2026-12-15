// Painel de erros do sistema (operador 14/12): o Mac grava cada erro ou dificuldade de robô, rodada e agente no registro
// único (apps/shopee-posvenda/posvenda/erros.py) e manda a lista junto com os robôs (`dados.robos.erros_sistema`).
// Erro igual (mesmo sistema + etapa + onde) é UM só, com o contador (×3) e cada vez que aconteceu, o mais novo em cima — o
// mesmo modelo do aviso unificado do sininho (`n` + `itens`). Só admin. O sininho mostra só um contador de erros novos.

export const NOME_SISTEMA = {
  'pos-venda': '💬 Pós-venda', devolucoes: '↩️ Devoluções', pesquisa: '🔎 Pesquisa de mercado', expedicao: '🏷️ Expedição',
  estoque: '📦 Estoque', turbo: '⚡ Turbo', app: '📱 App e Central', agente: '🤖 Agentes',
};
const hora = em => (em ? `${em.slice(8, 10)}/${em.slice(5, 7)} ${em.slice(11, 16)}` : '—');

export const errosAbertos = (lista, resolvidos = new Set()) => (lista || []).filter(e => e && e.status !== 'resolvido' && !resolvidos.has(e.id));
// `vistoEm`: última vez que o admin abriu o painel neste aparelho ('' = nunca)
export const errosNovos = (lista, vistoEm, resolvidos) => errosAbertos(lista, resolvidos).filter(e => !vistoEm || String(e.ultima_vez || '') > vistoEm);

export function porSistema(lista, resolvidos = new Set()) {
  const g = {};
  (lista || []).forEach(e => { (g[e.sistema] = g[e.sistema] || []).push(e); });
  const aberto = e => e.status !== 'resolvido' && !resolvidos.has(e.id);
  return Object.entries(g).map(([sistema, erros]) => ({
    sistema, nome: NOME_SISTEMA[sistema] || sistema, abertos: erros.filter(aberto).length,
    erros: erros.slice().sort((a, b) => (aberto(b) - aberto(a)) || String(b.ultima_vez || '').localeCompare(String(a.ultima_vez || ''))),
  })).sort((a, b) => b.abertos - a.abertos || a.nome.localeCompare(b.nome));
}

export const vezesErro = e => (e && (e.n || e.vezes) > 1 ? `×${e.n || e.vezes}` : '');
export const historicoErro = e => ((e && e.itens) || []).map(i => [hora(i.em), i.item, i.texto].filter(Boolean).join(' · '));
export const ondeErro = e => [e.sistema, e.etapa, e.onde].filter(Boolean).join(' → ');
export const quandoErro = hora;
