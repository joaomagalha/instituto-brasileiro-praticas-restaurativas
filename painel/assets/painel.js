/* =====================================================================
   IBPR — Painel administrativo, Etapa 1: Notícias
   =====================================================================
   Duas telas, dois pontos de entrada:
     IBPR.painel.iniciarLogin()    → painel/index.html
     IBPR.painel.iniciarNoticias() → painel/noticias.html

   Depende de IBPR.db (supabase-client.js) já ter sido carregado.
   ===================================================================== */

window.IBPR = window.IBPR || {};

/* ---------------------------------------------------------------------
   Bloco "Se bater dúvida"
   ---------------------------------------------------------------------
   Nasce fechado: a tela abre direto no trabalho, e as respostas ficam a um
   clique de distância pra quem precisar. Quem abrir continua com ele aberto
   nas próximas visitas, por aba, então quem está aprendendo não precisa
   reabrir toda vez. A escolha é de quem usa. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var guia = document.querySelector('details.painel-guia');
    if (!guia) return;
    var chave = 'ibpr-guia-' + location.pathname.split('/').pop();
    try {
      if (localStorage.getItem(chave) === 'aberto') guia.open = true;
    } catch (e) {}
    guia.addEventListener('toggle', function () {
      try { localStorage.setItem(chave, guia.open ? 'aberto' : 'fechado'); } catch (e) {}
    });
  });
})();

/* ---------------------------------------------------------------------
   Menu de conta da barra de topo (15/09/2026)
   ---------------------------------------------------------------------
   Abre no clique, fecha com clique fora, Esc ou ao escolher um item.
   Não depende de sessão: a sessão só preenche nome, iniciais e e-mail
   (ver IBPR.painel.montarConta, chamada pelo porteiro de cada tela). */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    var botao = document.getElementById('btnConta');
    var menu  = document.getElementById('menuConta');
    if (!botao || !menu) return;

    function abrir()  { menu.hidden = false; botao.setAttribute('aria-expanded', 'true'); }
    function fechar() { menu.hidden = true;  botao.setAttribute('aria-expanded', 'false'); }

    botao.addEventListener('click', function (e) {
      e.stopPropagation();
      menu.hidden ? abrir() : fechar();
    });
    document.addEventListener('click', function (e) {
      if (!menu.hidden && !menu.contains(e.target)) fechar();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { fechar(); botao.focus(); }
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) fechar();
    });
  });
})();

window.IBPR.painel = (function () {
  'use strict';

  var db = null;          // preenchido no início de cada tela
  var $ = function (id) { return document.getElementById(id); };
  var util = window.IBPR.util;

  var BUCKET = 'noticias';
  var TAMANHO_MAX = 5 * 1024 * 1024; // 5 MB


  /* -------------------------------------------------------------------
     Mensagens na tela
     ------------------------------------------------------------------- */
  /* Erro junto do campo (01/12/2026): no celular o aviso do alto ficava fora
     da tela e a pessoa tocava em "Publicar" sem ver o motivo. Quem valida
     chama aviso() e logo depois focus() no campo; por isso o campo é lido no
     instante seguinte. */
  function limparErroCampo() {
    var antigos = document.querySelectorAll('.campo__erro');
    for (var i = 0; i < antigos.length; i++) {
      var campo = antigos[i].parentNode.querySelector('[aria-invalid]');
      if (campo) { campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }
      antigos[i].remove();
    }
  }

  function marcarCampo(texto) {
    var campo = document.activeElement;
    if (!campo || !/^(INPUT|TEXTAREA|SELECT)$/.test(campo.tagName) || !campo.closest('#telaForm .campo')) return;
    limparErroCampo();
    var p = document.createElement('p');
    p.className = 'campo__erro';
    p.id = 'erroCampo';
    p.setAttribute('role', 'alert');
    p.textContent = texto;
    campo.insertAdjacentElement('afterend', p);
    campo.setAttribute('aria-invalid', 'true');
    campo.setAttribute('aria-describedby', p.id);
    campo.addEventListener('input', limparErroCampo, { once: true });
    campo.scrollIntoView({ block: 'center' });
  }

  function aviso(texto, tipo) {
    if (!tipo || tipo === 'erro') setTimeout(function () { marcarCampo(texto); }, 0);
    var el = $('msg');
    if (!el) return;
    el.className = 'painel-msg painel-msg--' + (tipo || 'erro');
    el.textContent = texto;
    /* Sem conexão (02/12/2026): botão pra tentar de novo, em vez de mandar
       recarregar a página na mão. Só fora do formulário: recarregar ali
       apagaria o que a pessoa escreveu (lá ela tenta salvar de novo). */
    var form = $('telaForm');
    if (/Sem conexão/.test(texto) && !(form && !form.hidden)) {
      var tentar = document.createElement('button');
      tentar.type = 'button';
      tentar.className = 'btn btn--outline btn--sm painel-msg__tentar';
      tentar.innerHTML = '<i aria-hidden="true" class="fa-solid fa-rotate-right"></i> Tentar de novo';
      tentar.addEventListener('click', function () { location.reload(); });
      el.appendChild(tentar);
    }
    el.hidden = false;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function limparAviso() {
    limparErroCampo();
    var el = $('msg');
    if (el) el.hidden = true;
  }

  /* Traduz os erros do Supabase, que vêm em inglês e técnicos demais
     pra quem vai usar o painel (Fernanda, Decildo, Rauny). */
  function traduzirErro(erro) {
    var m = String((erro && erro.message) || erro || '');
    if (/EDITADO_POR_OUTRO/.test(m))
      return 'Outra pessoa salvou este item depois que você o abriu. Pra não apagar a mudança dela, nada foi salvo. ' +
             'Copie o que você escreveu, clique em Cancelar, abra o item de novo e aplique a sua alteração.';
    if (/NADA_GRAVADO/.test(m))
      return 'Não foi salvo: sua sessão caiu (por exemplo, se você saiu do painel em outro aparelho). ' +
             'Seu texto continua aqui. Abra o painel em outra aba, entre de novo e volte aqui pra salvar.';
    if (/FOTO_INVALIDA/.test(m)) return 'Não deu pra usar essa foto. Tente de novo com outra imagem.';
    if (/NAO_AUTORIZADO/.test(m)) return 'Sua conta não pode trocar a foto. Avise o João.';
    if (/trocar_minha_foto/.test(m)) return 'A troca de foto ainda não foi ligada no banco. Avise o João: falta rodar o SQL 23.';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/Email not confirmed/i.test(m))       return 'Este e-mail ainda não foi confirmado. Avise o João.';
    if (/duplicate key|already exists/i.test(m)) return 'Já existe um item com esse título. Mude o título um pouco.';
    if (/Could not find the table|does not exist.*relation|relation .* does not exist/i.test(m))
      return 'Esta parte do painel ainda não foi ligada no banco de dados. ' +
             'Avise o João: falta rodar o arquivo SQL desta etapa (ver supabase/SETUP.md).';
    if (/row-level security|violates row-level/i.test(m))
      return 'Você entrou, mas este usuário não está autorizado a publicar. ' +
             'Peça pro João cadastrar você como editor (passo 6 do SETUP).';
    if (/mime type|not allowed/i.test(m)) return 'Esse tipo de arquivo não é aceito. Use JPG, PNG ou WebP.';
    if (/jwt|expired|Auth session missing/i.test(m)) return 'Sua sessão expirou. Entre de novo.';
    if (/same.*password|should be different/i.test(m)) return 'A senha nova precisa ser diferente da antiga.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
    if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (/Password should contain/i.test(m)) return 'A senha precisa ter letras e números.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
    if (/exceeded the maximum allowed size/i.test(m)) return 'A imagem é grande demais. Use uma de até 5 MB.';
    return 'Não deu certo: ' + m;
  }

  /* Confere se uma gravação no banco (insert, update ou delete, sempre
     com .select('id')) mexeu de fato numa linha. Quando a sessão cai (o
     editor clicou "Sair" em outro aparelho, o login expirou) ou o usuário
     deixa de ser editor, o banco NÃO devolve erro: devolve sucesso com zero
     linhas. Antes de 28/09/2026 o painel dizia "Publicado", limpava o
     formulário e o texto se perdia. Agora isso vira erro e o formulário
     continua preenchido. Devolve o erro, ou null se gravou. */
  function falhaDeGravacao(r) {
    if (!r) return new Error('NADA_GRAVADO');
    if (r.error) return r.error;
    if (Array.isArray(r.data) && r.data.length === 0) return new Error('NADA_GRAVADO');
    return null;
  }

  /* Decide o slug (o endereço da página) ao salvar (28/09/2026).
     Endereço que JÁ ESTEVE NO AR não muda, mesmo que o título mude: todo
     link compartilhado (WhatsApp, e-mail, Google) passaria a dar "não
     encontrada". Antes a regra olhava só o status atual, então despublicar,
     corrigir o título e publicar de novo trocava o endereço. Agora, se o
     item não está publicado, o painel pergunta ao próprio site se a página
     existe; na dúvida (sem internet), mantém o endereço. */
  function manterEndereco(emEdicao, arquivoDaPagina, gerarNovo) {
    if (!emEdicao || !emEdicao.slug) return gerarNovo();
    if (emEdicao.status === 'publicado') return Promise.resolve(emEdicao.slug);
    return fetch('../' + arquivoDaPagina(emEdicao.slug), { method: 'HEAD', cache: 'no-store' })
      .then(function (r) { return r.ok ? emEdicao.slug : gerarNovo(); })
      .catch(function () { return emEdicao.slug; });
  }

  /* Dois editores no mesmo item (28/09/2026). Antes de gravar, confere se
     alguém salvou este item depois que ele foi aberto aqui. Sem isso, quem
     salvasse por último apagava a mudança do outro sem aviso nenhum. */
  function conferirVersao(db, tabela, emEdicao) {
    if (!emEdicao || !emEdicao.id || !emEdicao.atualizado_em) return Promise.resolve();
    return db.from(tabela).select('atualizado_em').eq('id', emEdicao.id).maybeSingle()
      .then(function (r) {
        if (r.error) throw r.error;
        if (r.data && r.data.atualizado_em !== emEdicao.atualizado_em) throw new Error('EDITADO_POR_OUTRO');
      });
  }

  /* Texto digitado e não salvo (28/09/2026): fechar a aba, trocar de tela
     pelo menu ou clicar em "Cancelar" pergunta antes de descartar. */
  function protegerFormulario() {
    var tela = $('telaForm');
    var sujo = false;
    if (tela) {
      tela.addEventListener('input', function () { sujo = true; });
      tela.addEventListener('change', function () { sujo = true; });
      window.addEventListener('beforeunload', function (e) {
        if (sujo && !tela.hidden) { e.preventDefault(); e.returnValue = ''; }
      });
    }
    return {
      limpar: function () { sujo = false; },
      podeDescartar: function () {
        if (!sujo || !tela || tela.hidden) return true;
        return window.confirm('Você escreveu coisas que ainda não foram salvas.\n\nDescartar e sair do formulário?');
      }
    };
  }

  /* Porteiro das telas (29/09/2026). `getSession()` só lê o que ficou
     guardado no navegador: uma sessão vencida (o login de 15/09, por
     exemplo) passava, a tela abria com o nome da pessoa no topo, a lista
     vinha vazia e aparecia "Sua sessão expirou", sem caminho óbvio pra
     entrar de novo. Aqui o servidor confirma a sessão (`getUser()`); se
     ela não vale mais, limpa e devolve "sem sessão", e a tela manda pro
     login, que explica o motivo. Sem internet, não expulsa ninguém. */
  function sessaoValida(db) {
    return db.auth.getSession().then(function (r) {
      var sessao = r.data && r.data.session;
      if (!sessao) return r;
      return db.auth.getUser().then(function (u) {
        if (u.error && !/fetch|network/i.test(String(u.error.message))) {
          return db.auth.signOut({ scope: 'local' }).catch(function () {}).then(function () {
            try { sessionStorage.setItem('ibpr-sessao-expirada', '1'); } catch (e) {}
            return { data: { session: null } };
          });
        }
        return r;
      });
    });
  }

  /* Endereço de foto pra usar DENTRO do painel.
     O caminho guardado no banco pode ser relativo à raiz do site
     ("assets/images/fundadores/fulano.jpg"), que é onde as páginas moram.
     O painel mora em /painel/, então o mesmo caminho apontaria pra
     painel/assets/... e a foto apareceria quebrada na lista e na prévia.
     Foto enviada pelo próprio painel vem do storage, já absoluta, e passa
     direto. Só o site publicado usa o caminho como está no banco. */
  function fotoNoPainel(url) {
    if (!url) return '';
    return /^(https?:)?\/\//.test(url) ? url : '../' + String(url).replace(/^\/+/, '');
  }

  /* Barra os dois pontos de entrada quando o Supabase não está ligado
     ainda — sem isto a tela quebra sem explicar por quê. */
  function exigirConfiguracao() {
    if (window.IBPR.configurado) {
      db = window.IBPR.db;
      return true;
    }
    aviso('O painel ainda não está conectado ao banco de dados. ' +
          'Falta preencher as chaves em assets/js/supabase-config.js (ver supabase/SETUP.md).', 'info');
    return false;
  }


  /* Sumário lateral: lê os títulos marcados com data-sumario dentro de
     `conteudo`, monta a lista em `nav` e acende o item da seção visível.
     Chamar de novo depois de redesenhar o conteúdo (Textos faz isso). */
  function montarSumario(nav, conteudo, titulo) {
    nav = typeof nav === 'string' ? $(nav) : nav;
    conteudo = typeof conteudo === 'string' ? $(conteudo) : conteudo;
    if (!nav || !conteudo) return;

    var secoes = Array.prototype.slice.call(conteudo.querySelectorAll('[data-sumario]'));
    if (!secoes.length) { nav.hidden = true; return; }
    nav.hidden = false;

    var html = titulo ? '<p class="painel-sumario__titulo">' + titulo + '</p>' : '';
    html += '<ol>';
    secoes.forEach(function (sec, i) {
      if (!sec.id) sec.id = 'secao-' + (i + 1);
      var nome  = sec.getAttribute('data-sumario') || sec.textContent.trim();
      var icone = sec.getAttribute('data-sumario-icone');   // classe Font Awesome, opcional
      var info  = sec.getAttribute('data-sumario-info');    // contador ou nota curta, opcional
      html += '<li><a href="#' + sec.id + '" data-alvo="' + sec.id + '">' +
              (icone
                ? '<span class="painel-sumario__icone"><i aria-hidden="true" class="fa-solid ' + util.escapar(icone) + '"></i></span>'
                : '<span class="painel-sumario__num">' + (i + 1) + '</span>') +
              '<span class="painel-sumario__rotulo" data-t="' + util.escapar(nome) + '">' + util.escapar(nome) + '</span>' +
              (info ? '<span class="painel-sumario__info">' + util.escapar(info) + '</span>' : '<span></span>') +
              '</a></li>';
    });
    html += '</ol>';
    nav.innerHTML = html;

    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    function acender(id) {
      links.forEach(function (a) {
        var on = a.getAttribute('data-alvo') === id;
        a.classList.toggle('is-ativo', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
    acender(secoes[0].id);

    // Clique: rola até a seção (scroll-margin-top cuida da barra fixa).
    nav.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return;
      e.preventDefault();
      var alvo = document.getElementById(a.getAttribute('data-alvo'));
      if (alvo) { alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); acender(alvo.id); }
    });

    // Rolagem: a seção "atual" é a última cujo título já passou da linha
    // de leitura (um terço da tela). Simples e sem IntersectionObserver,
    // que dispara errado com seções de alturas muito diferentes.
    var ticking = false;
    function aoRolar() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var linha = window.innerHeight / 3;
        var atual = secoes[0].id;
        for (var i = 0; i < secoes.length; i++) {
          if (secoes[i].getBoundingClientRect().top <= linha) atual = secoes[i].id;
        }
        // No fim da página, a última seção ganha mesmo que seja curta.
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
          atual = secoes[secoes.length - 1].id;
        }
        acender(atual);
      });
    }
    if (nav._aoRolar) window.removeEventListener('scroll', nav._aoRolar);
    nav._aoRolar = aoRolar;
    window.addEventListener('scroll', aoRolar, { passive: true });
  }

  /* Apaga do storage os arquivos que uma foto trocada ou um item apagado
     deixariam órfãos. Só mexe em URL do nosso próprio bucket; foto que mora
     no repo do site (assets/...) ou em outro domínio fica em paz. Falha
     aqui não pode travar o fluxo: a linha do banco já foi resolvida, o
     arquivo sobrando é só espaço, então o erro vai pro console e pronto. */
  function apagarDoStorage(bucket, urls) {
    if (!db) return Promise.resolve();
    var marca = '/storage/v1/object/public/' + bucket + '/';
    var caminhos = [].concat(urls).filter(Boolean).map(function (u) {
      var i = String(u).indexOf(marca);
      return i >= 0 ? decodeURIComponent(String(u).slice(i + marca.length).split('?')[0]) : null;
    }).filter(Boolean);
    if (!caminhos.length) return Promise.resolve();
    return db.storage.from(bucket).remove(caminhos)
      .then(function (r) { if (r.error) console.warn('[IBPR] storage:', r.error.message); })
      .catch(function (e) { console.warn('[IBPR] storage:', e && e.message); });
  }

  /* Trocar a própria foto (01/12/2026). Item no menu da conta: escolhe a
     imagem, o navegador recorta um quadrado (puxado pro alto, onde fica o
     rosto em retrato) e reduz pra 400 px, envia pro bucket `pessoas` em
     avatares/<id>-<hora>.jpg e a função `trocar_minha_foto` (SQL 23) grava
     na própria linha. A conta logada não escreve direto em `editores`. */
  var fotoAtual = null;

  function quadradoDoRosto(arquivo, lado) {
    return new Promise(function (resolve, reject) {
      var endereco = URL.createObjectURL(arquivo);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h);
        var x = (w - s) / 2, y = h > w ? Math.min((h - s), h * 0.08) : 0;
        var c = document.createElement('canvas'); c.width = lado; c.height = lado;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, lado, lado);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, x, y, s, s, 0, 0, lado, lado);
        URL.revokeObjectURL(endereco);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Não deu pra ler a foto.')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(endereco); reject(new Error('Esse arquivo não parece uma foto. Use JPG, PNG ou WebP.')); };
      img.src = endereco;
    });
  }

  function ligarTrocaDeFoto(u) {
    var menu = $('menuConta');
    if (!menu || !u || !u.id || $('btnTrocarFoto')) return;
    var item = document.createElement('a');
    item.href = '#'; item.id = 'btnTrocarFoto'; item.setAttribute('role', 'menuitem');
    item.innerHTML = '<i aria-hidden="true" class="fa-regular fa-image"></i> Trocar minha foto';
    var entrada = document.createElement('input');
    entrada.type = 'file'; entrada.accept = 'image/jpeg,image/png,image/webp'; entrada.hidden = true;
    var depoisDoEmail = $('contaEmail');
    menu.insertBefore(item, depoisDoEmail ? depoisDoEmail.nextSibling : menu.firstChild);
    menu.appendChild(entrada);

    item.addEventListener('click', function (e) { e.preventDefault(); entrada.click(); });
    entrada.addEventListener('change', function () {
      var arquivo = entrada.files && entrada.files[0];
      entrada.value = '';
      if (!arquivo) return;
      if (!/^image\/(jpeg|png|webp)$/i.test(arquivo.type)) { aviso('Esse tipo de arquivo não é aceito. Use JPG, PNG ou WebP.'); return; }
      if (arquivo.size > 15 * 1024 * 1024) { aviso('A foto é grande demais. Use uma de até 15 MB.'); return; }
      var elIni = $('contaIniciais');
      if (elIni) elIni.classList.add('is-enviando');
      var anterior = fotoAtual;
      var caminho = 'avatares/' + u.id + '-' + Date.now() + '.jpg';
      quadradoDoRosto(arquivo, 400)
        .then(function (blob) {
          return db.storage.from('pessoas').upload(caminho, blob, { cacheControl: '31536000', upsert: false, contentType: 'image/jpeg' });
        })
        .then(function (r) {
          if (r.error) throw r.error;
          var url = db.storage.from('pessoas').getPublicUrl(caminho).data.publicUrl;
          return db.rpc('trocar_minha_foto', { p_url: url }).then(function (g) {
            if (g.error) { apagarDoStorage('pessoas', [url]); throw g.error; }
            return url;
          });
        })
        .then(function (url) {
          var img = elIni && elIni.querySelector('img');
          if (img) { img.src = url; } else if (elIni) {
            img = document.createElement('img'); img.alt = ''; img.src = url;
            img.onerror = function () { img.remove(); };
            elIni.appendChild(img);
          }
          fotoAtual = url;
          if (anterior && anterior.indexOf('/pessoas/avatares/' + u.id + '-') >= 0) apagarDoStorage('pessoas', [anterior]);
          aviso('Foto trocada. Ela aparece assim em todas as telas do painel.', 'ok');
        })
        .catch(function (erro) { aviso(traduzirErro(erro)); })
        .then(function () { if (elIni) elIni.classList.remove('is-enviando'); });
    });
  }

  /* Preenche a barra de topo com quem está logado.
     Nome vem de user_metadata.nome (definido no convite ou no perfil);
     sem ele, usa a parte do e-mail antes do @, com inicial maiúscula.
     Na barra fica só o primeiro nome; o e-mail completo vai pro menu. */
  function montarConta(sessao) {
    var u = (sessao && sessao.user) || {};
    var meta = u.user_metadata || {};
    var email = u.email || '';
    var nome = (meta.nome || meta.full_name || meta.name || '').trim();
    if (!nome) {
      nome = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
      nome = nome.charAt(0).toUpperCase() + nome.slice(1);
    }
    var partes = nome.split(/\s+/).filter(Boolean);
    var iniciais = partes.length > 1
      ? (partes[0][0] + partes[partes.length - 1][0])
      : nome.slice(0, 2);

    aplicar(nome, partes, iniciais, email);
    ligarTrocaDeFoto(u);

    /* O nome de verdade mora em public.editores (é o que o João preenche
       no passo 6 do SETUP). A política deixa cada um ler a própria linha.
       Se vier, substitui o fallback do e-mail; se não vier, fica como está. */
    if (db && u.id) {
      db.from('editores').select('nome, foto_url').eq('user_id', u.id).maybeSingle()
        .then(function (r) {
          var d = (r && r.data) || {};
          var n = d.nome ? String(d.nome).trim() : '';
          if (n) {
            var ps = n.split(/\s+/).filter(Boolean);
            var ini = ps.length > 1 ? (ps[0][0] + ps[ps.length - 1][0]) : n.slice(0, 2);
            aplicar(n, ps, ini, email);
          }
          if (d.foto_url) mostrarFoto(String(d.foto_url), n || nome);
        })
        .catch(function () { /* sem nome cadastrado: fica o fallback */ });
    }

    /* Foto no lugar das iniciais. As iniciais continuam no DOM por trás:
       se a imagem falhar (link quebrado, sem internet), elas reaparecem. */
    function mostrarFoto(url, nomeCompleto) {
      var elIni = $('contaIniciais');
      fotoAtual = url;
      if (!elIni || elIni.querySelector('img')) return;
      var img = document.createElement('img');
      img.alt = '';
      img.src = url;
      img.onerror = function () { img.remove(); };
      elIni.appendChild(img);
    }

    function aplicar(nomeCompleto, ps, ini, mail) {
      var elNome = $('usuarioAtual');
      var elIni  = $('contaIniciais');
      var elMail = $('contaEmail');
      if (elNome) elNome.textContent = ps[0] || nomeCompleto;
      if (elIni)  elIni.textContent  = ini.toUpperCase();
      if (elMail) elMail.textContent = mail;
      var botao = $('btnConta');
      if (botao) botao.setAttribute('aria-label', 'Conta de ' + nomeCompleto + ', abrir menu');
    }
  }


  /* ===================================================================
     TELA 1 — LOGIN
     =================================================================== */
  function iniciarLogin() {
    if (!exigirConfiguracao()) return;

    // Já logado? Vai direto pras notícias.
    db.auth.getSession().then(function (r) {
      if (r.data && r.data.session) location.replace('noticias.html');
    });

    try {
      if (sessionStorage.getItem('ibpr-sessao-expirada')) {
        sessionStorage.removeItem('ibpr-sessao-expirada');
        aviso('Sua sessão expirou. Entre de novo com seu e-mail e senha.');
      }
    } catch (e) {}

    var form = $('formLogin');
    var botao = $('btnEntrar');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      limparAviso();

      var email = $('email').value.trim();
      var senha = $('senha').value;

      if (!email || !senha) {
        aviso('Preencha e-mail e senha.');
        return;
      }

      botao.disabled = true;
      botao.textContent = 'Entrando…';

      db.auth.signInWithPassword({ email: email, password: senha })
        .then(function (r) {
          if (r.error) throw r.error;
          location.replace('noticias.html');
        })
        .catch(function (erro) {
          aviso(traduzirErro(erro));
          botao.disabled = false;
          botao.innerHTML = 'Entrar <i aria-hidden="true" class="fa-solid fa-arrow-right"></i>';
        });
    });

    /* --- Esqueci minha senha ---------------------------------------
       Sem isto, quem esquecesse a senha dependeria do João ir no
       Supabase resetar na mão. Com três pessoas do Instituto usando o
       painel, isso viraria chamado toda semana. */
    var formRec = $('formRecuperar');

    $('linkEsqueci').addEventListener('click', function (e) {
      e.preventDefault();
      limparAviso();
      // Aproveita o e-mail já digitado no login, se houver.
      $('emailRecuperar').value = $('email').value.trim();
      form.hidden = true;
      formRec.hidden = false;
      $('emailRecuperar').focus();
    });

    $('linkVoltarLogin').addEventListener('click', function (e) {
      e.preventDefault();
      limparAviso();
      formRec.hidden = true;
      form.hidden = false;
    });

    formRec.addEventListener('submit', function (e) {
      e.preventDefault();
      limparAviso();

      var email = $('emailRecuperar').value.trim();
      if (!email) { aviso('Digite o e-mail da sua conta.'); return; }

      var btn = $('btnEnviarLink');
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      // redirectTo montado a partir do endereço atual: funciona igual no
      // localhost e no site publicado, sem endereço fixo no código.
      var destino = location.origin +
        location.pathname.replace(/[^/]*$/, '') + 'nova-senha.html';

      db.auth.resetPasswordForEmail(email, { redirectTo: destino })
        .then(function (r) {
          if (r.error) throw r.error;
          // Resposta igual exista ou não a conta: dizer "este e-mail não
          // existe" entregaria a estranhos a lista de quem tem acesso.
          aviso('Se este e-mail tiver conta no painel, o link chega em alguns minutos. ' +
                'Confira também a caixa de spam.', 'ok');
          formRec.hidden = true;
          form.hidden = false;
        })
        .catch(function (erro) {
          aviso(traduzirErro(erro));
        })
        .then(function () {
          btn.disabled = false;
          btn.innerHTML = 'Enviar link <i aria-hidden="true" class="fa-solid fa-paper-plane"></i>';
        });
    });
  }


  /* ===================================================================
     TELA 3 — DEFINIR NOVA SENHA (destino do link do e-mail)
     =================================================================== */
  function iniciarNovaSenha() {
    if (!exigirConfiguracao()) return;

    var form = $('formNovaSenha');
    var sub = $('subtitulo');

    /* O supabase-js lê o token que vem na URL e abre a sessão sozinho,
       mas isso é assíncrono: por isso esperamos o evento em vez de
       perguntar a sessão na hora, senão dava "link inválido" por corrida. */
    var resolvido = false;

    db.auth.onAuthStateChange(function (evento, sessao) {
      if (sessao && !resolvido) { resolvido = true; liberar(); }
    });

    db.auth.getSession().then(function (r) {
      if (r.data && r.data.session && !resolvido) { resolvido = true; liberar(); }
    });

    // Se em 6s nada abriu sessão, o link expirou ou já foi usado.
    setTimeout(function () {
      if (!resolvido) {
        resolvido = true;
        sub.textContent = 'Este link não vale mais.';
        aviso('O link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".');
        $('voltar').hidden = false;
      }
    }, 6000);

    function liberar() {
      sub.textContent = 'Escolha a senha que você vai usar daqui pra frente.';
      form.hidden = false;
      $('senha1').focus();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      limparAviso();

      var s1 = $('senha1').value;
      var s2 = $('senha2').value;

      if (s1.length < 8)  { aviso('A senha precisa ter pelo menos 8 caracteres.'); return; }
      // mesma regra do servidor (Supabase Auth, 19/10/2026): letras e números
      if (!/[A-Za-z]/.test(s1) || !/[0-9]/.test(s1)) { aviso('A senha precisa ter letras e números.'); return; }
      if (s1 !== s2)      { aviso('As duas senhas não são iguais.'); return; }

      var btn = $('btnSalvarSenha');
      btn.disabled = true;
      btn.textContent = 'Salvando…';

      db.auth.updateUser({ password: s1 })
        .then(function (r) {
          if (r.error) throw r.error;
          aviso('Senha alterada. Entrando no painel…', 'ok');
          setTimeout(function () { location.replace('noticias.html'); }, 1200);
        })
        .catch(function (erro) {
          aviso(traduzirErro(erro));
          btn.disabled = false;
          btn.innerHTML = 'Salvar e entrar <i aria-hidden="true" class="fa-solid fa-arrow-right"></i>';
        });
    });
  }


  /* ===================================================================
     TELA 2 — NOTÍCIAS
     =================================================================== */
  function iniciarNoticias() {
    if (!exigirConfiguracao()) return;

    var arquivoEscolhido = null;   // File selecionado, ainda não enviado
    var linhas = [];               // últimas notícias carregadas do banco
    var emEdicao = null;           // linha aberta no formulário (null = nova)
    var guarda = protegerFormulario();

    /* --- porteiro: sem sessão, volta pro login ---------------------- */
    sessaoValida(db)
      .then(function (r) {
        var sessao = r.data && r.data.session;
        if (!sessao) {
          location.replace('index.html');
          return;
        }
        montarConta(sessao);
        carregarLista();
      })
      .catch(function (erro) {
        // Sem isto a tela ficava presa em "Carregando…" quando o Supabase
        // não respondia — o pior tipo de falha, porque não explica nada.
        $('carregando').hidden = true;
        aviso('Não foi possível falar com o servidor. Verifique a internet e recarregue a página.');
      });

    $('btnSair').addEventListener('click', function (e) {
      e.preventDefault();
      db.auth.signOut({ scope: 'local' }).then(function () { location.replace('index.html'); });
    });


    /* --- trocar entre lista e formulário ---------------------------- */
    function mostrarLista() {
      $('telaLista').hidden = false;
      $('telaForm').hidden = true;
      limparAviso();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    function mostrarForm(titulo) {
      guarda.limpar();
      $('formTitulo').textContent = titulo;
      $('telaLista').hidden = true;
      $('telaForm').hidden = false;
      montarSumario('sumarioNoticia', 'formNoticia', 'Blocos');
      limparAviso();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }


    /* --- carregar e desenhar a lista -------------------------------- */
    function carregarLista() {
      $('carregando').hidden = false;
      $('listaVazia').hidden = true;
      $('lista').innerHTML = '';

      // Sem filtro de status: quem está logado enxerga rascunho também.
      db.from('noticias')
        .select('*')
        .order('publicado_em', { ascending: false, nullsFirst: false })
        .order('criado_em', { ascending: false })
        .then(function (r) {
          $('carregando').hidden = true;
          if (r.error) { aviso(traduzirErro(r.error)); return; }

          linhas = r.data || [];
          if (!linhas.length) { $('listaVazia').hidden = false; return; }

          $('lista').innerHTML = linhas.map(desenharItem).join('');
        })
        .catch(function (erro) {
          $('carregando').hidden = true;
          aviso(traduzirErro(erro));
        });
    }

    function desenharItem(n) {
      var publicada = n.status === 'publicado';
      var data = util.formatarData(n.publicado_em || n.criado_em);

      var foto = n.imagem_url
        ? '<img alt="" src="' + util.escapar(fotoNoPainel(n.imagem_url)) + '"/>'
        : '';

      return '' +
        '<article class="painel-item" data-id="' + util.escapar(n.id) + '">' +
          '<div class="painel-item__foto">' + foto + '</div>' +
          '<div>' +
            '<h2 class="painel-item__titulo">' + util.escapar(n.titulo) + '</h2>' +
            '<p class="painel-item__meta">' +
              '<span class="selo selo--' + (publicada ? 'publicado' : 'rascunho') + '">' +
                (publicada ? 'Publicado' : 'Rascunho') +
              '</span>' +
              // o espaçamento entre categoria e data vem do gap do flex,
              // então não precisa de "·" no meio (ficava separador duplo)
              '<span>' + util.escapar(n.categoria) + '</span>' +
              (data ? '<span>' + data + '</span>' : '') +
            '</p>' +
            '<div class="painel-item__acoes">' +
              '<button class="btn btn--outline btn--sm" data-acao="editar" type="button">Editar</button>' +
              (publicada
                ? '<button class="btn btn--fantasma btn--sm" data-acao="despublicar" type="button">Despublicar</button>'
                : '<button class="btn btn--dark btn--sm" data-acao="publicar" type="button">Publicar</button>') +
              '<button class="btn btn--perigo btn--sm" data-acao="apagar" type="button">Apagar</button>' +
            '</div>' +
          '</div>' +
        '</article>';
    }

    /* Um só ouvinte no container, em vez de um por botão: os itens são
       redesenhados a cada carregamento, e ouvintes individuais ficariam
       órfãos. (Padrão: event delegation.) */
    $('lista').addEventListener('click', function (e) {
      var botao = e.target.closest('[data-acao]');
      if (!botao) return;
      var id = botao.closest('.painel-item').dataset.id;
      var acao = botao.dataset.acao;

      if (acao === 'editar')      abrirEdicao(id);
      if (acao === 'publicar')    alterarStatus(id, 'publicado');
      if (acao === 'despublicar') alterarStatus(id, 'rascunho');
      if (acao === 'apagar')      apagar(id);
    });


    /* --- formulário: abrir vazio ou preenchido ---------------------- */
    $('btnNova').addEventListener('click', function () {
      limparForm();
      mostrarForm('Nova notícia');
    });

    $('btnCancelar').addEventListener('click', function () {
      if (!guarda.podeDescartar()) return;
      limparForm();
      mostrarLista();
    });

    function limparForm() {
      emEdicao = null;
      guarda.limpar();
      $('btnRascunho').textContent = 'Salvar rascunho';
      $('noticiaId').value = '';
      $('titulo').value = '';
      $('resumo').value = '';
      $('conteudo').value = '';
      $('imagemAlt').value = '';
        $('imagemLegenda').value = '';
        $('fonteNome').value = '';
        $('fonteUrl').value = '';
      $('categoria').value = 'Rede';
      $('publicadoEm').value = '';
      $('imagem').value = '';
      $('previa').hidden = true;
      arquivoEscolhido = null;
    }

    function abrirEdicao(id) {
      db.from('noticias').select('*').eq('id', id).single().then(function (r) {
        if (r.error) { aviso(traduzirErro(r.error)); return; }
        var n = r.data;
        emEdicao = n;
        $('btnRascunho').textContent = (emEdicao.status === 'publicado') ? 'Salvar rascunho (tira do site)' : 'Salvar rascunho';

        $('noticiaId').value = n.id;
        $('titulo').value = n.titulo || '';
        $('resumo').value = n.resumo || '';
        $('conteudo').value = n.conteudo || '';
        $('categoria').value = n.categoria || 'Rede';
        $('imagemAlt').value = n.imagem_alt || '';
        $('imagemLegenda').value = n.imagem_legenda || '';
        $('fonteNome').value = n.fonte_nome || '';
        $('fonteUrl').value = n.fonte_url || '';
        $('publicadoEm').value = paraCampoData(n.publicado_em);

        arquivoEscolhido = null;
        $('imagem').value = '';
        if (n.imagem_url) {
          $('previaImg').src = fotoNoPainel(n.imagem_url);
          $('previa').hidden = false;
        } else {
          $('previa').hidden = true;
        }

        mostrarForm('Editar notícia');
      }).catch(function (erro) { aviso(traduzirErro(erro)); });
    }

    /* ISO do banco → "AAAA-MM-DD" que o <input type="date"> entende,
       no fuso local (senão a data pula um dia). */
    function paraCampoData(iso) {
      if (!iso) return '';
      var d = new Date(iso);
      if (isNaN(d)) return '';
      return d.getFullYear() + '-' +
             String(d.getMonth() + 1).padStart(2, '0') + '-' +
             String(d.getDate()).padStart(2, '0');
    }

    /* "AAAA-MM-DD" → ISO. Fixa meio-dia local pra que a conversão de
       fuso nunca empurre a notícia pro dia anterior. */
    function doCampoData(valor) {
      if (!valor) return null;
      var d = new Date(valor + 'T12:00:00');
      return isNaN(d) ? null : d.toISOString();
    }


    /* --- prévia da imagem escolhida --------------------------------- */
    $('imagem').addEventListener('change', function (e) {
      var original = e.target.files && e.target.files[0];
      if (!original) { arquivoEscolhido = null; return; }

      // A foto é reduzida aqui no navegador (até 1800 px, JPEG) antes de
      // subir; o limite de 5 MB vale pro resultado, não pro arquivo bruto.
      util.comprimirImagem(original).then(function (f) {
        if (f.size > TAMANHO_MAX) {
          aviso('A imagem tem ' + (f.size / 1048576).toFixed(1) + ' MB mesmo depois de reduzida. O limite é 5 MB.');
          e.target.value = '';
          arquivoEscolhido = null;
          return;
        }

        limparAviso();
        arquivoEscolhido = f;
        $('previaImg').src = URL.createObjectURL(f);
        $('previa').hidden = false;
      });
    });

    /* Envia a imagem pro storage e devolve o endereço público dela. */
    function enviarImagem(original, slug) {
      return otimizarImagem(original).then(function (arquivo) {
      var ext = (arquivo.name.split('.').pop() || 'jpg').toLowerCase();
      var caminho = slug + '-' + Date.now() + '.' + ext;

      return db.storage.from(BUCKET)
        .upload(caminho, arquivo, { cacheControl: '31536000', upsert: false, contentType: arquivo.type || undefined })
        .then(function (r) {
          if (r.error) throw r.error;
          return db.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
        });
      });
    }


    /* --- salvar ------------------------------------------------------ */
    $('btnRascunho').addEventListener('click', function () { salvar('rascunho'); });
    $('btnPublicar').addEventListener('click', function () { salvar('publicado'); });

    function salvar(status) {
      limparAviso();

      /* Item publicado + "Salvar rascunho" = tira do site. Quem edita um
         item publicado costuma querer só gravar a mudança; sem este aviso,
         a página some e a pessoa não entende por quê. */
      if (status === 'rascunho' && emEdicao && emEdicao.status === 'publicado') {
        if (!window.confirm('Esta notícia está publicada no site.\n\n' +
              'Salvar como rascunho TIRA ela do ar; as mudanças ficam guardadas só aqui no painel.\n' +
              'Para mudar o texto e continuar no site, use "Publicar no site".\n\n' +
              'Tirar do site mesmo assim?')) {
          return;
        }
      }

      var titulo = $('titulo').value.trim();
      var resumo = $('resumo').value.trim();

      if (!titulo) { aviso('O título é obrigatório.'); $('titulo').focus(); return; }
      if (!resumo) { aviso('O resumo é obrigatório: é o texto que aparece no card.'); $('resumo').focus(); return; }

      var id = $('noticiaId').value;
      var botoes = [$('btnPublicar'), $('btnRascunho'), $('btnCancelar')];
      botoes.forEach(function (b) { b.disabled = true; });

      var dados = {
        titulo: titulo,
        resumo: resumo,
        conteudo: $('conteudo').value.trim() || null,
        categoria: $('categoria').value,
        imagem_alt: $('imagemAlt').value.trim() || null,
        imagem_legenda: $('imagemLegenda').value.trim() || null,
        fonte_nome: $('fonteNome').value.trim() || null,
        fonte_url: $('fonteUrl').value.trim() || null,
        status: status
      };

      // Data de publicação: só faz sentido quando está publicado.
      // Ordem: o que estiver no campo → a data que já existia → agora.
      dados.publicado_em = (status === 'publicado')
        ? (doCampoData($('publicadoEm').value)
           || (emEdicao && emEdicao.publicado_em)
           || new Date().toISOString())
        : doCampoData($('publicadoEm').value);

      // Encadeia: garantir slug → enviar imagem (se houver) → gravar.
      //
      // O slug de uma notícia JÁ PUBLICADA nunca muda, mesmo que o título
      // mude. Ele é o endereço dela: se mudar, todo link já compartilhado
      // (WhatsApp, e-mail, outro site) passa a dar "não encontrada".
      // Corrigir uma vírgula no título não pode quebrar o que já circulou.
      conferirVersao(db, 'noticias', emEdicao).then(function () { return manterEndereco(emEdicao, function (s) { return 'noticia-' + s + '.html'; }, function () { return gerarSlugUnico(titulo, id); }); })
        .then(function (slug) {
          dados.slug = slug;
          if (!arquivoEscolhido) return null;
          return enviarImagem(arquivoEscolhido, slug);
        })
        .then(function (url) {
          if (url) dados.imagem_url = url;
          return id
            ? db.from('noticias').update(dados).eq('id', id).select('id')
            : db.from('noticias').insert(dados).select('id');
        })
        .then(function (r) {
          var falha = falhaDeGravacao(r); if (falha) throw falha;
          // Foto trocada: a antiga vira órfã no storage. Limpa sem travar o fluxo.
          if (dados.imagem_url && emEdicao && emEdicao.imagem_url && emEdicao.imagem_url !== dados.imagem_url) {
            apagarDoStorage(BUCKET, emEdicao.imagem_url);
          }
          limparForm();
          mostrarLista();
          carregarLista();
          aviso(status === 'publicado'
            ? 'Publicado. O site é atualizado automaticamente em cerca de 2 minutos.'
            : 'Rascunho salvo. Não aparece no site enquanto não for publicado.', 'ok');
        })
        .catch(function (erro) {
          aviso(traduzirErro(erro));
        })
        .then(function () {
          botoes.forEach(function (b) { b.disabled = false; });
        });
    }

    /* O slug é o endereço da notícia e precisa ser único no banco.
       Se "parceria-com-o-tjmt" já existir, vira "parceria-com-o-tjmt-2".
       `ignorarId` evita que a própria notícia sendo editada conte como
       conflito consigo mesma. */
    function gerarSlugUnico(titulo, ignorarId) {
      var base = util.slugify(titulo) || 'noticia';

      return db.from('noticias').select('id,slug').like('slug', base + '%')
        .then(function (r) {
          if (r.error) throw r.error;
          var usados = (r.data || [])
            .filter(function (n) { return n.id !== ignorarId; })
            .map(function (n) { return n.slug; });

          if (usados.indexOf(base) === -1) return base;
          for (var i = 2; i < 500; i++) {
            if (usados.indexOf(base + '-' + i) === -1) return base + '-' + i;
          }
          return base + '-' + Date.now();
        });
    }


    /* --- publicar/despublicar direto da lista ----------------------- */
    function alterarStatus(id, status) {
      var mudanca = { status: status };

      if (status === 'publicado') {
        // Só carimba a data se ainda não existir. Uma notícia de agosto
        // que foi despublicada e volta ao ar continua sendo de agosto —
        // sem isto ela reaparecia com a data de hoje, no topo da lista,
        // como se fosse novidade.
        var atual = linhas.filter(function (n) { return n.id === id; })[0];
        if (!atual || !atual.publicado_em) {
          mudanca.publicado_em = new Date().toISOString();
        }
      }

      db.from('noticias').update(mudanca).eq('id', id).select('id').then(function (r) {
        var falha = falhaDeGravacao(r); if (falha) { aviso(traduzirErro(falha)); return; }
        carregarLista();
        aviso(status === 'publicado'
          ? 'Publicado. O site é atualizado automaticamente em cerca de 2 minutos.'
          : 'Despublicado. Sai do site no próximo build, em cerca de 2 minutos.', 'ok');
      }).catch(function (erro) { aviso(traduzirErro(erro)); });
    }


    /* --- apagar ----------------------------------------------------- */
    function apagar(id) {
      // confirm() é bloqueante e simples — aqui é o comportamento certo:
      // apagar não tem volta, então tem que custar um clique consciente.
      if (!window.confirm('Apagar esta notícia? Não dá pra desfazer.')) return;

      var alvo = linhas.filter(function (n) { return n.id === id; })[0];
      db.from('noticias').delete().eq('id', id).select('id').then(function (r) {
        var falha = falhaDeGravacao(r); if (falha) { aviso(traduzirErro(falha)); return; }
        if (alvo && alvo.imagem_url) apagarDoStorage(BUCKET, alvo.imagem_url);
        carregarLista();
        aviso('Notícia apagada.', 'ok');
      }).catch(function (erro) { aviso(traduzirErro(erro)); });
    }
  }


  /* Reduz a foto antes de subir (14/10/2026). Foto de celular chega com
     4000 px e 3 a 5 MB, e o site servia esse original até nos cards de
     360 px. Aqui ela vira no máximo 1600 px no lado maior (JPEG 0,82; PNG
     continua PNG, pra não perder transparência). Se não der pra ler a
     imagem, se ela já for pequena ou se o resultado sair maior, sobe o
     original, sem erro: nunca trava o envio por causa disto. */
  function otimizarImagem(arquivo, ladoMax) {
    ladoMax = ladoMax || 1600;
    var tipo = (arquivo && arquivo.type) || '';
    if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return Promise.resolve(arquivo);
    return new Promise(function (resolve) {
      var endereco = URL.createObjectURL(arquivo);
      var img = new Image();
      img.onerror = function () { URL.revokeObjectURL(endereco); resolve(arquivo); };
      img.onload = function () {
        URL.revokeObjectURL(endereco);
        var w = img.naturalWidth, h = img.naturalHeight;
        var escala = Math.min(1, ladoMax / Math.max(w, h));
        if (escala === 1 && arquivo.size < 400 * 1024) { resolve(arquivo); return; }
        var tela = document.createElement('canvas');
        tela.width = Math.round(w * escala);
        tela.height = Math.round(h * escala);
        var ctx = tela.getContext('2d');
        var saida = tipo === 'image/png' ? 'image/png' : 'image/jpeg';
        if (saida === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tela.width, tela.height); }
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, tela.width, tela.height);
        tela.toBlob(function (blob) {
          if (!blob || blob.size >= arquivo.size) { resolve(arquivo); return; }
          var base = (arquivo.name || 'imagem').replace(/\.[^.]+$/, '');
          resolve(new File([blob], base + (saida === 'image/png' ? '.png' : '.jpg'), { type: saida }));
        }, saida, 0.82);
      };
      img.src = endereco;
    });
  }

  return {
    montarConta: montarConta,
    apagarDoStorage: apagarDoStorage,
    montarSumario: montarSumario,
    iniciarLogin: iniciarLogin,
    iniciarNoticias: iniciarNoticias,
    iniciarNovaSenha: iniciarNovaSenha,

    /* Peças compartilhadas com painel-formacoes.js, que é um arquivo
       separado só pra este aqui não virar um monstro de mil linhas.
       Não são pra uso fora do painel. */
    interno: {
      $: $,
      aviso: aviso,
      limparAviso: limparAviso,
      traduzirErro: traduzirErro,
      falhaDeGravacao: falhaDeGravacao,
      manterEndereco: manterEndereco,
      conferirVersao: conferirVersao,
      sessaoValida: sessaoValida,
      protegerFormulario: protegerFormulario,
      fotoNoPainel: fotoNoPainel,
      otimizarImagem: otimizarImagem,
      /* Devolve o cliente do banco, ou null se o painel ainda não foi
         conectado (e nesse caso já explicou isso na tela). */
      conectar: function () { return exigirConfiguracao() ? db : null; }
    }
  };
})();
