// Leitor de código da busca (operador 10/12): aponta a câmera para a etiqueta e devolve o código. Usa o leitor do próprio celular
// (BarcodeDetector); sem ele ou sem câmera, a busca digitada continua igual. O texto lido nunca vira HTML.
const FORMATOS = ['code_128', 'qr_code', 'data_matrix', 'pdf417', 'itf', 'code_39', 'codabar', 'ean_13'];
const ESPERA = 2000;  // viu um código de devolução que não está na lista: ainda tenta os outros da etiqueta antes de desistir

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
    if (!('BarcodeDetector' in window)) return aviso('Este celular não lê código pelo site. Feche e digite o código.');
    let leitor;
    try {
      const tem = await BarcodeDetector.getSupportedFormats();
      leitor = new BarcodeDetector({ formats: FORMATOS.filter(f => tem.includes(f)) });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
    } catch (e) { return aviso(`Não consegui abrir a câmera (${e.name}). Libere a câmera para este site, ou feche e digite o código.`); }
    if (parou) return stream.getTracks().forEach(t => t.stop());  // fechou antes de a câmera abrir
    video.srcObject = stream;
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
