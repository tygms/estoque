// Leitor de código da busca (operador 10/12): aponta a câmera para a etiqueta e devolve o código. Usa o leitor do próprio celular
// (BarcodeDetector); no iPhone, que não tem, usa o zxing-wasm guardado aqui no site (a imagem não sai do celular). Sem câmera, a busca
// digitada continua igual. O texto lido nunca vira HTML.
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

// achar(textos) → { codigo, achados }. Devolve { codigo, achados } ou null (fechou).
export function lerCodigo(achar) {
  return new Promise(async resolve => {
    let stream, parou = false, desde = 0, melhor = '';
    const el = document.createElement('div');
    el.className = 'cam leitor';
    const msg = document.createElement('div'); msg.className = 'leitor-msg'; msg.textContent = 'Aponte para o código da etiqueta';
    const video = document.createElement('video'); video.playsInline = video.muted = video.autoplay = true;
    const mira = document.createElement('div'); mira.className = 'leitor-mira';
    const topo = document.createElement('div'); topo.className = 'cam-topo';
    const x = document.createElement('button'); x.className = 'cam-fechar'; x.textContent = '✕'; x.setAttribute('aria-label', 'Fechar');
    topo.append(document.createElement('span'), x); el.append(video, mira, topo, msg);
    document.body.append(el);
    const sair = v => { if (parou) return; parou = true; if (stream) stream.getTracks().forEach(t => t.stop()); el.remove(); resolve(v); };
    x.onclick = () => sair(null);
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
    const olhar = async () => {
      if (parou) return;
      let textos = [];
      try { if (video.readyState >= 2) textos = (await leitor.detect(video)).map(c => c.rawValue); } catch (e) {}
      if (parou) return;
      if (textos.length) {
        const r = achar(textos);
        if (r.achados.length) { if (navigator.vibrate) navigator.vibrate(120); return sair(r); }
        if (r.codigo) { melhor = r.codigo; desde = desde || Date.now(); msg.textContent = 'Lendo…'; }
        else if (!desde) msg.textContent = 'Este não é o código do pedido. Tente outro da etiqueta.';
      }
      if (desde && Date.now() - desde > ESPERA) return sair({ codigo: melhor, achados: [] });
      setTimeout(olhar, 200);
    };
    olhar();
  });
}

// Teste do admin (operador 17/12): lê o código de uma imagem colada ou escolhida, com o mesmo zxing. Não achou de primeira:
// tenta menor, maior e girada um pouco (foto torta). Devolve [{ texto, formato }] (vazio: não leu nada).
export async function lerImagem(blob) {
  const z = await carregarZxing(), foto = await createImageBitmap(blob);
  const TENTATIVAS = [[1, 0], [0.5, 0], [2, 0], [1, 45], [1, -45], [1, 15], [1, -15]];
  try {
    for (const [escala, graus] of TENTATIVAS) {
      const base = Math.min(escala, 2400 / Math.max(foto.width, foto.height) * escala);  // celular grande: não passa de ~2400 px
      const l = Math.round(foto.width * base), a = Math.round(foto.height * base);
      if (l < 20 || a < 20) continue;
      const rad = graus * Math.PI / 180, cos = Math.abs(Math.cos(rad)), sen = Math.abs(Math.sin(rad));
      const tela = document.createElement('canvas'); tela.width = Math.round(l * cos + a * sen); tela.height = Math.round(l * sen + a * cos);
      const ctx = tela.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tela.width, tela.height);
      ctx.translate(tela.width / 2, tela.height / 2); ctx.rotate(rad); ctx.drawImage(foto, -l / 2, -a / 2, l, a);
      const r = (await z.readBarcodes(ctx.getImageData(0, 0, tela.width, tela.height),
        { formats: FORMATOS_ZXING, tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 8 })).filter(c => c.isValid);
      if (r.length) return r.map(c => ({ texto: c.text, formato: c.format }));
    }
    return [];
  } finally { foto.close && foto.close(); }
}
