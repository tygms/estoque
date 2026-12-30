// Lógica da Central (JS puro, sem dependências). Classic script: define globalThis.Logica.
(function (g) {
  "use strict";

  var SEIS_HORAS = 6 * 3600 * 1000;
  var ATIVOS = ["pendente", "aprovado", "falhou"];
  var ACOES_ASSISTENTE = ["ticket_whatsapp", "anexar_evidencia"];
  // Reabertura com evidência já recebida (operador, 10/11): ticket sem texto, só Anexado / Não anexado a tempo.
  var REANEXAR = "reanexar_evidencia";
  var ENTREGA = { entregue: "Entregue", a_caminho: "A caminho", nao_entregue: "Não entregue" };

  function instante(s, agora) {
    if (s === null || s === undefined || s === "") return null;
    var d = s instanceof Date ? s : new Date(s);
    var t = d.getTime();
    return isNaN(t) ? null : t;
  }
  function agoraMs(agora) {
    var t = instante(agora);
    return t === null ? Date.now() : t;
  }
  function partes(doc) { return (doc && doc.partes) || []; }

  // A decisão gravada só vale se for posterior ao marco da parte: pendente → reaberto_em
  // (reabertura); falhou → decidido_em (a decisão que levou à falha). Sem marco, qualquer uma vale.
  function posterior(dec, marco) {
    var m = instante(marco);
    if (m === null) return true;
    var t = instante(dec.decidido_em);
    return t !== null && t > m;
  }
  // Aprovação vale para o texto que o operador viu: sugestão trocada depois pede aprovação nova.
  function textoMudou(d, parte) {
    if (d.mensagem_aprovada === null || d.mensagem_aprovada === undefined || d.mensagem_editada) return false;
    return d.mensagem_aprovada !== (parte.mensagem || "");
  }
  function decisaoAtual(doc, parte) {
    var d = doc && doc.decisoes && doc.decisoes[parte.uid];
    if (!d) return null;
    if (parte.estado === "pendente") {
      return d.decisao && posterior(d, parte.reaberto_em) && !(d.decisao === "aprovar" && textoMudou(d, parte)) ? d : null;
    }
    if (parte.estado === "falhou") {
      return d.acao_falha && posterior(d, parte.decidido_em) &&
        !(d.acao_falha === "tentar_de_novo" && textoMudou(d, parte)) ? d : null;
    }
    return d.decisao || d.acao_falha ? d : null;
  }
  // Validação sem texto para o cliente é do Renato (inclusive parte migrada sem etapa "validar").
  function ehDoRenato(doc, parte) {
    if (parte.estado !== "pendente" || ehAssistente(parte) || ehReanexar(parte)) return false;
    if (parte.etapa === "validar") return true;
    return (doc.etapa === "validacao" || doc.etapa === "aguardando_desfecho") &&
      (parte.mensagem === null || parte.mensagem === undefined);
  }
  function parteAguarda(doc, parte) {
    if (ehDoRenato(doc, parte)) return false;  // fluxo do Renato
    return (parte.estado === "pendente" || parte.estado === "falhou") && !decisaoAtual(doc, parte);
  }
  // Só caso com mediação aberta (a rodada grava doc.mediacao) pede a escolha.
  function mediacaoAguarda(doc, perfil) {
    return !!(perfil && perfil.tem_mediacao && doc.etapa === "solicitacao" && doc.mediacao &&
      !doc.mediacao_escolha && !doc.mediacao.acao);
  }
  // Pedido de evidência já aprovado (ainda saindo) ou já enviado: quem age é o cliente (operador, 26/10).
  function esperaEvidencia(doc) {
    var e = doc.erro_expedicao;
    if (!e || e.status !== "perguntar" || doc.erro_expedicao_resposta) return false;
    return !!e.aguardando_cliente || partes(doc).some(function (p) {
      return p.estado === "pendente" && !!decisaoAtual(doc, p) && decisaoAtual(doc, p).decisao === "aprovar";
    });
  }
  function erroAguarda(doc) {
    return !!(doc.erro_expedicao && doc.erro_expedicao.status === "perguntar" &&
      !esperaEvidencia(doc) && !doc.erro_expedicao_resposta);
  }
  function decidirPendente(doc, perfil) {
    return partes(doc).some(function (p) { return parteAguarda(doc, p); }) ||
      mediacaoAguarda(doc, perfil) || erroAguarda(doc);
  }

  function abaDoCaso(doc, perfil) {
    if (decidirPendente(doc, perfil)) return "decidir";
    if (doc.entrega_direta && perfil && perfil.tem_entrega_direta && doc.etapa !== "encerrado") return "entrega_direta";
    if (doc.etapa === "validacao" || doc.etapa === "aguardando_desfecho") return "validacao";
    if (doc.etapa === "encerrado") return "historico";
    if (doc.etapa === "mensagem" && esperaEvidencia(doc)) return "historico";
    return "andamento";
  }

  function prazoMs(doc) { return instante(doc.prazo); }
  function urgente(doc, agora) {
    var p = prazoMs(doc);
    return p !== null && p - agoraMs(agora) < SEIS_HORAS;
  }
  function ordenar(docs, agora) {
    return docs.map(function (d, i) { return { d: d, i: i, p: prazoMs(d) }; })
      .sort(function (a, b) {
        if (a.p === null && b.p === null) return a.i - b.i;
        if (a.p === null) return 1;
        if (b.p === null) return -1;
        return a.p - b.p || a.i - b.i;
      }).map(function (x) { return x.d; });
  }

  function dois(n) { return (n < 10 ? "0" : "") + n; }
  function prazoTexto(doc, agora) {
    var p = prazoMs(doc);
    if (p === null) return null;
    var d = new Date(p), a = new Date(agoraMs(agora));
    var hora = dois(d.getHours()) + ":" + dois(d.getMinutes());
    if (d.toDateString() === a.toDateString()) return "vence " + hora;
    return "vence " + dois(d.getDate()) + "/" + dois(d.getMonth() + 1) + " " + hora;
  }
  function esperaTexto(doc, agora) {
    var ts = partes(doc).filter(function (p) { return ATIVOS.indexOf(p.estado) >= 0; })
      .map(function (p) { return instante(p.cliente_aguarda_desde); })
      .filter(function (t) { return t !== null; });
    if (!ts.length) return null;
    var min = Math.max(0, Math.floor((agoraMs(agora) - Math.min.apply(null, ts)) / 60000));
    if (min < 60) return "esperando há " + min + " min";
    return "esperando há " + Math.floor(min / 60) + "h";
  }
  function cabecalho(doc, perfil, agora) {
    var titulo = [];
    if (doc.id) titulo.push(doc.id);
    if (doc.produto_sku) titulo.push(doc.produto_sku);  // pelo SKU do estoque, já com a quantidade (operador 09/12)
    else if (doc.produto) titulo.push(doc.produto);
    if (doc.variante && !doc.produto_sku) titulo.push(doc.variante);
    if (!doc.produto_sku && doc.quantidade !== null && doc.quantidade !== undefined && doc.quantidade !== "") titulo.push(doc.quantidade + " un");
    if (doc.valor !== null && doc.valor !== undefined && doc.valor !== "") titulo.push("R$ " + doc.valor);
    return {
      titulo: titulo.join(" · "),
      entrega: ENTREGA[doc.entrega] || null,
      prazoTexto: prazoTexto(doc, agora),
      esperaTexto: esperaTexto(doc, agora),
    };
  }

  var SELO_ERRO = { confirmado: "Erro de expedição · na planilha", nao: "Não foi erro nosso",
    retirado: "Erro retirado da planilha", perguntar: "Possível erro de expedição · aguardando evidência" };
  function seloErro(doc) {
    var e = doc.erro_expedicao || {};
    if (e.status === "perguntar" && esperaEvidencia(doc)) return "Possível erro de expedição · aguardando evidência do cliente";
    return SELO_ERRO[e.status] || null;
  }
  function seloEntrega(doc) {
    var r = doc.registro_entrega;
    return r && r.status ? "Entrega Direta · na planilha: " + r.status : null;
  }
  // RP-17 (operador, 25/11): cliente voltou com o mesmo motivo já orientado; a parte espera a aprovação.
  function seloReincidente(doc) {
    var p = (doc.partes || []).filter(function (x) { return x.reincidente && (x.estado === "pendente" || x.estado === "aprovado"); })[0];
    return p ? "Reincidente: " + p.reincidente : null;
  }
  function seloReverificar(doc) {
    var r = doc.reverificacao;
    if (!r || !r.em) return null;
    var dm = function (s) { var p = String(s).split("-"); return p[2] + "/" + p[1]; };
    return "Re-verificar em " + dm(r.em) + (r.prazo_postagem ? " · postagem até " + dm(r.prazo_postagem) : "");
  }
  // Chance de resolução da devolução (operador, 17/11): alta = erro do cliente, média = depende da contestação,
  // baixa = erro nosso.
  var CHANCE = { alta: ["alta", "ok"], media: ["média", "warn"], baixa: ["baixa", "crit"] };
  function seloChance(doc) {
    var c = doc.chance_resolucao, n = c && CHANCE[c.nivel];
    if (!n) return null;
    return { texto: "Chance de resolução: " + n[0], classe: n[1],
      dica: [c.motivo, c.acao].filter(Boolean).join(" · ") };
  }
  function semPedido(doc) { return String(doc.pedido || "").indexOf("chat:") === 0; }

  // Nomes das outras plataformas vêm dos perfis (nome_regex/nome_termo).
  function nomesOutrasPlataformas(perfil, perfis) {
    var atual = perfil && perfil.plataforma;
    return Object.keys(perfis || {}).filter(function (k) { return k !== atual; })
      .map(function (k) { return [perfis[k].nome_termo, perfis[k].nome_regex]; });
  }
  // mediacao: texto ao assistente da mediação (não ao comprador) libera os termos do perfil em
  // termos_liberados_mediacao (ML: devolução e reembolso — operador, 12/11).
  function termosProibidos(texto, perfil, perfis, mediacao) {
    texto = texto || "";
    var achados = [];
    var liberados = mediacao ? ((perfil && perfil.termos_liberados_mediacao) || []) : [];
    var lista = ((perfil && perfil.termos) || []).filter(function (t) { return liberados.indexOf(t[0]) < 0; })
      .concat(nomesOutrasPlataformas(perfil, perfis));
    lista.forEach(function (t) {
      var m = new RegExp("\\b(?:" + t[1] + ")\\b", "i").exec(texto);
      if (m) achados.push({ nome: t[0], pos: m.index });
    });
    achados.sort(function (a, b) { return a.pos - b.pos; });
    var vistos = {};
    return achados.map(function (a) { return a.nome; })
      .filter(function (n) { if (vistos[n]) return false; vistos[n] = 1; return true; });
  }

  // Sequência de mensagens: blocos separados por uma linha só com "---" (enviados na ordem).
  function mensagensDoTexto(texto) {
    return String(texto || "").split(/\n[ \t]*-{3,}[ \t]*\n/).map(function (m) { return m.trim(); })
      .filter(function (m) { return m; });
  }

  // Botão "+ Mensagem": fecha o bloco atual e abre o próximo (o limite vale por mensagem).
  function adicionarMensagem(texto) {
    var t = String(texto || "").replace(/\s+$/, "");
    return t ? t + "\n---\n" : "";
  }

  function textoConvite(parte) {
    var c = parte && parte.convite;
    return c && c.produto ? "Convite de Compra — " + c.produto + (c.variante ? " · " + c.variante : "") : null;
  }

  function ehAssistente(parte) { return ACOES_ASSISTENTE.indexOf(parte.acao_extra) >= 0; }
  function ehReanexar(parte) { return !!parte && parte.acao_extra === REANEXAR; }
  // Evidência da Entrega Direta vai com as imagens no card: Aprovar leva imagens + texto à plataforma (operador, 11/11).
  function aceitaImagens(parte) { return parte.tipo !== "A" && parte.acao_extra !== "ticket_whatsapp" && !ehReanexar(parte); }
  // Texto da disputa/evidência da devolução vai à plataforma, não ao comprador (operador, 04/12).
  function textoParaPlataforma(parte) {
    return parte.acao_extra === "devolucao_plataforma" || parte.acao_extra === "devolucao_evidencia";
  }

  function limiteTexto(parte, perfil) {
    if (perfil && textoParaPlataforma(parte)) return perfil.limite_disputa == null ? null : perfil.limite_disputa;
    if (!perfil || ehAssistente(parte) || ehReanexar(parte)) return null;
    if (parte.tipo === "R") return null; // mediação: o limite é só do campo de mensagens
    var v = parte.tipo === "A" ? perfil.limite_publica : perfil.limite_mensagem;
    return v === undefined ? null : v;
  }

  function botoes(doc, parte, perfil) {
    if (parte.estado === "pendente") {
      if (ehReanexar(parte)) return ["anexado", "nao_anexado_a_tempo"];
      if (ehAssistente(parte) || parte.mensagem !== null && parte.mensagem !== undefined) {
        return ["aprovar", "editar", "nao_responder"];
      }
      if (ehDoRenato(doc, parte)) return [];
      return ["escrever", "nao_responder"];
    }
    if (parte.estado === "falhou") return ["tentar_de_novo", "enviado_manual", "arquivar"];
    return [];
  }
  function botoesDoCaso(doc, perfil) {
    var b = [];
    if (mediacaoAguarda(doc, perfil)) b.push("orientar", "proposta", "equipe");
    if (erroAguarda(doc)) b.push("erro_despacho_sim_nao");
    return b;
  }

  function contadores(docs, perfil, agora) {
    var c = { decidir: 0, andamento: 0, validacao: 0, entrega_direta: 0, historico: 0, urgentes: 0 };
    docs.forEach(function (d) {
      if (d.plataforma !== perfil.plataforma) return;
      c[abaDoCaso(d, perfil)] += 1;
      if (d.etapa !== "encerrado" && urgente(d, agora)) c.urgentes += 1;
    });
    return c;
  }

  // Aprovar a orientação (parte R) com a mediação aberta já é escolher "orientar": uma ação só.
  function extraAoAprovar(doc, parte, perfil, quando) {
    if (parte.tipo !== "R" || !mediacaoAguarda(doc, perfil)) return {};
    return { mediacao_escolha: { acao: "orientar", proposta: null, escolhido_em: quando } };
  }
  // Escolher "equipe" fecha as partes R que esperavam decisão (nada sai ao comprador).
  function decisoesDaEquipe(doc) {
    var out = {};
    partes(doc).forEach(function (p) {
      if (p.tipo === "R" && p.estado === "pendente" && parteAguarda(doc, p)) {
        out[p.uid] = { decisao: "sem_acao", nota: "equipe habilita devolução/reembolso" };
      }
    });
    return out;
  }

  // O que a página grava ao aprovar: sempre o texto mostrado; mensagem_editada só quando mudou.
  function decisaoAprovar(base, texto, escrever) {
    var d = { decisao: "aprovar", mensagem_aprovada: texto };
    if (escrever || texto !== base) d.mensagem_editada = texto;
    return d;
  }
  function decisaoFalha(acao, base, texto, imagens) {
    var d = { acao_falha: acao };
    if (acao !== "tentar_de_novo" || texto === null || texto === undefined) return d;
    d.mensagem_aprovada = texto;
    if (texto !== base) d.mensagem_editada = texto;
    if (imagens && imagens.length) d.imagens = imagens.slice();
    return d;
  }

  function podeRedesenhar(estado) {
    estado = estado || {};
    return !(estado.focoEmCampo || estado.textoAlterado);
  }

  // --- Evolução da IA (operador, 30/10): confiança de cada sugestão e o que o operador fez com ela.
  var CONFIANCA = {
    ALTA: { texto: "Confiança alta", classe: "ok", dica: "Segue modelo ou caso já aprovado" },
    MEDIA: { texto: "Confiança média", classe: "warn", dica: "Caso conhecido com algum ponto a conferir" },
    BAIXA: { texto: "Confiança baixa", classe: "crit", dica: "Faltou informação ou o caso foge do padrão" },
    NOVO: { texto: "Caso novo", classe: "info", dica: "Sem precedente na base de soluções" },
  };
  function nivelConfianca(parte) { return String((parte && parte.confianca) || "").toUpperCase(); }
  function seloConfianca(parte) { return CONFIANCA[nivelConfianca(parte)] || null; }
  // Etiqueta do cartão (operador, 30/10): a parte que espera decisão; senão, a mais recente com nota.
  function parteDaConfianca(doc) {
    var comNota = partes(doc).filter(function (p) { return !!seloConfianca(p); });
    var aguarda = comNota.filter(function (p) { return parteAguarda(doc, p); });
    return aguarda[0] || comNota[comNota.length - 1] || null;
  }

  // Parecido = 1 - distância de edição / tamanho do maior texto.
  function similaridade(a, b) {
    if (a === b) return 1;
    var n = a.length, m = b.length;
    if (!n || !m) return 0;
    var ant = new Array(m + 1), cur = new Array(m + 1), i, j;
    for (j = 0; j <= m; j++) ant[j] = j;
    for (i = 1; i <= n; i++) {
      cur[0] = i;
      for (j = 1; j <= m; j++) {
        cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
      }
      var t = ant; ant = cur; cur = t;
    }
    return 1 - ant[m] / Math.max(n, m);
  }
  var AJUSTE_LEVE = 0.85;
  // auto | sem_edicao | ajuste_leve | reescrito | editado (parte antiga, sem a sugestão guardada) | recusado | sem_acao | null
  function desfechoSugestao(parte, dec) {
    if (String((parte && parte.decidido_por) || "").indexOf("auto:") === 0) return "auto";
    if (!dec || !dec.decisao) return null;
    if (dec.decisao === "recusar") return "recusado";
    if (dec.decisao === "sem_acao") return "sem_acao";
    if (dec.decisao !== "aprovar") return null;
    var editada = dec.mensagem_editada;
    var sugerida = parte.mensagem_sugerida;
    if (editada === null || editada === undefined || (sugerida !== undefined && editada.trim() === (sugerida || "").trim())) return "sem_edicao";
    if (sugerida === undefined) return "editado";
    return similaridade((sugerida || "").trim(), editada.trim()) >= AJUSTE_LEVE ? "ajuste_leve" : "reescrito";
  }
  var DESFECHOS = ["sem_edicao", "ajuste_leve", "reescrito", "editado", "recusado", "sem_acao", "auto"];
  function segundaDe(iso) {
    var t = instante(iso);
    if (t === null) return null;
    var d = new Date(t);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    var p2 = function (x) { return (x < 10 ? "0" : "") + x; };
    return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  }
  function contagem() {
    var c = { mensagens: 0 };
    DESFECHOS.forEach(function (k) { c[k] = 0; });
    return c;
  }
  function resumoIA(docs, plataforma) {
    var total = contagem(), porConfianca = {}, porCategoria = {}, semanas = {};
    (docs || []).forEach(function (doc) {
      if (plataforma && doc.plataforma !== plataforma) return;
      partes(doc).forEach(function (p) {
        var dec = (doc.decisoes || {})[p.uid] || null;
        var r = desfechoSugestao(p, dec);
        if (!r) return;
        var semana = segundaDe(r === "auto" ? (p.decidido_em || p.enviado_em) : dec.decidido_em) || "sem data";
        var nivel = nivelConfianca(p) || "SEM", cat = p.categoria || "sem categoria";
        [total, porConfianca[nivel] || (porConfianca[nivel] = contagem()), porCategoria[cat] || (porCategoria[cat] = contagem()),
          semanas[semana] || (semanas[semana] = contagem())].forEach(function (c) { c.mensagens++; c[r]++; });
      });
    });
    var lista = Object.keys(semanas).sort().reverse().map(function (k) {
      var c = semanas[k]; c.semana = k; return c;
    });
    return { total: total, porConfianca: porConfianca, porCategoria: porCategoria, semanas: lista };
  }

  // --- Pesquisa de mercado (operador, 30/10): produto pelo código do relatório (1024, A26) ou pelo nome.
  function codigoPesquisa(q) {
    var m = /^\s*a?\s*(\d{1,5})\s*$/i.exec(String(q || ""));
    return m ? String(Number(m[1])) : null;
  }
  function buscarPesquisa(indice, q, max) {
    var prods = (indice && indice.produtos) || {};
    var cod = codigoPesquisa(q), bruto = String(q || "").trim().toUpperCase().replace(/^A/, "");
    if (cod !== null) return [bruto, cod].filter(function (k, i, a) { return prods[k] && a.indexOf(k) === i; });
    var t = String(q || "").trim().toLowerCase();
    if (t.length < 3) return [];
    return Object.keys(prods).filter(function (k) { return String(prods[k].nome || "").toLowerCase().indexOf(t) >= 0; })
      .slice(0, max || 30);
  }
  // Link adicionado na Central: só http(s), sem espaço.
  function linkValido(url) {
    var u = String(url || "").trim();
    return /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(u) ? u : null;
  }

  // Link mostrado sem "https://www." nem âncora/parâmetros: domínio + caminho, cortado se longo.
  function linkCurto(url, max) {
    var u = String(url || "").trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "");
    var corte = u.search(/[?#]/);
    var base = corte >= 0 ? u.slice(0, corte) : u;
    max = max || 60;
    if (base.length > max) return base.slice(0, max) + "…";
    return corte >= 0 && /^\?/.test(u.slice(corte)) ? base + "…" : base;
  }
  // Link como texto (operador, 30/10): loja reconhecida pelo nome_regex do perfil; ferramentas conhecidas; senão o domínio.
  var FERRAMENTAS = [[/nubimetrics/i, "Nubimetrics"], [/drive\.google|docs\.google/i, "Google Drive"]];
  function rotuloLink(url, perfis) {
    var host = String(url || "").trim().replace(/^https?:\/\//i, "").split(/[\/?#]/)[0].replace(/^www\./i, "");
    for (var i = 0; i < FERRAMENTAS.length; i++) if (FERRAMENTAS[i][0].test(host)) return FERRAMENTAS[i][1];
    var ks = Object.keys(perfis || {});
    for (var j = 0; j < ks.length; j++) {
      var pf = perfis[ks[j]];
      if (pf.nome_regex && new RegExp(pf.nome_regex, "i").test(host)) return "Anúncio · " + pf.loja;
    }
    return host || "link";
  }
  // Texto livre (nota) com links clicáveis: [{texto} | {link}].
  function partesComLinks(texto) {
    var out = [], re = /https?:\/\/[^\s()<>]+/gi, t = String(texto || ""), ult = 0, m;
    while ((m = re.exec(t))) {
      if (m.index > ult) out.push({ texto: t.slice(ult, m.index) });
      out.push({ link: m[0] });
      ult = m.index + m[0].length;
    }
    if (ult < t.length || !out.length) out.push({ texto: t.slice(ult) });
    return out;
  }

  // Conferência do Renato pela página (03/12): perguntas = apps/estoque-pagina/web/devolucoes/regras.js
  var PERGUNTAS_RENATO = { funciona: "Liga e funciona?", mau_uso: "Sinal de queda ou mau uso?", nosso: "É o nosso produto?",
    variante: "É a mesma variante do pedido?", vazio: "O pacote veio vazio?", caixa_original: "Veio na caixa original?",
    caixa_envio: "Caixa de envio amassada ou rasgada?", danificado: "Produto danificado?", intacto: "Está intacto (sem uso)?",
    com_caixa: "Voltou com a caixa?", nosso_obs: "O que voltou" };
  function conferenciaRenato(v, pedido) {
    var ni = v && v.nao_identificada;
    if (ni) return { linhas: [["Devolução não identificada", "rastreio " + (ni.rastreio || "—")], ["Como chegou", ni.descricao || "—"]],
                     drive: "https://drive.google.com/drive/search?q=nao_identificadas", aviso: "Vincular ao pedido do cliente que cobra reembolso" };
    var r = v && v.renato; if (!r) return null;
    if (r.nao_recebido) return { linhas: [["Recebido no galpão?", "Não (Renato)"]], drive: "https://drive.google.com/drive/search?q=" + encodeURIComponent(pedido),
                                 aviso: "Parte preparada: devolução não localizada no recebimento" };
    var sn = function (x) { return x === "sim" ? "Sim" : x === "nao" ? "Não" : "—"; };
    var m = r.marcacoes || {};
    // detalhe (opções/observação) vai na linha da pergunta; teste por parte com o nome dela (operador 14/12, microfones)
    var rotulo = function (k) { return PERGUNTAS_RENATO[k] || (/^func_/.test(k) ? "Liga e funciona: " + k.slice(5).replace(/_/g, " ") + "?" : k); };
    var detalhe = function (k) { return [].concat(m[k + "_opc"] || [], String(m[k + "_obs"] || "").trim() ? [String(m[k + "_obs"]).trim()] : []); };
    var linhas = Object.keys(m).filter(function (k) { return k === "nosso_obs" || !/_(opc|obs)$/.test(k); }).map(function (k) {
      return [rotulo(k), k === "nosso_obs" ? m[k] || "—" : [sn(m[k])].concat(detalhe(k)).join(" · ")]; });
    var falta = (r.faltando || []).concat((r.outro || "").trim() ? [r.outro.trim()] : []);
    if (falta.length) linhas.push(["Faltou", falta.join(", ")]);
    (r.unidades || []).forEach(function (u, i) {
      linhas.push(["Produto " + (i + 1), u.voltou === "nao" ? "Não voltou" : u.estoque === "sim" ? "Volta ao estoque" : "Vai para troca"]);
    });
    linhas.push(["Volta ao estoque?", (r.marcacoes || {}).nosso === "nao" && !r.estoque ? "Nada (não é o nosso produto)" : r.estoque === "misto" ? "Uma parte (ver cada produto)" : r.estoque === "nao" ? "Não (troca)" : sn(r.estoque)]);
    if ((r.observacao || "").trim()) linhas.push(["Observação", r.observacao.trim()]);
    return { linhas: linhas, drive: "https://drive.google.com/drive/search?q=" + encodeURIComponent(pedido),
             aviso: (r.faltou_arquivo || []).length ? "Faltou arquivo do Renato (" + r.faltou_arquivo.map(function (a) { return a.nome || "sem nome"; }).join(", ") + "): conferir no Drive antes de aprovar"
               : r.video_erro ? "O vídeo não converteu: conferir no Drive antes de aprovar" : null };
  }

  // --- Anexos da disputa escolhidos pelo operador (14/12): Aprovado/Reprovado em cada foto ou vídeo; só os aprovados vão à
  // plataforma. Perfil com `max_anexos_disputa`: de 1 até ele, obrigatório. Sem ele: sem marcar nada vale a sugestão do programa.
  var ROTULO_PROVA = { video_abertura: "Vídeo do pacote", foto_close: "Problema mais grave", foto_menor: "Problema menor",
    foto_extra: "Mais uma prova", foto_etiqueta: "Etiqueta", foto_mesa: "Mesa" };
  var nomeDoArquivo = function (a) { return String(a || "").split("/").pop(); };
  var maxAnexos = function (perfil) { return (perfil && perfil.max_anexos_disputa) || null; };
  function anexosDaDisputa(doc, parte) {
    if (!parte || parte.acao_extra !== "devolucao_plataforma" || !/^DISPUTA/.test(parte.motivo || "")) return [];
    var r = ((doc && doc.validacao) || {}).renato || {}, ids = {};
    (r.midia || []).forEach(function (x) { if (x && x.nome) ids[x.nome] = x.file_id; });
    var nomes = [];
    (r.arquivos || []).map(nomeDoArquivo).concat(parte.midia || []).forEach(function (n) { if (n && nomes.indexOf(n) < 0) nomes.push(n); });
    return nomes.map(function (n) {
      var campo = Object.keys(ROTULO_PROVA).filter(function (c) { return n.indexOf(c) === 0; })[0];
      return { nome: n, rotulo: campo ? ROTULO_PROVA[campo] : "Arquivo", video: /\.(mp4|mov|webm|mkv|avi)$/i.test(n),
               sugerido: (parte.midia || []).indexOf(n) >= 0, file_id: ids[n] || null };
    });
  }
  // Foto da entrega no cartão de anexar/reanexar (operador 29/12): o Mac manda `fotos` (nome, file_id no Drive, no_cartao, conferir).
  // null = Mac antigo ou outro tipo de parte: a tela segue mostrando só o nome.
  function fotosDaEntrega(parte) {
    if (!parte || !Array.isArray(parte.fotos)) return null;
    var fotos = parte.fotos.map(function (f) {
      var a = [];
      if (!f.file_id) a.push("A foto " + f.nome + " ainda não chegou aqui: espere uns minutos ou veja na conversa da assistente.");
      if (f.conferir) a.push("O rastreio desta foto não deu para ler: confira se é deste pedido.");
      if (!f.no_cartao) a.push("Esta foto está guardada, mas não vai junto com este cartão.");
      return { nome: f.nome, file_id: f.file_id || null, aviso: a.join(" ") || null };
    });
    return { fotos: fotos, aviso: fotos.length ? null : "Não há foto guardada para mostrar. Veja na conversa da assistente antes de aprovar." };
  }
  function ehDisputaComAnexos(doc, parte) { return anexosDaDisputa(doc, parte).length > 0; }
  function marcarAnexo(escolha, nome, valor, perfil) {
    var e = {}, max = maxAnexos(perfil); Object.keys(escolha || {}).forEach(function (k) { e[k] = escolha[k]; });
    if (valor === "aprovado" && max && e[nome] !== "aprovado" && Object.keys(e).filter(function (k) { return e[k] === "aprovado"; }).length >= max)
      return { escolha: escolha || {}, aviso: "Na " + perfil.loja + " vão no máximo " + max + " anexos: reprove um antes de aprovar este." };
    e[nome] = valor;
    return { escolha: e, aviso: null };
  }
  function camposDosAnexos(doc, parte, escolha, perfil) {
    var a = anexosDaDisputa(doc, parte), e = escolha || {};
    if (!a.length) return null;
    var com = function (v) { return a.filter(function (x) { return e[x.nome] === v; }).map(function (x) { return x.nome; }); };
    if (!maxAnexos(perfil) && !com("aprovado").length && !com("reprovado").length) return null;
    return { anexos_aprovados: com("aprovado"), anexos_reprovados: com("reprovado") };
  }
  function bloqueioAnexos(doc, parte, escolha, perfil) {
    var max = maxAnexos(perfil);
    if (!max || !ehDisputaComAnexos(doc, parte)) return null;
    var n = camposDosAnexos(doc, parte, escolha, perfil).anexos_aprovados.length;
    if (!n) return "Aprove pelo menos um anexo: na " + perfil.loja + " a disputa não vai sem anexo.";
    return n > max ? "Na " + perfil.loja + " vão no máximo " + max + " anexos." : null;
  }
  function escolhaDaDecisao(dec) {
    var e = {};
    ((dec && dec.anexos_aprovados) || []).forEach(function (n) { e[n] = "aprovado"; });
    ((dec && dec.anexos_reprovados) || []).forEach(function (n) { e[n] = "reprovado"; });
    return e;
  }

  var api = {
    codigoPesquisa: codigoPesquisa, buscarPesquisa: buscarPesquisa, linkValido: linkValido, linkCurto: linkCurto, rotuloLink: rotuloLink, partesComLinks: partesComLinks,
    abaDoCaso: abaDoCaso, parteAguarda: parteAguarda, decisaoAtual: decisaoAtual, ordenar: ordenar, urgente: urgente, cabecalho: cabecalho,
    termosProibidos: termosProibidos, limiteTexto: limiteTexto, textoParaPlataforma: textoParaPlataforma, mensagensDoTexto: mensagensDoTexto, textoConvite: textoConvite, adicionarMensagem: adicionarMensagem, seloErro: seloErro, seloEntrega: seloEntrega, seloReverificar: seloReverificar, seloReincidente: seloReincidente, seloChance: seloChance, semPedido: semPedido, botoes: botoes, ehReanexar: ehReanexar, aceitaImagens: aceitaImagens,
    botoesDoCaso: botoesDoCaso, contadores: contadores, podeRedesenhar: podeRedesenhar,
    decisaoAprovar: decisaoAprovar, decisaoFalha: decisaoFalha,
    extraAoAprovar: extraAoAprovar, decisoesDaEquipe: decisoesDaEquipe,
    fotosDaEntrega: fotosDaEntrega, anexosDaDisputa: anexosDaDisputa, ehDisputaComAnexos: ehDisputaComAnexos, marcarAnexo: marcarAnexo, camposDosAnexos: camposDosAnexos,
    bloqueioAnexos: bloqueioAnexos, escolhaDaDecisao: escolhaDaDecisao,
    conferenciaRenato: conferenciaRenato, seloConfianca: seloConfianca, parteDaConfianca: parteDaConfianca, desfechoSugestao: desfechoSugestao, resumoIA: resumoIA,
  };
  g.Logica = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
