// Interações reais do site (navbar, menu mobile, carrossel de formações,
// vídeo do hero). Adaptado da referência processada (Gaia).

// Vídeo do hero — autoplay em todos os dispositivos (mesmo padrão da Gaia),
// exceto pra quem pede "reduzir movimento" no sistema: fica parado no poster.
// O vídeo do papel rasgado (.rasgo__video) fica fora da 1ª tela: sem autoplay
// e com preload="none" no HTML, só baixa e toca quando entra na tela (e pausa
// quando sai). Antes ele baixava os 2,8 MB inteiros ao abrir a Home.
const rasgoVideos = document.querySelectorAll('.rasgo__video, .pv-palco__video');
if (rasgoVideos.length && 'IntersectionObserver' in window
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const vigia = new IntersectionObserver((entradas) => {
    entradas.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) { target.muted = true; target.play().catch(() => {}); }
      else target.pause();
    });
  }, { rootMargin: '200px 0px' });
  rasgoVideos.forEach((v) => vigia.observe(v));
}
// Vídeo de fundo do topo pausa quando sai da tela e volta quando reaparece
// (15/10/2026): antes ele seguia decodificando 1080p durante a página toda,
// o que pesa na rolagem.
const videosDeFundo = document.querySelectorAll('.hero__video, .page-hero__video');
if (videosDeFundo.length && 'IntersectionObserver' in window
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const vigiaFundo = new IntersectionObserver((entradas) => {
    entradas.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    });
  });
  videosDeFundo.forEach((v) => vigiaFundo.observe(v));
}
document.querySelectorAll('.hero__video, .page-hero__video').forEach((heroVideo) => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  heroVideo.muted = true;
  if (prefersReducedMotion) {
    heroVideo.pause();
    heroVideo.removeAttribute('autoplay');
  } else {
    heroVideo.play().catch(() => {});
  }
});

// Navbar: transparente → sólida ao rolar
const navbar = document.getElementById('navbar');
function updateNavbar() {
  if (!navbar) return;
  navbar.classList.toggle('scrolled', window.scrollY > 80);
}
window.addEventListener('scroll', updateNavbar, { passive: true });
updateNavbar();

// Dropdown desktop — suporta múltiplos itens de dropdown na mesma página.
// (17/09/2026) O gatilho voltou a ser <a href>: o Dr. Decildo reclamou que
// clicar em "Práticas Restaurativas" não ia a lugar nenhum. Agora o mouse
// abre no hover (CSS) e o clique navega pra página; em tela de toque o 1º
// toque abre e o 2º navega; no teclado, seta pra baixo/espaço abre e Enter
// navega. Escape e clique fora fecham.
const toque = window.matchMedia('(pointer: coarse)');
document.querySelectorAll('.navbar__item--dropdown').forEach((dropdownItem) => {
  const dropdownBtn = dropdownItem.querySelector('.navbar__link--dropdown');
  if (!dropdownBtn) return;
  const abrir = (foco) => {
    dropdownItem.classList.add('open');
    dropdownBtn.setAttribute('aria-expanded', 'true');
    if (foco) { const primeiro = dropdownItem.querySelector('.navbar__dropdown-link'); if (primeiro) primeiro.focus(); }
  };
  const fechar = () => {
    dropdownItem.classList.remove('open');
    dropdownBtn.setAttribute('aria-expanded', 'false');
  };
  dropdownBtn.addEventListener('click', (e) => {
    if (toque.matches && !dropdownItem.classList.contains('open')) {
      e.preventDefault();
      abrir(false);
    }
  });
  dropdownBtn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); abrir(true); }
  });
  dropdownItem.addEventListener('focusout', (e) => {
    if (!dropdownItem.contains(e.relatedTarget)) fechar();
  });
  document.addEventListener('click', (e) => {
    if (!dropdownItem.contains(e.target)) fechar();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dropdownItem.classList.contains('open')) {
      fechar();
      dropdownBtn.focus();
    }
  });
});

// Menu mobile
const mobileMenu = document.getElementById('mobileMenu');
const menuBtn = document.getElementById('menuBtn');
const closeBtn = document.getElementById('closeBtn');
const overlay = document.getElementById('overlay');

function openMenu() {
  // O cartão nasce do tamanho e no lugar da nav e se desdobra pra baixo
  const barra = document.querySelector('.navbar__container')?.getBoundingClientRect();
  if (barra && barra.height) {
    const lado = document.documentElement.clientWidth - barra.right;
    mobileMenu.style.setProperty('--mm-top', Math.max(barra.top, 0) + 'px');
    mobileMenu.style.setProperty('--mm-lado', lado + 'px');
    mobileMenu.style.setProperty('--mm-larg', barra.width + 'px');
    mobileMenu.style.setProperty('--mm-barra', barra.height + 'px');
  }
  mobileMenu.classList.add('active');
  menuBtn.querySelector('i')?.classList.replace('fa-bars', 'fa-xmark');
  overlay.classList.add('active');
  document.body.classList.add('no-scroll');
  menuBtn.setAttribute('aria-expanded', 'true');
  mobileMenu.setAttribute('aria-hidden', 'false');
}
function closeMenu() {
  // O foco sai antes do menu ser escondido. Se o foco continuasse dentro dele,
  // o Chrome ignora o aria-hidden ("Blocked aria-hidden on an element because
  // its descendant retained focus") e o menu fechado segue sendo anunciado
  // pra leitor de tela. Mesma saída do dropdown da navbar, que devolve o foco
  // pro botão que o abriu.
  if (mobileMenu.contains(document.activeElement)) menuBtn.focus();
  // volta o recorte (sem animar) antes de recolher: de "sem recorte" não há o que interpolar
  if (mobileMenu.classList.contains('is-assentado')) {
    mobileMenu.style.transition = 'none';
    mobileMenu.classList.remove('is-assentado');
    void mobileMenu.offsetHeight;
    mobileMenu.style.transition = '';
  }
  mobileMenu.classList.remove('active');
  menuBtn.querySelector('i')?.classList.replace('fa-xmark', 'fa-bars');
  overlay.classList.remove('active');
  document.body.classList.remove('no-scroll');
  menuBtn.setAttribute('aria-expanded', 'false');
  mobileMenu.setAttribute('aria-hidden', 'true');
}
// Subitens dentro de cada item (27/11): o HTML traz os grupos soltos abaixo
// dos 6 links; aqui cada lista vai pra dentro do item de mesmo nome e abre
// pela seta. Um aberto por vez; o da página atual já vem aberto.
(function () {
  const links = mobileMenu?.querySelector('.mobile-menu__links');
  if (!links) return;
  const logo = mobileMenu.querySelector('.mobile-menu__logo');
  if (logo) {
    logo.removeAttribute('width'); logo.removeAttribute('height');
    logo.src = logo.getAttribute('src').replace('ibpr-simbolo', 'ibpr-logo-nova');
  }
  const grupos = [];
  const abre = (alvo) => grupos.forEach((g) => {
    const aberto = g === alvo;
    g.caixa.classList.toggle('is-aberto', aberto);
    g.botao.setAttribute('aria-expanded', String(aberto));
  });
  const pagina = location.pathname.split('/').pop() || 'index.html';
  let daPagina = null;
  mobileMenu.querySelectorAll('.mobile-menu__section-label').forEach((rotulo, i) => {
    const lista = rotulo.nextElementSibling;
    const nome = rotulo.textContent.trim();
    const link = [...links.querySelectorAll('.mobile-menu__link')].find((a) => a.textContent.trim() === nome);
    if (!link || !lista?.classList.contains('mobile-menu__service-list')) return;
    const caixa = document.createElement('div');
    caixa.className = 'mobile-menu__grupo';
    caixa.id = 'mm-grupo-' + i;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'mobile-menu__abrir';
    botao.setAttribute('aria-controls', caixa.id);
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-label', 'Mostrar itens de ' + nome);
    /* desenho próprio: o ícone da fonte ficava fora do centro e saía mais ao girar */
    botao.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
    /* a página em que a pessoa está fica marcada também entre os subitens */
    lista.querySelectorAll('a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!href.includes('#') && href.split('/').pop() === pagina) a.setAttribute('aria-current', 'page');
    });
    caixa.appendChild(lista);
    link.parentElement.append(botao, caixa);
    rotulo.hidden = true;
    const grupo = { caixa, botao };
    grupos.push(grupo);
    botao.addEventListener('click', () => abre(botao.getAttribute('aria-expanded') === 'true' ? null : grupo));
    const temPagina = [...lista.querySelectorAll('a')].some((a) => (a.getAttribute('href') || '').split('#')[0].split('/').pop() === pagina);
    if (temPagina || link.classList.contains('is-active')) daPagina = grupo;
  });
  if (daPagina) abre(daPagina);
})();

mobileMenu?.addEventListener('transitionend', (e) => {
  if (e.target === mobileMenu && e.propertyName === 'clip-path' && mobileMenu.classList.contains('active')) mobileMenu.classList.add('is-assentado');
});
menuBtn?.addEventListener('click', openMenu);
closeBtn?.addEventListener('click', closeMenu);
overlay?.addEventListener('click', closeMenu);
document.querySelectorAll('.mobile-menu__link, .mobile-menu__service-link, .mobile-menu__cta')
  .forEach(link => link.addEventListener('click', closeMenu));

// Foco preso dentro do menu enquanto ele está aberto (é um dialog que
// cobre a página): Tab no último item volta pro primeiro, Shift+Tab no
// primeiro vai pro último. Sem isto o foco vazava pro conteúdo escondido.
mobileMenu?.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const focaveis = [...mobileMenu.querySelectorAll('a[href], button:not([disabled])')]
    .filter(el => el.offsetParent !== null);
  if (!focaveis.length) return;
  const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
  if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
  else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
});

// Deslizar pra direita fecha o menu (gesto natural numa gaveta que veio da
// direita). Só conta um arrasto claramente horizontal, de 60px ou mais.
let toqueX = null, toqueY = null;
mobileMenu?.addEventListener('touchstart', (e) => {
  toqueX = e.touches[0].clientX; toqueY = e.touches[0].clientY;
}, { passive: true });
mobileMenu?.addEventListener('touchend', (e) => {
  if (toqueX === null) return;
  const dx = e.changedTouches[0].clientX - toqueX;
  const dy = Math.abs(e.changedTouches[0].clientY - toqueY);
  toqueX = toqueY = null;
  if (dx > 60 && dx > dy * 1.5) closeMenu();
}, { passive: true });
// O menu é role="dialog" e trava o scroll do body, então Escape tem que sair
// dele. Mesmo padrão do dropdown da navbar, acima.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobileMenu?.classList.contains('active')) {
    closeMenu();
  }
});

// Carrossel de Formações — trilho em loop movido por transform.
//
// São 4 formações e cabem até 3 na tela ao mesmo tempo. Num carrossel
// comum isso deixaria só 2 posições de parada reais, e um ponto por card
// nunca funcionaria (os últimos seriam inalcançáveis). Clonando os cards
// uma vez, o trilho nunca "acaba": qualquer card pode assumir a primeira
// posição, os 4 pontos viram posições de verdade e as setas nunca morrem
// numa ponta. Ao passar do último card real, a posição volta pro começo
// sem transição — visualmente contínuo.
(function () {
  const track = document.getElementById('servicesTrack');
  const viewport = track?.closest('.services__viewport');
  if (!track || !viewport) return;

  const cards = Array.from(track.querySelectorAll('.service-card'));
  const dots = Array.from(document.querySelectorAll('.services__dot'));
  const prevBtn = document.querySelector('.services__arrow--prev');
  const nextBtn = document.querySelector('.services__arrow--next');
  const total = cards.length;
  if (!total) return;

  // Clones só pra dar continuidade visual ao trilho — escondidos de
  // leitor de tela e fora da navegação por teclado, pra não duplicar
  // os links das formações.
  cards.forEach((card) => {
    const clone = card.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('a').forEach((a) => a.setAttribute('tabindex', '-1'));
    track.appendChild(clone);
  });

  const DURATION = 550; // precisa bater com a transição de .services__track

  // pos  = posição física no trilho, de 0 a `total`. A posição `total`
  //        mostra os clones e é visualmente idêntica à 0 — é ela que
  //        permite a volta ao primeiro card sem salto.
  // atual = o card em destaque (0 a total-1), o que os pontos refletem.
  let pos = 0;
  let atual = 0;
  let normalizeTimer = null;

  // Passo = largura real do card + gap, medido do DOM em vez de suposto
  // por breakpoint — assim o JS acompanha qualquer mudança de tamanho no
  // CSS sem precisar ser editado junto.
  function step() {
    const gap = parseFloat(getComputedStyle(track).gap) || 0;
    return cards[0].getBoundingClientRect().width + gap;
  }

  function place(animate) {
    if (!animate) track.style.transition = 'none';
    track.style.transform = `translate3d(${-pos * step()}px, 0, 0)`;
    if (!animate) {
      void track.offsetWidth; // força o reflow antes de devolver a transição
      track.style.transition = '';
    }
  }

  function updateDots() {
    dots.forEach((dot, i) => dot.classList.toggle('services__dot--active', i === atual));
  }

  // Troca a posição emprestada (`total`, sobre os clones) pela equivalente
  // real (0). Sem transição, então a volta ao início não aparece.
  function normalize() {
    if (pos === total) { pos = 0; place(false); }
  }

  // Encerra na hora qualquer animação ainda em curso, pra um clique novo
  // nunca ser engolido nem partir de um estado intermediário.
  function finishPending() {
    if (normalizeTimer) { clearTimeout(normalizeTimer); normalizeTimer = null; place(false); }
    normalize();
  }

  function schedule() {
    normalizeTimer = setTimeout(() => { normalizeTimer = null; normalize(); }, DURATION + 70);
  }

  function move(dir) {
    finishPending();
    let target = pos + dir;
    // indo pra trás a partir do primeiro card: pula (sem transição) pra
    // posição emprestada no fim e anima de lá, então a volta é contínua.
    if (target < 0) { pos = total; place(false); target = total - 1; }
    pos = target;
    atual = ((target % total) + total) % total;
    place(true);
    updateDots();
    schedule();
  }

  function goTo(i) {
    if (i === atual) return;
    finishPending();
    pos = i;
    atual = i;
    place(true);
    updateDots();
    schedule();
  }

  prevBtn?.addEventListener('click', () => move(-1));
  nextBtn?.addEventListener('click', () => move(1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => goTo(i)));

  // Arrastar com dedo/mouse
  let dragStartX = null;
  viewport.addEventListener('pointerdown', (e) => { dragStartX = e.clientX; });
  window.addEventListener('pointerup', (e) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    dragStartX = null;
    if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => place(false), 120);
  }, { passive: true });

  place(false);
  updateDots();
})();

// Soluções — nav fixa acompanhando os painéis.
//
// A versão anterior usava IntersectionObserver com rootMargin
// '-45% 0px -45% 0px', ou seja, decidia o item ativo pela faixa central da
// viewport. Só que a nav é sticky em top:13rem — ela vive no ALTO da tela,
// não no meio. Eram dois referenciais diferentes, e o painel cruzava o meio
// da tela bem antes de chegar ao lado da nav: em 22% das posições de rolagem
// o item aceso descrevia um painel que ainda não estava ali (a nav acendia
// "Construir respostas" enquanto "Fortalecer relações" continuava ao lado).
//
// Agora a referência é a própria nav: vence o painel que mais se sobrepõe à
// faixa vertical que ela ocupa. Como é medição direta a cada quadro, e não
// evento de cruzamento, o estado é sempre determinístico (exatamente um
// ativo, nunca dois nem nenhum) e não há como "perder" um painel numa
// rolagem rápida. Além do item ativo, publica --solucao-progresso (0→1),
// que preenche a barra lateral conforme o painel atravessa a nav — é o que
// faz a coluna parecer acompanhar as imagens em vez de saltar entre elas.
(function () {
  const nav = document.getElementById('solucoesNav');
  const panelsWrap = document.getElementById('solucoesPanels');
  if (!nav || !panelsWrap) return;

  const navItems = Array.from(nav.querySelectorAll('.solucoes__nav-item'));
  const panels = Array.from(panelsWrap.querySelectorAll('.solucoes__panel'));
  if (!navItems.length || !panels.length) return;

  // No mobile a nav não é sticky e os 3 itens já vêm abertos (ver
  // components.css, max-width 899px) — ali não existe "painel ao lado".
  const desktop = window.matchMedia('(min-width: 900px)');
  const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Só liga o realce recíproco nos painéis se o JS realmente rodou: sem
  // esta classe o CSS não escurece nada, então a seção continua legível
  // caso o script falhe.
  panelsWrap.classList.add('has-spy');

  let atual = -1;
  let agendado = false;

  function aplicar(indice, progresso) {
    if (indice !== atual) {
      atual = indice;
      navItems.forEach((item, i) => {
        const on = i === indice;
        item.classList.toggle('is-active', on);
        item.setAttribute('aria-current', String(on));
      });
      panels.forEach((p, i) => p.classList.toggle('is-current', i === indice));
    }
    nav.style.setProperty('--solucao-progresso', progresso.toFixed(3));
  }

  // Onde a troca acontece, como fração da altura da nav a partir do topo
  // dela. Os painéis sobem, então a relação é INVERSA do que parece:
  // linha mais BAIXA (fração maior) = o item acende mais CEDO, porque a
  // divisa entre dois painéis cruza uma linha baixa antes de cruzar uma
  // alta. 0.5 é o centro, que reproduz o comportamento anterior.
  const ANCORA = 0.65;

  function medir() {
    agendado = false;
    if (!desktop.matches) return;

    const navR = nav.getBoundingClientRect();
    // A regra anterior era "vence quem mais cobre a caixa da nav". Fazendo a
    // conta com a nav em 537px e os painéis em 487px, a sobreposição de dois
    // vizinhos empata exatamente quando a divisa entre eles cruza o CENTRO
    // da nav — ou seja, o item só trocava no ponto 50/50 de cobertura.
    // Como se lê de cima pra baixo, o painel novo já parece "o atual" antes
    // disso, e é daí que vinha a sensação de atraso. Com ANCORA em 0.65 a
    // troca passa a acontecer quando o painel novo cobre ~35% da nav, uns
    // 80px de rolagem mais cedo, sem chegar a acender antes de o painel
    // aparecer de fato.
    const linha = navR.top + navR.height * ANCORA;

    // Vence quem contém a linha. O fallback pelo mais próximo cobre as
    // bordas (antes do 1º painel, depois do último) pra nunca ficar sem
    // nenhum item aceso.
    let escolhido = 0;
    let melhorDist = Infinity;
    panels.forEach((p, i) => {
      if (melhorDist === -1) return;
      const r = p.getBoundingClientRect();
      if (r.top <= linha && r.bottom >= linha) { escolhido = i; melhorDist = -1; return; }
      const dist = linha < r.top ? r.top - linha : linha - r.bottom;
      if (dist < melhorDist) { melhorDist = dist; escolhido = i; }
    });

    // Progresso medido contra a MESMA linha da decisão, senão a barra
    // lateral encheria fora de sincronia com a troca do item.
    const r = panels[escolhido].getBoundingClientRect();
    const bruto = r.height ? (linha - r.top) / r.height : 0;
    aplicar(escolhido, Math.min(1, Math.max(0, bruto)));
  }

  function agendar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(medir);
  }

  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      const painel = document.getElementById(item.dataset.target);
      if (!painel) return;
      // block:'start' respeita o scroll-margin-top de 13rem do painel, que é
      // o mesmo top da nav — o painel para exatamente ao lado do item
      // clicado. Com block:'center' ele parava no meio da tela, longe da nav.
      painel.scrollIntoView({ behavior: semMovimento.matches ? 'auto' : 'smooth', block: 'start' });
    });
  });

  window.addEventListener('scroll', agendar, { passive: true });
  window.addEventListener('resize', agendar, { passive: true });
  desktop.addEventListener('change', () => {
    if (!desktop.matches) {
      // volta ao estado neutro do mobile: nada escurecido, nada "atual"
      atual = -1;
      panels.forEach((p) => p.classList.remove('is-current'));
    }
    agendar();
  });

  medir();
})();

// Voltar para onde a pessoa parou.
//
// Cenário: você está no meio da Home, clica em "Conhecer a formação", vai
// pra formacoes.html e aperta voltar — e cai no topo da Home, tendo que
// rolar tudo de novo pra achar onde estava. Apareceu na apresentação pro
// Decildo, o Rauny e a Fernanda.
//
// Normalmente o navegador resolve isso sozinho: ou pelo bfcache (a página
// volta inteira, com rolagem e tudo), ou pela restauração de histórico.
// Só que as duas falham com facilidade — bfcache é descartado por várias
// razões fora do nosso controle (cabeçalho no-store do servidor, aba
// recarregada, memória), e a restauração comum briga com o
// `scroll-behavior: smooth` que o site usa no <html>: a rolagem de volta
// vira animação e qualquer coisa a interrompe no meio.
//
// Isto aqui é rede de segurança, não substituto: guarda a posição por
// página e só repõe quando a navegação foi de histórico (voltar/avançar) e
// o navegador não deu conta. Se o bfcache funcionar, este código não toca
// em nada.
(function () {
  let armazem = null;
  try { armazem = window.sessionStorage; armazem.getItem('teste'); } catch (e) { return; }

  const chave = 'ibpr:scroll:' + location.pathname;
  let agendado = false;

  function guardar() {
    agendado = false;
    try { armazem.setItem(chave, String(Math.round(window.scrollY))); } catch (e) {}
  }

  window.addEventListener('scroll', function () {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(guardar);
  }, { passive: true });

  // pagehide cobre tanto sair da página quanto entrar no bfcache
  window.addEventListener('pagehide', guardar);

  function veioDoHistorico() {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav) return nav.type === 'back_forward';
    // navegadores antigos
    return performance.navigation && performance.navigation.type === 2;
  }

  function reporRolagem() {
    let alvo = 0;
    try { alvo = parseInt(armazem.getItem(chave) || '0', 10); } catch (e) { return; }
    if (!alvo || Math.abs(window.scrollY - alvo) < 50) return;

    // Sem desligar o smooth, esta reposição vira uma animação longa desde o
    // topo — visualmente pior que o problema original.
    const raiz = document.documentElement;
    const anterior = raiz.style.scrollBehavior;
    raiz.style.scrollBehavior = 'auto';
    window.scrollTo(0, Math.min(alvo, raiz.scrollHeight - window.innerHeight));
    raiz.style.scrollBehavior = anterior;
  }

  window.addEventListener('pageshow', function (e) {
    // bfcache: o navegador já devolveu a página inteira no lugar certo
    if (e.persisted) return;
    // âncora na URL manda mais que a posição guardada
    if (location.hash) return;
    if (!veioDoHistorico()) return;
    reporRolagem();
    // o documento pode assentar um pouco depois (fontes, imagens): confere
    // de novo, uma vez só
    window.addEventListener('load', function () {
      requestAnimationFrame(reporRolagem);
    }, { once: true });
  });
})();

// Âncora entre páginas: garantir que o alvo pare abaixo da navbar fixa.
//
// Quando a página abre já com #ancora na URL, o navegador rola antes de
// tudo assentar. Se qualquer coisa acima do alvo mudar de tamanho depois
// (fonte trocando, imagem entrando, animação de entrada terminando), o
// salto fica errado e o começo do bloco some atrás da navbar — foi o que
// acontecia com as fichas de formação, que erravam exatos 100px.
// A causa principal já foi removida (o alvo não carrega mais transform de
// entrada); isto aqui cobre o resto.
(function () {
  if (!location.hash) return;

  function recolocar() {
    let alvo;
    try { alvo = document.querySelector(location.hash); } catch (e) { return; }
    if (!alvo) return;

    const estilo = getComputedStyle(alvo);
    const folga = parseFloat(estilo.scrollMarginTop) || 0;
    const atual = alvo.getBoundingClientRect().top;
    // já está no lugar? não mexe
    if (Math.abs(atual - folga) < 2) return;

    const raiz = document.documentElement;
    const anterior = raiz.style.scrollBehavior;
    raiz.style.scrollBehavior = 'auto';
    window.scrollBy(0, atual - folga);
    raiz.style.scrollBehavior = anterior;
  }

  window.addEventListener('load', function () {
    requestAnimationFrame(recolocar);
    // segunda conferida depois das animações de entrada do AOS (800ms)
    setTimeout(recolocar, 900);
  }, { once: true });
})();

// Botão de voltar das páginas internas.
//
// A navbar leva pro topo da Home; isto aqui faz outra coisa: desfaz o
// clique e devolve a pessoa ao ponto exato de onde ela veio.
//
// Só history.back() consegue isso — a posição da rolagem fica guardada
// junto com a entrada do histórico (e o bloco acima cobre os casos em
// que o navegador não devolve). Um href pra âncora pararia no começo da
// seção, que é justamente o incômodo que estamos resolvendo.
//
// Por isso o href do HTML é só destino de emergência: quem abriu a
// página por link direto (WhatsApp, Google, favorito) não tem histórico
// deste site pra desfazer, e aí o clique segue o link normalmente.
(function () {
  const botoes = document.querySelectorAll('[data-voltar]');
  if (!botoes.length) return;

  function temHistoricoDoSite() {
    // aba nova: não há entrada anterior pra onde voltar
    if (window.history.length <= 1) return false;
    if (!document.referrer) return false;

    let de;
    try { de = new URL(document.referrer); } catch (e) { return false; }
    if (de.origin !== location.origin) return false;
    // veio da própria página (recarga, âncora interna): voltar cairia
    // aqui mesmo de novo, não na página de origem
    return de.pathname !== location.pathname;
  }

  const podeVoltar = temHistoricoDoSite();

  botoes.forEach(function (botao) {
    botao.addEventListener('click', function (e) {
      if (!podeVoltar) return;                                       // segue o href
      if (e.button !== 0) return;                                    // meio/direito
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;  // abrir em nova aba
      e.preventDefault();
      window.history.back();
    });
  });

  // O flutuante só entra depois que o botão do hero sai de vista — antes
  // disso seriam dois botões iguais na tela ao mesmo tempo. O recuo de
  // 100px no topo é a navbar fixa: ela cobre o botão do hero antes de ele
  // sair da viewport de verdade.
  const fab = document.querySelector('.back-fab');
  const noHero = document.querySelector('.page-back');
  if (!fab || !noHero) return;

  if (!('IntersectionObserver' in window)) {
    fab.classList.add('is-visible');
    return;
  }

  new IntersectionObserver(function (entradas) {
    fab.classList.toggle('is-visible', !entradas[0].isIntersecting);
  }, { rootMargin: '-100px 0px 0px 0px', threshold: 0 }).observe(noHero);

  // Rolando pra baixo (lendo) ele se recolhe; rolando pra cima, volta.
  // Perto do fim da página ele fica, porque ali a pessoa já terminou.
  let ultimoY = window.scrollY;
  window.addEventListener('scroll', function () {
    const y = window.scrollY;
    if (Math.abs(y - ultimoY) < 8) return;
    const noFim = y + window.innerHeight >= document.documentElement.scrollHeight - 200;
    fab.classList.toggle('is-recolhido', y > ultimoY && !noFim);
    ultimoY = y;
  }, { passive: true });
})();

// Página de artigo: data de acesso da citação ABNT (é a data de hoje, de quem
// lê, por isso não pode ficar gravada no HTML) e botão de copiar.
(() => {
  const acesso = document.querySelector('[data-acesso-em]');
  if (!acesso) return;
  const meses = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const hoje = new Date();
  acesso.textContent = `${hoje.getDate()} ${meses[hoje.getMonth()]} ${hoje.getFullYear()}`;

  // copiar (citação e link): vários botões podem existir (lateral + rodapé)
  const copiar = (botao, pegarTexto) => {
    if (!navigator.clipboard) return;
    const rotulo = botao.innerHTML;
    botao.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pegarTexto());
        botao.innerHTML = '<i aria-hidden="true" class="fa-solid fa-check"></i><span>Copiado</span>';
        setTimeout(() => { botao.innerHTML = rotulo; }, 2000);
      } catch (e) { /* sem permissão: o texto continua selecionável */ }
    });
  };
  const texto = document.getElementById('citacao');
  document.querySelectorAll('[data-copiar-citacao]').forEach(b => copiar(b, () => texto ? texto.textContent.trim() : location.href));
  document.querySelectorAll('[data-copiar-link]').forEach(b => copiar(b, () => location.href.split('#')[0]));

  // "Baixar em PDF" sem arquivo: imprime a página (folha de estilo de impressão)
  document.querySelectorAll('[data-imprimir]').forEach(b => b.addEventListener('click', () => window.print()));

  // barra de progresso de leitura
  const barra = document.querySelector('[data-progresso]');
  const corpo = document.querySelector('.artigo-corpo');
  if (barra && corpo) {
    const medir = () => {
      const r = corpo.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      const lido = Math.min(Math.max(-r.top + window.innerHeight * 0.4, 0), Math.max(total, 1));
      barra.style.width = `${Math.round((lido / Math.max(total, 1)) * 100)}%`;
    };
    window.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    medir();
  }

  // scrollspy do "Neste artigo"
  const toc = document.querySelector('[data-toc]');
  if (toc && 'IntersectionObserver' in window) {
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    const alvos = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    let ativo = null;
    const marcar = (id) => {
      if (ativo === id) return;
      ativo = id;
      links.forEach(a => a.classList.toggle('is-ativo', a.getAttribute('href') === '#' + id));
    };
    const obs = new IntersectionObserver((entradas) => {
      const visiveis = entradas.filter(e => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top);
      if (visiveis.length) marcar(visiveis[0].target.id);
    }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });
    alvos.forEach(h => obs.observe(h));
    if (alvos.length) marcar(alvos[0].id);
  }
})();

// Home, "Nosso Propósito": as ilustrações desenham quando o card entra na
// tela (uma vez). O CSS faz a animação; aqui só entra a classe.
(() => {
  const cards = document.querySelectorAll('.proposito-card');
  if (!cards.length) return;
  if (!('IntersectionObserver' in window)) { cards.forEach(c => c.classList.add('is-visible')); return; }
  const obs = new IntersectionObserver((entradas) => {
    entradas.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); obs.unobserve(e.target); } });
  }, { threshold: 0.35 });
  cards.forEach(c => obs.observe(c));
})();

// O Instituto, celular: quem não tem "Conheça a trajetória" ganha um "Ler mais"
// pra abrir a biografia cortada no cartão compacto. Só aparece até 767 px (CSS).
(() => {
  document.querySelectorAll('#fundadores .pessoa-cartao').forEach((cartao, i) => {
    const bio = cartao.querySelector('.founder__bio');
    if (!bio || cartao.querySelector('details')) return;
    bio.id = bio.id || `pessoa-bio-${i + 1}`;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'pessoa-cartao__mais';
    botao.setAttribute('aria-expanded', 'false');
    botao.setAttribute('aria-controls', bio.id);
    botao.innerHTML = '<span>Ler mais</span> <i aria-hidden="true" class="fa-solid fa-chevron-down"></i>';
    botao.addEventListener('click', () => {
      const aberto = cartao.classList.toggle('is-aberto');
      botao.setAttribute('aria-expanded', String(aberto));
      botao.firstElementChild.textContent = aberto ? 'Ler menos' : 'Ler mais';
    });
    bio.after(botao);
  });
})();
