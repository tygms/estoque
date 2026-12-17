// Leitor de código da busca (operador 10/12): aponta a câmera para a etiqueta e devolve o código. Usa o leitor do próprio celular
// (BarcodeDetector); no iPhone, que não tem, usa o zxing-wasm guardado aqui no site (a imagem não sai do celular). Sem câmera, a busca
// digitada continua igual. O texto lido nunca vira HTML.
import { atrasoNaoAcho, guardarTempo, pontoDeVolta, escalaDaArea, giroDaArea, GIROS_IMAGEM, realcar, juntarLidos, estadoNaoAcho } from './regras.js?v=202612171925';
const FORMATOS = ['code_128', 'qr_code', 'data_matrix', 'pdf417', 'itf', 'code_39', 'codabar', 'ean_13'];
const ESPERA = 2000;  // viu um código de devolução que não está na lista: ainda tenta os outros da etiqueta antes de desistir

// iPhone: só baixa (uma vez) quando a pessoa abre o leitor. Trocar de versão = trocar o nome da pasta.
const ZXING = './zxing-3.1.8/';
const FORMATOS_ZXING = ['Code128', 'QRCode', 'DataMatrix', 'PDF417', 'ITF', 'Code39', 'Codabar', 'EAN13'];
let zxing;
function carregarZxing() {
  if (!zxing) zxing = (async () => {
    const z = await import(`${ZXING}reader/index.js`);
    await z.prepareZXingModule({ overrides: { locateFile: f => new URL(`${ZXING}reader/${f}`, import.meta.url).href }, fireImmediately: true });
    return z;
  })().catch(e => { zxing = null; throw e; });
  return zxing;
}
async function leitorZxing() {
  const z = await carregarZxing(), tela = document.createElement('canvas'), ctx = tela.getContext('2d', { willReadFrequently: true });
  return { detect: async video => {
    const [l, a] = [video.videoWidth, video.videoHeight];
    if (!l || !a) return [];
    if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
    ctx.drawImage(video, 0, 0);
    const r = await z.readBarcodes(ctx.getImageData(0, 0, l, a),
      { formats: FORMATOS_ZXING, tryHarder: true, tryRotate: true, tryInvert: false, maxNumberOfSymbols: 8 });
    return r.filter(c => c.isValid).map(c => ({ rawValue: c.text }));
  } };
}
async function fazerLeitor() {
  if ('BarcodeDetector' in window) {
    try {
      const tem = await BarcodeDetector.getSupportedFormats(), formats = FORMATOS.filter(f => tem.includes(f));
      if (formats.includes('code_128') && formats.includes('qr_code')) return new BarcodeDetector({ formats });
    } catch (e) {}
  }
  return leitorZxing();
}

// achar(textos) → { codigo, achados }. Devolve { codigo, achados, lidos } ou null (fechou sem ler nada). lidos = todos os textos que a
// câmera viu (operador 17/12: o pacote sem pedido leva todos). Fechou depois de ver algo: { codigo: '', achados: [], lidos, fechou: true }.
// opcoes.naoAcho (texto do botão, "Chegou pacote", operador 17/12): botão na câmera desde que abre (mesmo sem ler nada); ~6 s sem achar → em destaque.
// Tocar nele fecha a câmera e devolve { codigo, achados: [], lidos, naoAcho: true }.
export function lerCodigo(achar, opcoes = {}) {
  return new Promise(async resolve => {
    let stream, parou = false, desde = 0, melhor = '', vistos = [], semAchar = 0;
    const el = document.createElement('div');
    el.className = 'cam leitor';
    const msg = document.createElement('div'); msg.className = 'leitor-msg'; msg.textContent = 'Aponte para o código da etiqueta';
    const video = document.createElement('video'); video.playsInline = video.muted = video.autoplay = true;
    const mira = document.createElement('div'); mira.className = 'leitor-mira';
    const topo = document.createElement('div'); topo.className = 'cam-topo';
    const x = document.createElement('button'); x.className = 'cam-fechar'; x.textContent = '✕'; x.setAttribute('aria-label', 'Fechar');
    topo.append(document.createElement('span'), x); el.append(video, mira, topo, msg);
    const naoAcho = opcoes.naoAcho ? document.createElement('button') : null;
    if (naoAcho) { naoAcho.className = 'leitor-naoacho'; naoAcho.textContent = opcoes.naoAcho; naoAcho.hidden = true; el.append(naoAcho); }
    const TEMPOS = 'tempos_leitura';  // 17/12: quanto uma leitura boa leva neste aparelho (para o atraso do botão)
    const tempos = (() => { try { return JSON.parse(localStorage.getItem(TEMPOS) || '[]'); } catch (e) { return []; } })();
    const atraso = atrasoNaoAcho(tempos);
    const pintarNaoAcho = () => { if (!naoAcho) return; const e = estadoNaoAcho(semAchar, Date.now(), atraso); naoAcho.hidden = !e; naoAcho.classList.toggle('destaque', e === 'destaque'); };
    document.body.append(el);
    const sair = v => { if (parou) return; parou = true; if (stream) stream.getTracks().forEach(t => t.stop()); el.remove(); resolve(v && { ...v, lidos: vistos }); };
    x.onclick = () => sair(vistos.length ? { codigo: '', achados: [], fechou: true } : null);
    if (naoAcho) naoAcho.onclick = () => sair({ codigo: melhor, achados: [], naoAcho: true });
    const aviso = t => { msg.textContent = t; mira.hidden = true; };
    let leitor;
    const pronto = fazerLeitor().catch(() => null);  // vai carregando enquanto a câmera abre
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
    } catch (e) { return aviso(`Não consegui abrir a câmera (${e.name}). Libere a câmera para este site, ou feche e digite o código.`); }
    if (parou) return stream.getTracks().forEach(t => t.stop());  // fechou antes de a câmera abrir
    video.srcObject = stream;
    video.play().catch(() => {});
    leitor = await pronto;
    if (parou) return;
    if (!leitor) return aviso('Não consegui carregar o leitor. Veja a internet e tente de novo, ou feche e digite o código.');
    semAchar = Date.now();  // 17/12 (operador): conta da câmera pronta; o botão aparece depois do tempo médio de leitura + 6 s, mesmo sem ler nada
    const olhar = async () => {
      if (parou) return;
      let textos = [];
      try { if (video.readyState >= 2) textos = (await leitor.detect(video)).map(c => c.rawValue); } catch (e) {}
      if (parou) return;
      if (textos.length) {
        vistos = juntarLidos(vistos, textos);
        const r = achar(textos);
        if (r.achados.length) { if (navigator.vibrate) navigator.vibrate(120); try { if (semAchar) localStorage.setItem(TEMPOS, JSON.stringify(guardarTempo(tempos, Date.now() - semAchar))); } catch (e) {} return sair(r); }
        if (r.codigo) { melhor = r.codigo; desde = desde || Date.now(); msg.textContent = 'Lendo…'; }
        else if (!desde) msg.textContent = 'Este não é o código do pedido. Tente outro da etiqueta.';
      }
      pintarNaoAcho();
      if (desde && Date.now() - desde > ESPERA) return sair({ codigo: melhor, achados: [] });
      setTimeout(olhar, 200);
    };
    olhar();
  });
}

// Teste do admin (operador 17/12): lê os códigos de uma imagem colada ou escolhida, com o mesmo zxing. Lê a imagem inteira de vários
// jeitos (menor, maior, girada um pouco: foto torta) e junta tudo o que achou. Devolve [{ texto, formato, pos }] (pos = 4 cantos já na
// imagem de verdade; pode repetir: a tela tira as repetições com listaLidos). Vazio: não leu nada.
const LIMITE = 2400;  // celular grande: a tela do leitor não passa de ~2400 px
// Teste do admin: todos os códigos de barras (AllLinear) e os 2D das etiquetas. A câmera do Renato segue com FORMATOS_ZXING.
const FORMATOS_TESTE = ['AllLinear', 'QRCode', 'DataMatrix', 'PDF417', 'Aztec'];
async function tentativa(z, foto, escala, graus, rec, realce) {
  const base = Math.min(escala, LIMITE / Math.max(rec.l, rec.a) * escala);
  const l = Math.round(rec.l * base), a = Math.round(rec.a * base);
  if (l < 20 || a < 20) return [];
  const rad = graus * Math.PI / 180, cos = Math.abs(Math.cos(rad)), sen = Math.abs(Math.sin(rad));
  const tela = document.createElement('canvas'); tela.width = Math.round(l * cos + a * sen); tela.height = Math.round(l * sen + a * cos);
  const ctx = tela.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(tela.width / 2, tela.height / 2); ctx.rotate(rad); ctx.drawImage(foto, rec.x, rec.y, rec.l, rec.a, -l / 2, -a / 2, l, a);
  const dados = ctx.getImageData(0, 0, tela.width, tela.height);
  if (realce) realcar(dados.data);  // foto com brilho: cinza e contraste esticado
  const r = (await z.readBarcodes(dados, { formats: FORMATOS_TESTE, tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true,
    tryDenoise: !!realce, maxNumberOfSymbols: 20 })).filter(c => c.isValid);
  const conta = { base, graus, l, a, W: tela.width, H: tela.height, ox: rec.x, oy: rec.y };
  const volta = p => p && pontoDeVolta(p, conta);
  return r.map(c => ({ texto: c.text, formato: c.format, pos: c.position && {
    topLeft: volta(c.position.topLeft), topRight: volta(c.position.topRight), bottomRight: volta(c.position.bottomRight), bottomLeft: volta(c.position.bottomLeft) } }));
}
// tentativas: [escala, graus, realce]. todas = false: para no primeiro giro que leu.
async function lerEm(blob, rec, tentativas, todas) {
  const z = await carregarZxing(), foto = await createImageBitmap(blob), lidos = [];
  try {
    const r = rec || { x: 0, y: 0, l: foto.width, a: foto.height };
    const feitas = new Set();
    for (const [escala, graus, realce] of tentativas) {
      const igual = Math.min(escala, LIMITE / Math.max(r.l, r.a) * escala) + '|' + graus + '|' + !!realce;  // foto grande: 1x e 2x dão o mesmo
      if (feitas.has(igual)) continue; feitas.add(igual);
      lidos.push(...await tentativa(z, foto, escala, graus, r, realce));
      if (lidos.length && !todas) break;
    }
    return lidos;
  } finally { foto.close && foto.close(); }
}
export const lerImagem = blob => lerEm(blob, null, GIROS_IMAGEM, true);
// Só um pedaço da imagem (rec = { x, y, l, a } da imagem de verdade; o quadrado do toque vem com `lado`): aumenta até ~1000 px,
// tenta reto, em pé, de cabeça para baixo e um pouco torto; depois tudo de novo com contraste. Para no primeiro que ler.
export const lerPonto = (blob, rec) => {
  const r = { x: rec.x, y: rec.y, l: rec.l || rec.lado, a: rec.a || rec.lado }, e = escalaDaArea(r.l, r.a);
  return lerEm(blob, r, giroDaArea().map(t => [e, t.graus, t.realce]), false);
};
