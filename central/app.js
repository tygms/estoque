// Central de Pendências no app (fase 1b, 08/12) — tela da Central antiga (apps/shopee-posvenda/central/src/pagina.html)
// portada; dados no backend do estoque (backend/CONTRATO.md, pv_*). Lógica: logica.js; perfis: perfis.js.
(() => {
  "use strict";
  // Central no app (fase 1b, 08/12): a tela da Central antiga com os dados no backend do estoque (pv_*), loja "Todas"
  // por padrão, avisos e planilhas. Lógica de abas = logica.js (a mesma da antiga).
  const LOJAS = Object.keys(PERFIS), PLATS = ["todas", ...LOJAS];
  const TODAS = { ...PERFIS.shopee, plataforma: "todas", loja: "Todas as lojas" };
  const ABAS = { decidir: "Decidir agora", andamento: "Em andamento", validacao: "Validação · Renato",
    entrega_direta: "Entrega Direta", historico: "Histórico", planilhas: "Planilhas" };
  const PESQ = "pesquisa";  // ao lado das plataformas: não é pós-venda (operador, 30/10)
  // nomes das lojas vêm dos perfis (nada de loja fixa fora de PERFIS)
  const ORIGENS = { ...Object.fromEntries(Object.keys(PERFIS).map(k => [k, PERFIS[k].loja])), fornecedor: "Fornecedor / catálogo", outro: "Outro" };
  const VAZIO = { decidir: "Nada para decidir agora.", andamento: "Nenhum caso em andamento.",
    validacao: "Nenhum item em validação.", entrega_direta: "Nenhum caso de Entrega Direta.", historico: "Nenhum caso encerrado." };
  const ESTADOS = { pendente: "Pendente", aprovado: "Aprovado · na fila de envio", enviado: "Enviado", recusado: "Recusado",
    sem_acao: "Sem ação", expirado: "Expirado", falhou: "Falhou" };
  const DECISOES = { aprovar: "Aprovado", recusar: "Recusado", sem_acao: "Não responder",
    anexado: "Evidência reanexada", nao_anexado_a_tempo: "Não anexado a tempo" };
  const FALHAS = { tentar_de_novo: "Tentar de novo", enviado_manual: "Já enviei manualmente", arquivar: "Arquivar" };
  const MEDIACAO = { orientar: "Orientar o comprador (o Claude envia o texto)",
    proposta: "Proposta fora das opções (vai no texto da orientação)", equipe: "Habilitar devolução ou reembolso (a equipe faz)" };
  const RENATO = { validado: "Validado", disputa_aberta: "Disputa aberta", nao_tratado: "Não tratado (a plataforma concluiu)", sem_expediente: "Venceu no domingo (sem expediente, não analisada)" };
  const DESFECHOS = { ganha: "Disputa ganha", perdida: "Disputa perdida", sem_custo: "Sem custo", custo: "Custo" };
  const QUEM = { cliente: "Cliente", nos: "Nós", sistema: "Sistema" };
  const ASSISTENTE = ["ticket_whatsapp", "anexar_evidencia"];

  let docs = [], relatorios = [], plat = "todas", aba = "decidir", busca = "";
  const fornAbertos = new Set();  // fornecedores com a lista de PDFs aberta
  let indice = null, indiceErro = null, linksPesq = [], buscaPesq = "", linksCarregados = false;  // aba Pesquisa de mercado
  let db = null, user = null, assets = null, downloads = null, meuId = null, demo = false;
  let foco = false, atrasado = false, carregado = false;
  const rascunhos = {};   // chave → texto digitado diferente do mostrado
  const editando = new Set(), abertos = new Set();  // textarea liberada; campo de motivo aberto
  const escolhas = {};    // doc.id → ação de mediação marcada
  const imgs = {};        // uid → [{id, url}]
  const escolhaAnexos = {};  // uid → { nome do arquivo: "aprovado" | "reprovado" } (anexos da disputa, operador 14/12)
  const filas = {};       // doc.id → promessa da última gravação (uma de cada vez por doc)

  try {
    const p = localStorage.getItem("cp-plat"); if (PLATS.includes(p)) plat = p;
    const a = localStorage.getItem("cp-aba3"); if (a && ABAS[a]) aba = a;
  } catch (e) {}

  const $ = s => document.querySelector(s);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k.nodeType ? k : String(k));
    return n;
  };
  const perfilDe = doc => PERFIS[doc.plataforma] || PERFIS.shopee;
  const agoraIso = () => new Date().toISOString();
  const dois = n => String(n).padStart(2, "0");
  function quando(s) {
    const d = new Date(s); if (!s || isNaN(d)) return "";
    const h = `${dois(d.getHours())}:${dois(d.getMinutes())}`;
    return d.toDateString() === new Date().toDateString() ? h : `${dois(d.getDate())}/${dois(d.getMonth() + 1)} ${h}`;
  }
  const quemDecidiu = id => !id ? "" : id === meuId || id === "operador" ? "por você" : id === "chat" ? "pelo chat" :
    String(id).startsWith("auto:") ? "automaticamente" : "pela equipe";

  let toastT = null;
  function toast(txt, tipo) {
    const n = $("#toast"); n.textContent = txt; n.className = "toast on " + (tipo || "");
    clearTimeout(toastT); toastT = setTimeout(() => { n.className = "toast " + (tipo || ""); }, 2800);
  }
  function aviso(txt) { const n = $("#notice"); n.hidden = !txt; n.textContent = txt || ""; }

  // --- Re-render: nunca com texto sendo digitado (Logica.podeRedesenhar). Rascunhos sobrevivem ao render.
  const ehCampo = t => t && t.matches && t.matches("textarea, input.campo");
  // operador 14/12: com as opções do "Sim" (erro de despacho) abertas, a atualização de 60 s não redesenha (fechava a escolha)
  const escolhendo = new Set();
  const podeRedesenhar = () => Logica.podeRedesenhar({ focoEmCampo: foco || escolhendo.size > 0, textoAlterado: Object.keys(rascunhos).length > 0 });
  function pedirRender(silencioso) {
    if (podeRedesenhar()) { atrasado = false; render(); return; }
    if (!silencioso || escolhendo.size) { atrasado = true; $("#novidades").hidden = false; }
  }
  document.addEventListener("focusin", e => { if (ehCampo(e.target)) foco = true; });
  document.addEventListener("focusout", e => {
    if (!ehCampo(e.target)) return;
    foco = false;
    // espera o clique terminar: redesenhar no meio dele engoliria o botão clicado
    setTimeout(() => { if (atrasado && !foco) pedirRender(); }, 800);
  });
  $("#mostrar-agora").addEventListener("click", () => { atrasado = false; escolhendo.clear(); render(); });

  function campoTexto(chave, base, attrs, aoMudar) {
    const n = attrs.linha ? el("input", { type: "text", class: "campo", ...attrs.html }) : el("textarea", attrs.html || {});
    n.value = chave in rascunhos ? rascunhos[chave] : (base || "");
    n.addEventListener("input", () => {
      if (n.value !== (base || "")) rascunhos[chave] = n.value; else delete rascunhos[chave];
      if (aoMudar) aoMudar(n.value);
    });
    return n;
  }
  function esquecer(prefixo) {
    for (const k of Object.keys(rascunhos)) if (k.startsWith(prefixo)) delete rascunhos[k];
    for (const s of [editando, abertos]) for (const k of [...s]) if (k.startsWith(prefixo)) s.delete(k);
  }

  // --- Gravações: sempre com atualizado_em_central; uma por vez por doc; merge aninhado do db.
  // Marcas de leitura (operador, 25/11): toda gravação liga pendente_rodada (a rodada da loja lê só os marcados e
  // desliga no fim) e, em ticket de devolução, pendente_renato (a rodada do Renato lê só os dela).
  const ETAPAS_DEVOLUCAO = ["solicitacao", "a_caminho", "validacao", "aguardando_desfecho"];
  const marcas = doc => ({ pendente_rodada: true, ...(ETAPAS_DEVOLUCAO.includes(doc.etapa) ? { pendente_renato: true } : {}) });
  function mesclar(alvo, novo) {
    for (const [k, v] of Object.entries(novo)) {
      if (v && typeof v === "object" && !Array.isArray(v) && alvo[k] && typeof alvo[k] === "object" && !Array.isArray(alvo[k])) mesclar(alvo[k], v);
      else alvo[k] = v;
    }
    return alvo;
  }
  function gravar(doc, campos, prefixo, okTxt) {
    const dados = { ...campos, ...marcas(doc), atualizado_em_central: agoraIso() };
    const anterior = filas[doc.id] || Promise.resolve();
    const feito = anterior.then(async () => {
      if (demo) mesclar(docs.find(d => d.id === doc.id) || {}, JSON.parse(JSON.stringify(dados)));
      else await db.doc("casos/" + doc.id).update(dados);
    });
    filas[doc.id] = feito.catch(() => {});
    return feito.then(() => {
      if (prefixo) esquecer(prefixo);
      const ativo = document.activeElement;  // o texto foi consumido pela gravação: solta o foco do cartão
      if (ativo && ativo.closest && (ativo.closest("[data-doc]") || {}).dataset?.doc === doc.id) ativo.blur();
      foco = ehCampo(document.activeElement);
      toast(okTxt || "Gravado", "ok"); pedirRender(); return true;
    },
      e => { toast("Não foi possível gravar: " + ((e && (e.message || e.code)) || e), "no"); pedirRender(); return false; });
  }
  const assinatura = doc => ({ pedido_confirmado: doc.pedido, decidido_por: meuId || "central", decidido_em: agoraIso() });
  // Uma parte que espera decisão só pode ter decisão antiga (reabertura, falha): os campos dela não valem mais.
  const antiga = dec => !!(dec && (dec.decisao || dec.acao_falha));
  const textoBase = (dec, parte) => (!antiga(dec) && dec && dec.mensagem_editada) || parte.mensagem || "";
  function decidir(doc, uid, d, okTxt, extra) {
    const dec = (doc.decisoes || {})[uid];
    if (antiga(dec)) for (const k of ["mensagem_editada", "mensagem_aprovada", "nota", "imagens", "anexos_aprovados", "anexos_reprovados"]) {
      if (dec[k] != null && !(k in d)) d[k] = k === "imagens" ? [] : null;
    }
    return gravar(doc, { ...(extra || {}), decisoes: { [uid]: { ...d, ...assinatura(doc) } } }, doc.id + "|" + uid, okTxt)
      .then(ok => { if (ok) { delete imgs[uid]; delete mexidas[uid]; delete escolhaAnexos[uid]; } return ok; });
  }

  // --- Imagens coladas (Ctrl+V) ou escolhidas: sobem para os arquivos da Central e vão junto da aprovação.
  // Upload em andamento por parte: aprovar antes de terminar perdia a imagem (TD36, 04/11).
  const subindo = {};
  const aindaSubindo = uid => { if (!subindo[uid]) return false; toast("Espere a imagem terminar de subir (miniatura aparecer) e clique de novo.", "no"); return true; };
  // Sem mexida do operador, a lista espelha dec.imagens a cada desenho: imagem gravada pelo Claude depois
  // de a página abrir aparecia só após recarregar (TD44/TP182, 08/11). Depois de colar/remover, vale a local.
  const mexidas = {};
  const imagensDe = (uid, dec) => mexidas[uid] ? imgs[uid]
    : (imgs[uid] = !antiga(dec) && dec && Array.isArray(dec.imagens) ? dec.imagens.slice() : []);
  const mexer = (uid, dec) => { const l = imagensDe(uid, dec); mexidas[uid] = true; return l; };
  function areaImagens(uid, dec, box) {
    const lista = el("div", { class: "anexos" });
    const enviar = async arquivo => {
      if (!assets || !arquivo || !/^image\//.test(arquivo.type)) return;
      mexer(uid, dec);
      lista.prepend(el("div", { class: "anexo subindo" }, "enviando…"));
      subindo[uid] = (subindo[uid] || 0) + 1;
      try { const r = await assets.upload(arquivo); mexer(uid, dec).push({ id: r.id, url: r.url }); }
      catch (e) { toast("Não foi possível anexar a imagem: " + (e.message || e.code), "no"); }
      finally { subindo[uid] -= 1; }
      desenhar();
    };
    const desenhar = () => {
      const input = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
      input.addEventListener("change", () => { [...input.files].forEach(enviar); input.value = ""; });
      lista.replaceChildren(...imagensDe(uid, dec).map((im, i) => el("div", { class: "anexo" },
        el("img", { src: im.url, alt: "Imagem anexada " + (i + 1) }),
        el("button", { type: "button", "aria-label": "Remover imagem", onclick: () => { mexer(uid, dec).splice(i, 1); desenhar(); } }, "✕"))),
        input, el("button", { type: "button", class: "btn", onclick: () => input.click(), disabled: !assets }, "＋ Imagem"),
        el("span", { class: "meta" }, assets ? "ou cole com Ctrl+V na caixa de texto" : "imagens indisponíveis nesta visualização"));
    };
    box.addEventListener("paste", ev => {
      const fs = [...(ev.clipboardData && ev.clipboardData.items || [])].filter(it => it.kind === "file").map(it => it.getAsFile()).filter(Boolean);
      if (fs.length) { ev.preventDefault(); fs.forEach(enviar); }
    });
    desenhar();
    return lista;
  }

  // --- Anexos da disputa (operador 14/12): Aprovado/Reprovado em cada foto ou vídeo; só os aprovados vão à plataforma.
  const escolhaDe = (uid, dec) => escolhaAnexos[uid] || (escolhaAnexos[uid] = Logica.escolhaDaDecisao(antiga(dec) ? null : dec));
  // Foto/vídeo pelo backend das devoluções (ver_arquivo, só admin; a mesma senha do app). Só foto e vídeo abrem aqui.
  const API_RENATO = location.hostname === "localhost" ? "/api-teste-renato" : "https://script.google.com/macros/s/AKfycbxtEOzAMY1nbEFzHWWwwqafz8I38sEYDo7k69J7G4dbZhy1SGYMvHSwgcl8awXonbYz/exec";
  async function verAnexo(a, caixa) {
    caixa.replaceChildren(el("p", { class: "ref" }, a.video ? "abrindo o vídeo… (pode demorar)" : "abrindo a foto…"));
    try {
      const j = await (await fetch(API_RENATO, { method: "POST", body: JSON.stringify({ acao: "ver_arquivo", senha: SENHA, dispositivo: DISP, file_id: a.file_id }) })).json();
      if (j.erro) throw new Error(j.erro);
      const tipo = /^(image\/(jpeg|png|webp|heic|heif)|video\/[a-z0-9.+-]+)$/i.test(j.tipo || "") ? j.tipo : "application/octet-stream";
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(j.base64), c => c.charCodeAt(0))], { type: tipo }));
      caixa.replaceChildren(tipo.startsWith("video") ? el("video", { src: url, controls: "", playsinline: "", class: "midia-anexo" })
        : el("img", { src: url, alt: a.rotulo, class: "midia-anexo" }));
    } catch (e) { caixa.replaceChildren(el("p", { class: "alerta" }, "Não abriu (" + e.message + "): veja no Drive, no fim do cartão.")); }
  }
  // Foto da entrega (operador 29/12): abre sozinha no cartão de anexar evidência, para ele não aprovar sem ver. Cada uma baixa uma vez.
  const fotosAbertas = {};
  function areaFotos(f) {
    return el("div", { class: "anexos-disputa" }, el("div", { class: "label" }, "Foto da entrega: veja antes de aprovar"),
      ...f.fotos.map(x => { const caixa = el("div", { class: "ver-anexo" });
        if (x.file_id) {
          caixa.append(el("p", { class: "ref" }, "abrindo a foto…"));
          (fotosAbertas[x.file_id] = fotosAbertas[x.file_id] || assets.baixar(x.file_id)).then(url =>
            caixa.replaceChildren(el("a", { href: url, target: "_blank" }, el("img", { src: url, alt: "Foto da entrega", class: "midia-anexo" }))))
            .catch(e => { delete fotosAbertas[x.file_id]; caixa.replaceChildren(el("p", { class: "alerta" }, "A foto não abriu (" + e.message + "). Atualize a página antes de aprovar.")); });
        }
        return el("div", { class: "anexo-disputa" }, x.aviso ? el("p", { class: "alerta" }, x.aviso) : null, caixa); }),
      f.aviso ? el("p", { class: "alerta" }, f.aviso) : null);
  }
  function areaAnexosDisputa(doc, parte, dec) {
    const p = perfilDe(doc), caixa = el("div", { class: "anexos-disputa" }), max = p.max_anexos_disputa;
    const desenhar = aviso => {
      const e = escolhaDe(parte.uid, dec), bloq = Logica.bloqueioAnexos(doc, parte, e, p);
      caixa.replaceChildren(el("div", { class: "label" }, "Anexos da disputa: aprove o que vai à plataforma" + (max ? ` (de 1 a ${max})` : "")),
        ...Logica.anexosDaDisputa(doc, parte).map(a => {
          const ver = el("div", { class: "ver-anexo" });
          return el("div", { class: "anexo-disputa" + (e[a.nome] ? " " + e[a.nome] : "") },
            el("div", { class: "linha-anexo" }, el("span", { class: "nome-anexo" }, el("b", {}, a.rotulo), ` · ${a.nome}${a.sugerido ? " · sugerido" : ""}`),
              a.file_id ? el("button", { type: "button", class: "btn", onclick: () => verAnexo(a, ver) }, a.video ? "▶ Ver vídeo" : "Ver foto") : null,
              ...["aprovado", "reprovado"].map(v => el("button", { type: "button", "aria-pressed": String(e[a.nome] === v),
                class: "btn " + (e[a.nome] === v ? "on marca-" + v : "sec"),
                onclick: () => { const r = Logica.marcarAnexo(e, a.nome, v, p); escolhaAnexos[parte.uid] = r.escolha; desenhar(r.aviso); } },
                (e[a.nome] === v ? (v === "aprovado" ? "✓ " : "✗ ") : "") + (v === "aprovado" ? "Aprovado" : "Reprovado")))),
            ver);
        }),
        ...(aviso || bloq ? [el("p", { class: "alerta" }, aviso || bloq)] : []),
        el("p", { class: "ref" }, max ? "Só os aprovados vão à plataforma." : "Só os aprovados vão à plataforma; sem marcar nenhum, vão os sugeridos."));
    };
    desenhar();
    return caixa;
  }

  // --- Texto para o cliente: termos proibidos do perfil do caso + limite do perfil (assistente: sem filtro).
  function checagem(doc, parte, texto) {
    const p = perfilDe(doc), interno = ASSISTENTE.includes(parte.acao_extra) || Logica.textoParaPlataforma(parte);
    // Resposta pelo assistente da mediação do ML (parte R ou conversa com "orientar"): libera devolução/reembolso.
    const naMediacao = parte.tipo === "R" || ((doc.mediacao || {}).acao === "orientar");
    const termos = interno ? [] : Logica.termosProibidos(texto, p, PERFIS, naMediacao);
    const limite = Logica.limiteTexto(parte, p);
    const problemas = [];
    // 21/12: o cliente escreveu depois da aprovação; este texto não responde a fala nova
    if (parte.texto_antigo && parte.estado === "pendente" && texto.trim() === parte.texto_antigo.trim())
      problemas.push("O cliente escreveu depois da aprovação: este texto não responde a fala nova. Edite antes de aprovar");
    if (termos.length) problemas.push("Termos proibidos: " + termos.join(", "));
    const msgs = Logica.mensagensDoTexto(texto), maior = Math.max(0, ...msgs.map(m => m.length));
    if (limite != null && maior > limite) problemas.push(msgs.length > 1 ? `Uma das mensagens passa de ${limite} caracteres` : `Passa do limite de ${limite} caracteres (separe em mensagens com uma linha ---)`);
    if (parte.acao_extra === "ticket_whatsapp" && p.rastreio && !new RegExp(p.rastreio).test(texto) && !(doc.plataforma === "mercadolivre" && doc.pedido && texto.includes(doc.pedido))) problemas.push("Sem código de rastreio: não sai");
    if (!texto.trim()) problemas.push("Texto vazio");
    return { problemas, limite, msgs: msgs.length, maior };
  }
  // Etiqueta de confiança da sugestão (evolução da IA, operador 30/10).
  const seloConf = parte => { const c = Logica.seloConfianca(parte); return c ? el("span", { class: "pill " + c.classe, title: c.dica }, c.texto) : null; };
  function caixaTexto(doc, parte, base, chave, rotulo, travada) {
    const cont = el("span", { class: "contador" }), alerta = el("p", { class: "alerta" });
    const travaveis = [];
    const atualizar = texto => {
      const c = checagem(doc, parte, texto);
      cont.textContent = c.limite == null ? `${texto.length} caracteres`
        : c.msgs > 1 ? `${c.msgs} mensagens · maior ${c.maior}/${c.limite}` : `${texto.length}/${c.limite}`;
      cont.classList.toggle("estourou", c.limite != null && c.maior > c.limite);
      alerta.textContent = c.problemas.filter(x => x !== "Texto vazio").join(" · ");
      for (const b of travaveis) b.disabled = c.problemas.length > 0;
    };
    const box = campoTexto(chave, base, { html: { "aria-label": rotulo, readonly: travada && !editando.has(chave) && !(chave in rascunhos) } }, atualizar);
    return { box, cabeca: el("div", { class: "label" }, el("span", { class: "codigo" }, parte.id + " · "), rotulo, cont), alerta, travaveis, atualizar };
  }

  function rotuloParte(parte) {
    if (parte.acao_extra === "ticket_whatsapp") return "Para a assistente (WhatsApp · não vai ao cliente)";
    if (parte.acao_extra === "anexar_evidencia") return "Evidência para anexar";
    if (parte.acao_extra === "devolucao_plataforma") return "Ação na plataforma (não vai ao cliente): " + (parte.motivo || "");
    if (Logica.ehReanexar(parte)) return "Reanexar evidência de entrega";
    return parte.tipo === "A" ? "Resposta pública sugerida" : "Resposta sugerida";
  }

  function secaoResposta(doc, parte) {
    const chave = doc.id + "|" + parte.uid, dec = (doc.decisoes || {})[parte.uid];
    const base = textoBase(dec, parte), bs = Logica.botoes(doc, parte, perfilDe(doc)), escrever = bs.includes("escrever");
    const cx = caixaTexto(doc, parte, base, chave, escrever ? "Escrever resposta" : rotuloParte(parte), !escrever);
    const faixa = el("div", { class: "faixa" }, cx.cabeca, cx.box, cx.alerta);
    const convite = Logica.textoConvite(parte);
    if (convite) faixa.append(el("p", { class: "ref" }, el("b", {}, "Vai junto: "), convite, " (enviado logo depois do texto)"));
    const comAnexos = Logica.ehDisputaComAnexos(doc, parte);
    const fotos = Logica.fotosDaEntrega(parte);
    if (fotos) faixa.append(areaFotos(fotos));
    else if (parte.midia && parte.midia.length && !comAnexos) faixa.append(el("p", { class: "ref" }, el("b", {}, "Imagem que vai junto: "), parte.midia.join(", "), " (o envio sobe junto com o texto)"));
    if (comAnexos) faixa.append(areaAnexosDisputa(doc, parte, dec));
    const comImagens = Logica.aceitaImagens(parte);
    if (comImagens) faixa.append(areaImagens(parte.uid, dec, cx.box));
    const acoes = el("div", { class: "actions" });
    for (const b of bs) {
      if (b === "aprovar" || b === "escrever") {
        const btn = el("button", { class: "btn primary", type: "button", onclick: () => {
          if (comImagens && aindaSubindo(parte.uid)) return;
          const bloq = comAnexos && Logica.bloqueioAnexos(doc, parte, escolhaDe(parte.uid, dec), perfilDe(doc));
          if (bloq) return toast(bloq, "no");
          const d = Logica.decisaoAprovar(base, cx.box.value, escrever);
          if (comAnexos) Object.assign(d, Logica.camposDosAnexos(doc, parte, escolhaDe(parte.uid, dec), perfilDe(doc)) || {});
          const im = comImagens ? imagensDe(parte.uid, dec) : [];
          if (im.length || (dec && (dec.imagens || []).length)) d.imagens = im.slice();
          btn.disabled = true;
          decidir(doc, parte.uid, d, "Aprovado", Logica.extraAoAprovar(doc, parte, perfilDe(doc), agoraIso()));
        } }, escrever ? "Aprovar resposta escrita" : "Aprovar");
        cx.travaveis.push(btn); acoes.append(btn);
      } else if (b === "editar") {
        acoes.append(el("button", { class: "btn", type: "button", onclick: () => {
          editando.add(chave); cx.box.removeAttribute("readonly"); cx.box.focus();
        } }, "Editar"));
      } else if (b === "nao_responder") {
        const lim = Logica.limiteTexto(parte, perfilDe(doc));
        if (lim != null) acoes.append(el("button", { class: "btn", type: "button", title: "Separa o texto em mais uma mensagem (linha ---); cada uma até " + lim + " caracteres", onclick: () => {
          editando.add(chave); cx.box.removeAttribute("readonly");
          const novo = Logica.adicionarMensagem(cx.box.value);
          if (!novo) return cx.box.focus();
          cx.box.value = novo; cx.box.dispatchEvent(new Event("input"));
          cx.box.focus(); cx.box.setSelectionRange(novo.length, novo.length);
        } }, `+ Mensagem (mais ${lim} caracteres)`));
        acoes.append(el("button", { class: "btn danger", type: "button", onclick: () => { abertos.add(chave); trocar(); } }, "Não responder"));
      }
    }
    faixa.append(acoes);
    if (abertos.has(chave)) faixa.append(motivoNaoResponder(doc, parte, chave));
    cx.atualizar(cx.box.value);
    return faixa;

    function trocar() { const nova = secaoResposta(doc, parte); faixa.replaceWith(nova); const m = nova.querySelector("input.campo"); if (m) m.focus(); }
  }
  // Reabertura com evidência já recebida (operador, 10/11): sem texto ao comprador nem à assistente;
  // o clique grava no histórico do caso e no relatório dos motoboys (sem desconto).
  function secaoReanexar(doc, parte) {
    const faixa = el("div", { class: "faixa" }, el("div", { class: "label" }, el("span", { class: "codigo" }, parte.id + " · "),
      "Reanexar evidência de entrega (o comprador reabriu)"),
      el("p", { class: "ref" }, "A evidência dos motoboys já veio. Anexe a mesma evidência na solicitação " + (parte.conversa || "nova") +
        ". Nada vai ao comprador nem à assistente; não é desconto dos motoboys."));
    const acoes = el("div", { class: "actions" });
    const botao = (decisao, texto, classe) => {
      const btn = el("button", { class: "btn" + classe, type: "button", onclick: () => {
        btn.disabled = true; decidir(doc, parte.uid, { decisao }, texto);
      } }, texto);
      return btn;
    };
    for (const b of Logica.botoes(doc, parte, perfilDe(doc))) {
      if (b === "anexado") acoes.append(botao(b, "Anexado", " primary"));
      else if (b === "nao_anexado_a_tempo") acoes.append(botao(b, "Não anexado a tempo", " danger"));
    }
    faixa.append(acoes);
    return faixa;
  }
  function motivoNaoResponder(doc, parte, chave) {
    const ok = el("button", { class: "btn danger", type: "button", disabled: true }, "Confirmar: não responder");
    const campo = campoTexto(chave + "|motivo", "", { linha: true, html: { placeholder: "Motivo (obrigatório)", "aria-label": "Motivo para não responder" } },
      v => { ok.disabled = !v.trim(); });
    ok.disabled = !campo.value.trim();
    ok.addEventListener("click", () => { ok.disabled = true; decidir(doc, parte.uid, { decisao: "sem_acao", nota: campo.value.trim() }, "Registrado: não responder"); });
    const cancelar = el("button", { class: "btn", type: "button", onclick: () => {
      delete rascunhos[chave + "|motivo"]; abertos.delete(chave); linha.replaceWith(el("span"));
    } }, "Cancelar");
    const linha = el("div", { class: "actions" }, campo, ok, cancelar);
    return linha;
  }

  function secaoFalha(doc, parte) {
    const chave = doc.id + "|" + parte.uid, dec = (doc.decisoes || {})[parte.uid];
    const base = textoBase(dec, parte);
    const temTexto = parte.mensagem != null || ASSISTENTE.includes(parte.acao_extra);
    const faixa = el("div", { class: "faixa" }, el("div", { class: "label" }, parte.id + " · Envio falhou"),
      el("p", { class: "alerta" }, parte.erro || "O envio não aconteceu. Verifique na plataforma."));
    const cx = temTexto ? caixaTexto(doc, parte, base, chave, rotuloParte(parte), false) : null;
    if (cx) faixa.append(cx.cabeca, cx.box, cx.alerta);
    // Imagem também na falha: "Tentar de novo" leva o anexo (TD37, 05/11).
    const comImagens = !!cx && Logica.aceitaImagens(parte);
    if (comImagens) faixa.append(areaImagens(parte.uid, dec, cx.box));
    // anexos da disputa também no "Tentar de novo" (14/12): parte da escolha que já foi
    const comAnexos = Logica.ehDisputaComAnexos(doc, parte);
    if (comAnexos && !escolhaAnexos[parte.uid]) escolhaAnexos[parte.uid] = Logica.escolhaDaDecisao(dec);
    if (comAnexos) faixa.append(areaAnexosDisputa(doc, parte, dec));
    const nota = campoTexto(chave + "|nota", "", { linha: true, html: { placeholder: "Nota interna (opcional)", "aria-label": "Nota interna" } });
    const acoes = el("div", { class: "actions" });
    for (const b of Logica.botoes(doc, parte, perfilDe(doc))) {
      const btn = el("button", { class: "btn" + (b === "tentar_de_novo" ? " primary" : ""), type: "button", onclick: () => {
        if (b === "tentar_de_novo" && comImagens && aindaSubindo(parte.uid)) return;
        const bloq = b === "tentar_de_novo" && comAnexos && Logica.bloqueioAnexos(doc, parte, escolhaDe(parte.uid, dec), perfilDe(doc));
        if (bloq) return toast(bloq, "no");
        const d = Logica.decisaoFalha(b, base, cx ? cx.box.value : null, comImagens ? imagensDe(parte.uid, dec) : []);
        if (b === "tentar_de_novo" && comAnexos) Object.assign(d, Logica.camposDosAnexos(doc, parte, escolhaDe(parte.uid, dec), perfilDe(doc)) || {});
        if (nota.value.trim()) d.nota = nota.value.trim();
        btn.disabled = true;
        decidir(doc, parte.uid, d, FALHAS[b]);
      } }, FALHAS[b] || b);
      if (b === "tentar_de_novo" && cx) cx.travaveis.push(btn);
      acoes.append(btn);
    }
    faixa.append(nota, acoes);
    if (cx) cx.atualizar(cx.box.value);
    return faixa;
  }

  function secaoErroDespacho(doc) {
    const e = doc.erro_expedicao || {};
    const responder = r => (escolhendo.delete(doc.id), gravar(doc, { erro_expedicao_resposta: r }, null, r === "nao" ? "Registrado: não foi erro nosso" : "Registrado como erro nosso"));
    // operador 11/12: "Sim" pergunta o que houve — item diferente (produto + quantidade) ou não foi enviado (quantidade)
    const detalhe = el("div", {});
    const qtd = () => el("input", { type: "number", min: "1", value: "1", class: "campo-qtd", "aria-label": "Quantidade", style: "width:5em" });
    const itemDiferente = () => {
      const lista = ((extras.chaves || {}).itens_sku || []);
      const sel = el("select", { "aria-label": "Produto que foi enviado" }, el("option", { value: "" }, "Escolha o produto que foi"),
        ...lista.map(i => el("option", { value: i.id }, `${i.sku} — ${i.nome}`)));
      const q = qtd(), aviso2 = el("p", { class: "ref" }, "");
      detalhe.replaceChildren(el("p", {}, "Qual produto foi enviado no lugar, e quantos?"), sel, " Quantidade: ", q,
        el("div", { class: "actions" }, el("button", { class: "btn primary", type: "button", onclick: () => {
          if (!sel.value) { aviso2.textContent = "Escolha o produto."; return; }
          responder({ resposta: "sim", como: "diferente", item: sel.value, qtd: Number(q.value) || 1 }); } }, "Salvar")), aviso2);
    };
    const naoEnviado = () => {
      const q = qtd();
      detalhe.replaceChildren(el("p", {}, "Quantas unidades não foram enviadas?"), q,
        el("div", { class: "actions" }, el("button", { class: "btn primary", type: "button", onclick: () => responder({ resposta: "sim", como: "nao_enviado", qtd: Number(q.value) || 1 }) }, "Salvar")));
    };
    // operador 21/12 (261213QC8FRQKD): "Faltando acessório" — o produto foi, faltou peça que o compõe (ex.: o cabo)
    const acessorio = () => {
      const peca = el("input", { type: "text", "aria-label": "Acessório que faltou", placeholder: "ex.: cabo", style: "width:12em" });
      const q = qtd(), aviso2 = el("p", { class: "ref" }, "");
      detalhe.replaceChildren(el("p", {}, "Qual acessório faltou, e quantos?"), peca, " Quantidade: ", q,
        el("div", { class: "actions" }, el("button", { class: "btn primary", type: "button", onclick: () => {
          if (!peca.value.trim()) { aviso2.textContent = "Diga qual acessório faltou."; return; }
          responder({ resposta: "sim", como: "acessorio", acessorio: peca.value.trim(), qtd: Number(q.value) || 1 }); } }, "Salvar")), aviso2);
    };
    // operador 14/12: "Cor errada" — mesmo produto, outra(s) cor(es): escolhe cada cor que foi e a quantidade de cada
    const corErrada = () => {
      const lista = ((extras.chaves || {}).itens_sku || []);
      const produtos = [...new Set(lista.map(i => i.produto).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
      const vendido = lista.find(i => i.nome && String(doc.produto_sku || "").includes(i.nome));
      const prod = el("select", { "aria-label": "Produto" }, el("option", { value: "" }, "Escolha o produto"),
        ...produtos.map(n => el("option", { value: n }, n)));
      if (vendido && vendido.produto) prod.value = vendido.produto;
      const linhas = el("div", {}), aviso2 = el("p", { class: "ref" }, "");
      const linha = () => {
        const cor = el("select", { "aria-label": "Cor que foi enviada" }, el("option", { value: "" }, "Escolha a cor que foi"),
          ...lista.filter(i => i.produto === prod.value).map(i => el("option", { value: i.id }, `${i.variante || i.nome} (${i.sku})`)));
        const q = qtd(), l = el("div", { class: "linha-cor" }, cor, " Quantidade: ", q, " ");
        l.append(el("button", { class: "btn", type: "button", "aria-label": "Tirar esta cor", onclick: () => { if (linhas.children.length > 1) l.remove(); } }, "×"));
        linhas.append(l);
      };
      prod.addEventListener("change", () => { linhas.replaceChildren(); linha(); });
      linha();
      detalhe.replaceChildren(el("p", {}, "Quais cores foram enviadas, e quantas de cada?"), prod, linhas,
        el("div", { class: "actions" },
          el("button", { class: "btn", type: "button", onclick: linha }, "+ outra cor"),
          el("button", { class: "btn primary", type: "button", onclick: () => {
            const itens = [...linhas.children].map(l => ({ item: l.querySelector("select").value, qtd: Number(l.querySelector("input").value) || 0 }));
            if (!prod.value || itens.some(i => !i.item)) { aviso2.textContent = "Escolha o produto e a cor de cada linha."; return; }
            if (itens.some(i => i.qtd < 1)) { aviso2.textContent = "Quantidade mínima: 1."; return; }
            responder({ resposta: "sim", como: "cor", itens }); } }, "Salvar")), aviso2);
    };
    const sim = () => (escolhendo.add(doc.id), detalhe.replaceChildren(el("p", {}, "O que aconteceu?"), el("div", { class: "actions" },
      el("button", { class: "btn", type: "button", onclick: itemDiferente }, "Item diferente"),
      el("button", { class: "btn", type: "button", onclick: corErrada }, "Cor errada"),
      el("button", { class: "btn", type: "button", onclick: naoEnviado }, "Não foi enviado"),
      el("button", { class: "btn", type: "button", onclick: acessorio }, "Faltando acessório"),
      el("button", { class: "btn", type: "button", onclick: () => { escolhendo.delete(doc.id); detalhe.replaceChildren(); if (atrasado) pedirRender(); } }, "Cancelar"))));
    return el("div", { class: "pergunta" },
      el("div", {}, el("b", {}, "Erro nosso de despacho?"), e.tipo ? " " + String(e.tipo).replace(/_/g, " ") : ""),
      e.leitura && el("p", { class: "ref" }, "Leitura atual: " + e.leitura),
      el("div", { class: "actions" },
        el("button", { class: "btn", type: "button", onclick: sim }, "Sim"),
        el("button", { class: "btn", type: "button", onclick: () => responder("nao") }, "Não")),
      detalhe,
      el("p", { class: "ref" }, "Não trava as mensagens: pode aprovar o pós-venda antes de responder."));
  }

  function secaoMediacao(doc) {
    const p = perfilDe(doc), med = doc.mediacao || {}, chave = doc.id + "|proposta";
    const salvar = el("button", { class: "btn primary", type: "button" }, "Salvar escolha");
    const alerta = el("p", { class: "alerta" }), cont = el("span", { class: "contador" });
    const texto = campoTexto(chave, med.proposta || "", { html: { "aria-label": "Proposta", placeholder: "Ex.: reembolso parcial de 10% para ficar com o produto" } }, () => conferir());
    texto.style.minHeight = "70px";
    const conferir = () => {
      const acao = escolhas[doc.id], v = texto.value, prop = acao === "proposta";
      texto.hidden = cont.hidden = !prop;
      const probs = [];
      if (prop) {
        const termos = Logica.termosProibidos(v, p, PERFIS, true);
        if (termos.length) probs.push("Termos proibidos: " + termos.join(", "));
        cont.textContent = `${v.length} caracteres`; // mediação: sem limite de caracteres
      }
      alerta.textContent = probs.join(" · ");
      salvar.disabled = !acao || probs.length > 0 || (prop && !v.trim());
    };
    const radios = Object.entries(MEDIACAO).map(([k, rot]) => el("label", { class: "escolha" },
      el("input", { type: "radio", name: "med-" + doc.id, value: k, checked: escolhas[doc.id] === k,
        onchange: () => { escolhas[doc.id] = k; conferir(); } }), rot));
    salvar.addEventListener("click", () => {
      const acao = escolhas[doc.id];
      salvar.disabled = true;
      const campos = { mediacao_escolha: { acao, proposta: acao === "proposta" ? texto.value.trim() : null, escolhido_em: agoraIso() } };
      if (acao === "equipe") {  // nada sai ao comprador: a orientação pendente vira "não responder"
        const decs = Logica.decisoesDaEquipe(doc);
        for (const uid in decs) decs[uid] = { ...decs[uid], ...assinatura(doc) };
        if (Object.keys(decs).length) campos.decisoes = decs;
      }
      gravar(doc, campos, chave, "Escolha da mediação gravada").then(ok => { if (ok) delete escolhas[doc.id]; });
    });
    conferir();
    return el("div", { class: "faixa" }, el("div", { class: "label" }, "Mediação · o que fazer (escolha 1)", cont),
      el("div", { class: "opcoes" }, radios), texto, alerta,
      (med.opcoes_ml || []).length ? el("p", { class: "ref" }, "Opções que a plataforma mostrou: " + med.opcoes_ml.join(" · ")) : null,
      el("div", { class: "actions" }, salvar));
  }

  function barraEtapas(doc) {
    const ordem = Object.keys(perfilDe(doc).etapas || {}), ini = ordem.indexOf("solicitacao");
    if (doc.etapa === "mensagem" || ini < 0) return null;
    const etapas = ordem.slice(ini), atual = etapas.indexOf(doc.etapa);
    return el("div", { class: "etapas", "aria-label": "Etapas do caso" }, etapas.flatMap((k, i) => {
      const rot = perfilDe(doc).etapas[k];
      const cls = i < atual ? "feita" : i === atual ? "atual" : "";
      return [i ? el("span", { "aria-hidden": "true" }, "→") : null, el("span", { class: cls }, (i < atual ? "✔ " : i === atual ? "● " : "○ ") + rot)];
    }));
  }

  function secaoValidacao(doc) {
    const v = doc.validacao; if (!v) return null;
    const linha = (k, val) => val ? [el("dt", {}, k), el("dd", {}, val)] : null;
    return el("div", { class: "faixa" }, el("div", { class: "label" }, "Validação · Renato"),
      el("dl", { class: "ro" },
        linha("Chegou", quando(v.chegou_em)), linha("Limite", quando(v.limite)),
        linha("PDFs", (v.pdfs || []).map(x => /T/.test(x) ? quando(x) : x).join(", ")),
        linha("Ação do Renato", v.acao_renato ? (RENATO[v.acao_renato] || v.acao_renato) : "aguardando"),
        linha("Conferido em", quando(v.conferido_em)),
        linha("Desfecho", doc.desfecho ? (DESFECHOS[doc.desfecho] || doc.desfecho) + (doc.valor_desfecho ? " · R$ " + doc.valor_desfecho : "") : null)),
      doc.resumo_renato && el("p", { class: "ref" }, doc.resumo_renato),
      conferenciaPagina(doc));
  }

  function conferenciaPagina(doc) {
    const c = Logica.conferenciaRenato(doc.validacao, doc.pedido); if (!c) return null;
    return el("div", {}, el("div", { class: "label" }, "Conferência do Renato (página)"),
      el("dl", { class: "ro" }, ...c.linhas.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])),
      c.aviso && el("p", { class: "ref" }, "⚠️ " + c.aviso),
      el("a", { href: c.drive, target: "_blank", rel: "noopener" }, "Fotos e vídeo no Drive"));
  }

  function detalhes(doc) {
    const analises = (doc.partes || []).filter(x => x.analise).map(x => el("p", { class: "analise" }, el("b", {}, x.id + ": "), x.analise));
    const partes = (doc.partes || []).map(x => el("li", {}, `${x.id} · ${ESTADOS[x.estado] || x.estado}` +
      (x.prazo ? " · prazo " + quando(x.prazo) : "") + (x.enviado_em ? " · enviado " + quando(x.enviado_em) : ""), seloConf(x)));
    const hist = (doc.historico || []).map(h => el("li", {}, el("time", {}, quando(h.em)), el("span", { class: "quem" }, (QUEM[h.quem] || h.quem) + ":"), h.texto));
    const e = doc.erro_expedicao;
    const det = el("details", {}, el("summary", {}, "ver detalhes"));
    det.addEventListener("toggle", () => {  // o resumo traz só as últimas falas: o caso inteiro vem ao abrir
      if (!det.open || det.dataset.cheio) return; det.dataset.cheio = "1";
      post("pv_detalhe", { id: doc.caso_id || doc.id }).then(({ doc: cheio }) => { const novo = detalhes({ ...doc, ...cheio, decisoes: doc.decisoes }); novo.open = true; novo.dataset.cheio = "1"; det.replaceWith(novo); })
        .catch(e => toast("Não abriu o caso: " + e.message, "no"));
    });
    det.append(el("div", { class: "detalhes" },
      analises.length ? el("div", {}, el("div", { class: "label" }, "Análise"), analises) : null,
      e && e.status !== "perguntar" ? el("p", { class: "ref" }, `Erro de despacho: ${e.status}${e.tipo ? " · " + e.tipo : ""}${Array.isArray(e.enviados) ? " · foi " + e.enviados.map(x => x.qtd + "× " + ((((extras.chaves || {}).itens_sku || []).find(i => i.id === x.item) || {}).nome || x.item)).join(" + ") : ""}`) : null,
      doc.compra_saida ? el("p", { class: "ref" }, "Compra × saída: " + doc.compra_saida.leitura +
        (doc.compra_saida.comprado || []).map(c => ` · comprado: ${c.qtd}× ${c.variante || c.sku || ""}`).join("")) : null,  // 22/12
      partes.length ? el("div", {}, el("div", { class: "label" }, "Partes"), el("ul", { class: "hist" }, partes)) : null,
      el("div", {}, el("div", { class: "label" }, "Histórico"), hist.length ? el("ul", { class: "hist" }, hist) : el("p", { class: "ref" }, "Sem histórico."))));
    return det;
  }

  const horaMediacao = d => d.getHours() >= 12 && d.getHours() < 14;  // ML responde até 14h
  const auto = (doc, x) => x.estado === "enviado" && x.categoria && !(doc.decisoes || {})[x.uid];

  function cartao(doc) {
    const p = perfilDe(doc), agora = new Date();
    const cab = Logica.cabecalho(doc, p, agora);
    const urg = doc.etapa !== "encerrado" && Logica.urgente(doc, agora);
    const extras = Logica.botoesDoCaso(doc, p);
    const card = el("article", { class: "ticket" + (urg ? " urgent" : ""), "data-doc": doc.id });
    const pc = Logica.parteDaConfianca(doc), conf = pc && Logica.seloConfianca(pc);
    if (conf) card.append(el("div", { class: "conf-ia" }, el("span", { class: "pill " + conf.classe, title: conf.dica }, conf.texto),
      (doc.partes || []).length > 1 ? el("span", { class: "codigo" }, pc.id) : null));
    const reinc = Logica.seloReincidente(doc);
    card.append(el("div", { class: "topo" },
      reinc && el("span", { class: "pill crit" }, reinc),
      el("span", { class: "titulo" }, cab.titulo),
      cab.entrega && el("span", { class: "pill " + (doc.entrega === "nao_entregue" ? "crit" : doc.entrega === "entregue" ? "ok" : "") }, cab.entrega),
      (doc.partes || []).some(x => auto(doc, x)) && el("span", { class: "pill" }, "auto"),
      Logica.semPedido(doc) && doc.etapa !== "encerrado" && el("span", { class: "pill warn" }, "sem pedido vinculado"),
      Logica.seloReverificar(doc) && doc.etapa !== "encerrado" && el("span", { class: "pill warn" }, Logica.seloReverificar(doc)),
      Logica.seloEntrega(doc) && el("span", { class: "pill" }, Logica.seloEntrega(doc)),
      Logica.seloChance(doc) && doc.etapa !== "encerrado" && el("span", { class: "pill " + Logica.seloChance(doc).classe, title: Logica.seloChance(doc).dica }, Logica.seloChance(doc).texto),
      doc.compra_saida && doc.compra_saida.confere === false && el("span", { class: "pill warn", title: doc.compra_saida.leitura }, "Saiu diferente do comprado"),
      doc.compra_saida && doc.compra_saida.titulo_confunde && el("span", { class: "pill warn", title: doc.compra_saida.leitura }, "Título do anúncio confunde"),
      Logica.seloErro(doc) && el("span", { class: "pill" + (doc.erro_expedicao.status === "confirmado" ? " crit" : doc.erro_expedicao.status === "perguntar" ? " warn" : "") }, Logica.seloErro(doc)),
      el("span", { class: "spacer" }),
      extras.includes("orientar") && el("span", { class: "pill" + (urg || horaMediacao(agora) ? " crit" : "") }, "Mediação"),
      (doc.partes || []).some(x => x._vencida) && el("span", { class: "pill crit" }, "VENCIDO — ainda precisa de decisão"),
      cab.prazoTexto && el("span", { class: "pill " + (urg ? "crit" : "") }, (urg ? "URGENTE · " : "") + cab.prazoTexto),
      cab.esperaTexto && el("span", { class: "pill warn" }, cab.esperaTexto)));
    card.append(barraEtapas(doc) || "");
    const falas = (doc.historico || []).filter(h => h.quem === "cliente").slice(-4);
    if (doc.problema || falas.length) card.append(el("div", { class: "faixa" }, el("div", { class: "label" }, "O cliente"),
      doc.problema && el("p", { class: "problema" }, doc.problema),
      falas.length ? el("ul", { class: "falas" }, falas.map(h => el("li", {}, el("time", {}, quando(h.em)), `"${h.texto}"`))) : null));
    if (doc.leitura) card.append(el("div", { class: "faixa" }, el("div", { class: "label" }, "Nossa leitura"), el("p", { class: "leitura" }, doc.leitura)));
    if (doc.ficha) card.append(el("div", { class: "faixa" }, el("div", { class: "label" }, "Ficha do caso"), el("p", { class: "leitura" }, doc.ficha)));
    if (extras.includes("erro_despacho_sim_nao")) card.append(secaoErroDespacho(doc));
    if (extras.includes("orientar")) card.append(secaoMediacao(doc));
    else if (doc.mediacao_escolha && doc.mediacao_escolha.acao) card.append(el("p", { class: "decidido" },
      "Mediação: " + MEDIACAO[doc.mediacao_escolha.acao] + (doc.mediacao_escolha.proposta ? ` · "${doc.mediacao_escolha.proposta}"` : "")));
    for (const parte of doc.partes || []) {
      const dec = (doc.decisoes || {})[parte.uid], atual = Logica.decisaoAtual(doc, parte);
      const desc = d => (d.acao_falha ? FALHAS[d.acao_falha] : DECISOES[d.decisao] || d.decisao) + " " + quemDecidiu(d.decidido_por);
      if (Logica.parteAguarda(doc, parte)) {
        if (antiga(dec)) card.append(el("p", { class: "ref" }, `${parte.id} · decisão anterior: ${desc(dec)} (${quando(dec.decidido_em) || "sem data"})`));
        card.append(Logica.ehReanexar(parte) ? secaoReanexar(doc, parte) : parte.estado === "falhou" ? secaoFalha(doc, parte) : secaoResposta(doc, parte));
      } else if (atual && ["pendente", "aprovado", "falhou"].includes(parte.estado)) {
        card.append(el("p", { class: "decidido" }, `${parte.id}: ${desc(atual)} · o Claude executa na próxima rodada` + (atual.nota ? ` · "${atual.nota}"` : "")));
      }
    }
    if (doc.desfecho_escolha) card.append(el("p", { class: "decidido" }, `Desfecho: ${DESFECHOS[doc.desfecho_escolha.desfecho] || doc.desfecho_escolha.desfecho} · o Mac registra em até 15 min`));
    card.append(secaoValidacao(doc) || "", detalhes(doc));
    return card;
  }

  // --- Abas
  const daPlat = () => plat === "todas" ? docs : docs.filter(d => d.plataforma === plat);
  const ultimoEvento = d => (d.historico || []).reduce((m, h) => (h.em || "") > m ? h.em : m, d.criado_em || "");
  function secao(v, titulo, sub, lista) {
    if (!lista.length) return;
    v.append(el("div", { class: "secao" }, el("h2", {}, `${titulo} (${lista.length})`), sub ? el("p", {}, sub) : null), ...lista.map(cartao));
  }
  function vazio(v, txt) { v.append(el("div", { class: "empty" }, el("h2", {}, txt))); }

  function render() {
    desenhar();
    foco = ehCampo(document.activeElement);  // o campo focado pode ter sido trocado sem focusout
  }
  // Aba nova = a da Central antiga + desfecho a decidir (em Decidir) + Entrega Direta pela planilha/chamados (backtest 08/12).
  // Desfecho a decidir saiu (operador 12/12): o robô fecha com o saldo lido na loja; sem leitura em 24 h vira aviso.
  const ehED = d => !!(d.entrega_direta || d.registro_entrega || (d.partes || []).some(x => ["ticket_whatsapp", "anexar_evidencia", "reanexar_evidencia"].includes(x.acao_extra)));
  function abaNova(d) {
    const a = Logica.abaDoCaso(d, perfilDe(d));
    if (a === "decidir") return "decidir";
    if ((a === "andamento" || a === "entrega_direta") && ehED(d)) return "entrega_direta";
    return a;
  }
  const abasDe = () => plat === "todas" ? ["decidir", "andamento", "validacao", "entrega_direta", "historico", "planilhas"]
    : PERFIS[plat].abas.map(k => k === "relatorios" ? "planilhas" : k).filter(k => k !== "entrega_direta" || PERFIS[plat].tem_entrega_direta || plat === "todas");
  function desenhar() {
    $("#novidades").hidden = true;
    $("#plats").replaceChildren(...PLATS.map(k => el("button", { class: "plat", type: "button", "data-plat": k, "aria-pressed": k === plat ? "true" : "false" },
      k === "todas" ? "Todas" : PERFIS[k].loja)));
    const p = plat === "todas" ? TODAS : PERFIS[plat], agora = new Date();
    const abas = abasDe();
    if (!abas.includes(aba)) aba = abas[0];
    $("#store").textContent = p.loja + " · pós-venda";
    const daqui = daPlat(), c = { decidir: 0, andamento: 0, validacao: 0, entrega_direta: 0, historico: 0, urgentes: 0 };
    for (const d of daqui) { c[abaNova(d)] = (c[abaNova(d)] || 0) + 1; if (d.etapa !== "encerrado" && Logica.urgente(d, agora)) c.urgentes += 1; }
    $("#c-decidir").textContent = c.decidir; $("#c-urg").textContent = c.urgentes;
    desenharAvisos();
    $("#tabs").replaceChildren(...abas.map(k => el("button", { class: "tab", role: "tab", type: "button", "data-aba": k, "aria-selected": k === aba ? "true" : "false" },
      ABAS[k] || k, " ", el("span", { class: "n" }, k === "decidir" || k === "entrega_direta" || k === "validacao" ? (c[k] || "") : ""))));
    const v = $("#view"); v.replaceChildren();
    if (!carregado) return v.append(el("div", { class: "empty" }, el("h2", {}, "Carregando casos…"), "O Mac manda os casos a cada 15 minutos."));
    if (aba === "planilhas") return renderPlanilhas(v);
    const lista = daqui.filter(d => abaNova(d) === aba);
    if (aba === "historico") return renderHistorico(v, lista);
    if (!lista.length) return vazio(v, VAZIO[aba] || "Nada aqui.");
    if (aba === "andamento") {
      const semana = Date.now() - 7 * 86400e3, recente = d => new Date(ultimoEvento(d)).getTime() >= semana;
      for (const [k, rot] of Object.entries(PERFIS.shopee.etapas)) {
        const daEtapa = lista.filter(d => d.etapa === k);
        if (k !== "mensagem") { secao(v, rot, null, Logica.ordenar(daEtapa, agora)); continue; }
        secao(v, rot, "Conversas com movimento nos últimos 7 dias.", Logica.ordenar(daEtapa.filter(recente), agora));
        const quietas = daEtapa.filter(d => !recente(d));
        if (quietas.length) { const det = el("details", { class: "secao" }, el("summary", {}, `Conversas sem pendência (${quietas.length}) — fecham sozinhas depois de 30 dias`));
          det.addEventListener("toggle", () => { if (det.open && det.children.length === 1) det.append(...quietas.slice(0, 150).map(cartao)); }, { once: false }); v.append(det); }
      }
      secao(v, "Outros", null, lista.filter(d => !(d.etapa in PERFIS.shopee.etapas)));
    } else if (aba === "validacao") {
      const lim = d => (d.validacao && d.validacao.limite) || "9999";
      v.append(...lista.slice().sort((a, b) => lim(a).localeCompare(lim(b))).map(cartao));
    } else v.append(...Logica.ordenar(lista, agora).map(cartao));
  }
  // Controles e avisos saíram daqui (operador 12/12): ⚙️ Controles e o sininho 🔔 na tela inicial do estoque.
  function desenharAvisos() { $("#avisos").replaceChildren(); }
  function renderPlanilhas(v) {
    const NOMES = [["planilha_pendencias", "Pendências da Entrega Direta"], ["planilha_erros", "Erros de expedição"], ["planilha_creditos", "Créditos"], ["planilha_validacoes", "Validações do Renato"]];
    for (const [k, n] of NOMES) {
      const linhas = (extras[k] || []).slice().reverse(), cols = linhas.length ? Object.keys(linhas[0]) : [];
      v.append(el("details", { class: "secao ia" }, el("summary", {}, `${n} (${linhas.length})`),
        linhas.length ? el("div", { class: "rolagem" }, el("table", {}, el("thead", {}, el("tr", {}, cols.map(c => el("th", {}, c)))),
          el("tbody", {}, linhas.map(l => el("tr", {}, cols.map(c => el("td", {}, l[c] == null ? "" : String(l[c])))))))) : el("p", { class: "nota" }, "Vazia.")));
    }
  }
  function renderHistorico(v, lista) {
    const caixa = el("div", { class: "list" });
    const filtrar = () => {
      const q = busca.trim().toLowerCase();
      const achados = lista.filter(d => !q || String(d.pedido || "").toLowerCase().includes(q) || String(d.caso_id || d.id).toLowerCase().includes(q))
        .sort((a, b) => ultimoEvento(b).localeCompare(ultimoEvento(a))).slice(0, 80);
      caixa.replaceChildren(...(achados.length ? achados.map(cartao) : [el("div", { class: "empty" }, el("h2", {}, q ? "Nenhum caso com esse pedido." : VAZIO.historico))]));
    };
    const campo = el("input", { type: "search", class: "busca campo-busca", placeholder: "Buscar por pedido", "aria-label": "Buscar por pedido" });
    campo.value = busca;
    campo.style.cssText = "width:100%;box-sizing:border-box;font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink)";
    campo.addEventListener("input", () => { busca = campo.value; filtrar(); });
    v.append(el("div", { class: "secao" }, el("p", {}, "Casos encerrados. Os envios automáticos têm o selo \"auto\".")), campo, caixa);
    filtrar();
  }
  // Evolução da IA: o que o operador fez com as sugestões, por confiança e por semana.
  function painelIA(v) {
    const r = Logica.resumoIA(docs, plat);
    const pct = (n, t) => t ? Math.round(100 * n / t) + "%" : "—";
    const NIVEIS = [["ALTA", "Alta"], ["MEDIA", "Média"], ["BAIXA", "Baixa"], ["NOVO", "Caso novo"], ["SEM", "Sem nota"]];
    const cols = ["Mensagens", "Sem mexer", "Ajuste leve", "Reescrito", "Editado*", "Recusado / não responder", "Automático"];
    const linha = (nome, c) => el("tr", {}, el("td", {}, nome), el("td", {}, String(c.mensagens)),
      el("td", {}, pct(c.sem_edicao, c.mensagens - c.auto)), el("td", {}, String(c.ajuste_leve)), el("td", {}, String(c.reescrito)),
      el("td", {}, String(c.editado)), el("td", {}, String(c.recusado + c.sem_acao)), el("td", {}, String(c.auto)));
    const tabela = (titulo, linhas) => el("div", { class: "rolagem" }, el("table", {},
      el("thead", {}, el("tr", {}, [titulo, ...cols].map(t => el("th", {}, t)))), el("tbody", {}, linhas)));
    const box = el("section", { class: "secao ia" }, el("h2", {}, "Evolução da IA"));
    if (!r.total.mensagens) { box.append(el("p", { class: "nota" }, "Ainda não há decisões nesta plataforma.")); v.append(box); return; }
    box.append(
      el("p", { class: "nota" }, `${r.total.mensagens} mensagens decididas · ${pct(r.total.sem_edicao, r.total.mensagens - r.total.auto)} aprovadas sem mexer no texto · ${r.total.auto} saíram no automático.`),
      tabela("Confiança", NIVEIS.filter(([k]) => r.porConfianca[k]).map(([k, nome]) => linha(nome, r.porConfianca[k]))),
      tabela("Tipo de resposta", Object.keys(r.porCategoria).sort((a, b) => r.porCategoria[b].mensagens - r.porCategoria[a].mensagens)
        .map(k => linha(k.replace(/_/g, " "), r.porCategoria[k]))),
      tabela("Semana", r.semanas.slice(0, 8).map(c => linha(c.semana === "sem data" ? c.semana : "seg " + c.semana.slice(8, 10) + "/" + c.semana.slice(5, 7), c))),
      el("p", { class: "nota" }, "\"Sem mexer\" conta só as decididas pelo operador. Ajuste leve = texto ao menos 85% igual à sugestão. *Editado: mensagem antiga, de antes de a sugestão original ser guardada (30/10); sabemos que mudou, não quanto."));
    v.append(box);
  }

  function renderRelatorios(v) {
    painelIA(v);
    const meus = relatorios.filter(r => !r.plataforma || r.plataforma === plat);
    if (!meus.length) return v.append(el("section", { class: "secao" }, el("p", {}, "Nenhum relatório em PDF desta plataforma ainda.")));
    const nome = r => ({ despacho: "Erros de despacho", motoboys: "Prejuízo do mês com os motoboys", registros: "Registros do mês", renato: "Registro do Renato" }[r.tipo] || r.titulo || r.tipo || "Relatório");
    v.append(el("ul", { class: "reports" }, meus.map(r => el("li", {},
      el("a", { href: /^https:\/\//.test(r.pdf_asset_url || "") ? r.pdf_asset_url : "#", target: "_blank", rel: "noopener" }, nome(r) + " · " + (r.periodo || "")), r.plataforma ? null : el("span", { class: "pill", style: "margin-left:8px" }, "geral")))));
  }

  document.addEventListener("click", e => {
    const pb = e.target.closest("[data-plat]");
    if (pb) { plat = pb.dataset.plat; try { localStorage.setItem("cp-plat", plat); } catch (x) {} render(); return; }
    const b = e.target.closest("[data-aba]"); if (!b) return;
    aba = b.dataset.aba; try { localStorage.setItem("cp-aba3", aba); } catch (x) {}
    render();
  });
  setInterval(() => pedirRender(true), 60e3);

  // --- Dados (fase 1b): pv_listar a cada 60 s; cada gravação vira uma linha em pv_decisoes (pv_gravar); imagens pelo Drive.
  const API = location.hostname === "localhost" ? "/api-teste" : "https://script.google.com/macros/s/AKfycbx7lL3V6Q-HZq0x0SKEjXfhGTDTtnn78f8CTotzV72eD95AcAV9WBo2lKE6rrjoS-PbUw/exec";
  const lido = k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  const SENHA = lido("senha"), PERFIL = lido("perfil"), DISP = lido("disp");
  let relogio, parado = false, extras = {}, desde = null, controles = [];
  const casos = new Map(), decisoesDe = new Map();
  async function post(acao, corpo) {
    const r = await fetch(API, { method: "POST", body: JSON.stringify({ acao, senha: SENHA, dispositivo: DISP, ...(corpo || {}) }) });
    const j = await r.json(); if (j.erro) throw new Error(j.erro); return j;
  }
  function montarDocs() {
    docs = [...casos.values()].map(c => {
      const d = { ...JSON.parse(JSON.stringify(c.resumo)), historico: (c.resumo.ultimas || []).slice() };
      const reaberto = (d.erro_expedicao || {}).reaberto_em;  // operador 11/12: pergunta reaberta, a resposta de antes não vale
      for (const l of decisoesDe.get(c.id) || []) {
        const dd = JSON.parse(JSON.stringify(l.dados));
        if (reaberto && (dd.atualizado_em_central || "") <= reaberto) delete dd.erro_expedicao_resposta;
        mesclar(d, dd);
      }
      // Vencido (operador 08/12): o item não some; fica em Decidir com a etiqueta até a decisão dele (que vale mesmo atrasada)
      const agoraMs = Date.now(), semana = agoraMs - 7 * 86400e3;
      for (const x of d.partes || []) {
        const p = x.prazo ? new Date(x.prazo).getTime() : NaN, dec = (d.decisoes || {})[x.uid];
        const decidiuDepois = dec && dec.decidido_em && new Date(dec.decidido_em).getTime() > p;
        if (x.estado === "expirado" && p >= semana && d.etapa !== "encerrado" && !decidiuDepois) { x.estado = "pendente"; x._vencida = true; }
        else if (x.estado === "pendente" && p < agoraMs) x._vencida = true;
      }
      return d;
    });
  }
  async function carregar() {
    if (parado || (desde && document.hidden)) return;
    try {
      const r = await post("pv_listar", desde ? { desde, v: 2 } : { v: 2 });
      for (const c of r.casos) casos.set(c.id, c);
      if (r.ids) { const vivos = new Set(r.ids); for (const id of [...casos.keys()]) if (!vivos.has(id)) casos.delete(id); }
      for (const l of r.decisoes || []) { const a = decisoesDe.get(l.caso_id) || []; if (!a.some(x => x.em === l.em && JSON.stringify(x.dados) === JSON.stringify(l.dados))) a.push(l); decisoesDe.set(l.caso_id, a); }
      // 5 min para trás (revisão 1b): um lote gravado durante a consulta não se perde; repetir caso não faz mal
      const t = new Date(r.agora); t.setMinutes(t.getMinutes() - 5);
      const p2 = n => String(n).padStart(2, "0");
      extras = { ...extras, ...(r.extras || {}) }; controles = r.controles || controles; carregado = true; aviso("");
      desde = isNaN(t) ? r.agora : `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}T${p2(t.getHours())}:${p2(t.getMinutes())}:${p2(t.getSeconds())}.000`;
      montarDocs(); pedirRender(true);
    } catch (e) {
      if (["senha", "senha_vencida", "bloqueado"].includes(e.message)) { clearInterval(relogio); parado = true; return aviso("Sua senha mudou. Entre de novo na página do estoque."); }  // repetir bloquearia o aparelho
      aviso("Não consegui atualizar: " + e.message);
    }
  }
  db = { doc: caminho => ({ update: async dados => {
    const id = caminho.replace(/^casos\//, ""), c = casos.get(id) || [...casos.values()].find(x => x.resumo && x.resumo.id === id);
    const caso_id = c ? c.id : id;
    const r = await post("pv_gravar", { caso_id, dados });
    const a = decisoesDe.get(caso_id) || []; a.push({ em: r.em, caso_id, dados }); decisoesDe.set(caso_id, a); montarDocs();
  } }) };
  assets = { baixar: file_id => post("baixar", { file_id }).then(r => {
    if (!/^image\/(jpeg|png)$/.test(r.tipo || "")) throw new Error("não é foto");
    return URL.createObjectURL(new Blob([Uint8Array.from(atob(r.base64), c => c.charCodeAt(0))], { type: r.tipo })); }),
  upload: arquivo => new Promise((ok, falha) => {
    if (!["image/png", "image/jpeg"].includes(arquivo.type)) return falha(new Error("use imagem PNG ou JPG"));
    const ler = new FileReader();
    ler.onload = () => { const b64 = String(ler.result).split(",")[1];
      const tipo = arquivo.type;
      // url curta (blob:) só para a miniatura nesta tela; a decisão leva o id do Drive (o Mac baixa por ele)
      post("arquivo", { tipo, base64: b64 }).then(r => ok({ id: r.file_id, url: URL.createObjectURL(arquivo) })).catch(falha); };
    ler.onerror = () => falha(new Error("não li a imagem")); ler.readAsDataURL(arquivo);
  }) };
  meuId = "operador";
  if (PERFIL !== "admin" || !SENHA) {
    $("#view").replaceChildren(el("div", { class: "empty" }, el("h2", {}, "Entre como administrador na página do estoque."), el("a", { href: "../" }, "Ir para o estoque")));
  } else {
    render(); carregar(); relogio = setInterval(carregar, 60e3);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) carregar(); });
  }
})();
