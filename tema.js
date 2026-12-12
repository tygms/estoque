// Modo noturno (operador 12/12), parecido com o do Mac. Segue o celular/computador; o botão 🌙/☀️ do topo troca e fica
// guardado neste aparelho. Carregar no <head> (sem defer) para a página já abrir na cor certa.
(function () {
  var CHAVE = 'tema', raiz = document.documentElement;
  var sistema = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function escolhido() { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } }
  function escuro() { var t = escolhido(); return t ? t === 'escuro' : !!(sistema && sistema.matches); }
  function aplicar() {
    var d = escuro();
    raiz.setAttribute('data-tema', d ? 'escuro' : 'claro');
    raiz.setAttribute('data-theme', d ? 'dark' : 'light');  // a Central usa data-theme
    var b = document.getElementById('bt-tema');
    if (b) { b.textContent = d ? '☀️' : '🌙'; b.setAttribute('aria-label', d ? 'Modo claro' : 'Modo noturno'); b.title = b.getAttribute('aria-label'); }
  }
  aplicar();
  if (sistema && sistema.addEventListener) sistema.addEventListener('change', aplicar);
  function botao() {
    if (document.getElementById('bt-tema')) return;
    var b = document.createElement('button');
    b.id = 'bt-tema'; b.type = 'button'; b.className = 'bt-tema';
    b.onclick = function () { try { localStorage.setItem(CHAVE, escuro() ? 'claro' : 'escuro'); } catch (e) {} aplicar(); };
    var h = document.querySelector('header .topo-bt') || document.querySelector('header > span:last-child') || document.querySelector('header');
    if (h) h.appendChild(b); else { b.classList.add('solto'); document.body.appendChild(b); }
    aplicar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botao); else botao();
})();
