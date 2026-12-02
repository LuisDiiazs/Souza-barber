/* Mantém conteúdo suficiente para a faixa repetir sem deixar espaços vazios */
(function configurarFaixaAnimada() {
  const faixa = document.querySelector('.faixa');
  const conteudo = document.querySelector('.faixa-conteudo');
  const textoOriginal = conteudo && conteudo.querySelector('span');
  const movimentoReduzido = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!faixa || !conteudo || !textoOriginal || movimentoReduzido) return;

  function preencherFaixa() {
    const quantidadeAnterior = conteudo.children.length;

    while (conteudo.scrollWidth < faixa.clientWidth * 2) {
      const copia = textoOriginal.cloneNode(true);
      copia.setAttribute('aria-hidden', 'true');
      conteudo.appendChild(copia);
    }

    if (conteudo.children.length !== quantidadeAnterior) {
      conteudo.style.animationDuration = (15 * conteudo.children.length / 2) + 's';
    }
  }

  preencherFaixa();
  window.addEventListener('resize', preencherFaixa);
})();

/* ============================================================
   EFEITO DE DIGITAÇÃO NA FRASE DA LOGO (sem cursor)
   ============================================================ */
const fraseParte1 = document.getElementById('frase-parte-1');
const fraseDestaque = document.getElementById('frase-destaque');
const fraseParte2 = document.getElementById('frase-parte-2');

const segmentosFrase = [
  { el: fraseParte1, texto: 'Renove seu visual na ' },
  { el: fraseDestaque, texto: 'Souza Barber Shop' },
  { el: fraseParte2, texto: '. Praticidade e excelência em cada corte.' }
];

function mostrarFraseCompleta() {
  segmentosFrase.forEach(function (segmento) {
    segmento.el.textContent = segmento.texto;
  });
}

function digitarFrase() {
  let indiceSegmento = 0;
  let indiceLetra = 0;

  function proximaLetra() {
    if (indiceSegmento >= segmentosFrase.length) return;

    const segmento = segmentosFrase[indiceSegmento];

    if (indiceLetra < segmento.texto.length) {
      segmento.el.textContent += segmento.texto.charAt(indiceLetra);
      indiceLetra++;
      setTimeout(proximaLetra, 45);
    } else {
      indiceSegmento++;
      indiceLetra = 0;
      setTimeout(proximaLetra, 220);
    }
  }

  setTimeout(proximaLetra, 550);
}

if (fraseParte1 && fraseDestaque && fraseParte2) {
  const semAnimacao = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (semAnimacao) {
    mostrarFraseCompleta();
  } else {
    digitarFrase();
  }
}

/* ============================================================
   SELO ABERTO / FECHADO (definido via localStorage)
   ============================================================ */
const CHAVE_STATUS = 'souza-status';
const selo = document.getElementById('status-selo');
const seloTexto = document.getElementById('status-selo-texto');
const botaoAgendar = document.querySelector('.barra-agendar');
const avisoIndisponivel = document.getElementById('aviso-indisponivel');
const fecharAvisoIndisponivel = document.querySelector('.aviso-indisponivel-fechar');

function aplicarSelo() {
  let status = 'fechado';

  try {
    status = localStorage.getItem(CHAVE_STATUS) === 'aberto' ? 'aberto' : 'fechado';
  } catch (erro) {
    /* se o navegador bloquear, fica FECHADO */
  }

  selo.classList.toggle('aberto', status === 'aberto');
  selo.classList.toggle('fechado', status === 'fechado');
  seloTexto.textContent = status === 'aberto' ? 'Aberto' : 'Fechado';

  if (botaoAgendar) {
    const aberto = status === 'aberto';
    botaoAgendar.classList.toggle('indisponivel', !aberto);
    botaoAgendar.setAttribute('aria-disabled', String(!aberto));
    botaoAgendar.title = aberto ? 'Fazer um agendamento' : 'Agendamentos indisponíveis enquanto a barbearia estiver fechada';
    botaoAgendar.textContent = 'Agendar';
  }

  document.title = (status === 'aberto' ? 'ABERTO • ' : 'FECHADO • ') + 'Souza Barber Shop';
}

if (botaoAgendar) {
  botaoAgendar.addEventListener('click', function (evento) {
    if (botaoAgendar.getAttribute('aria-disabled') === 'true') {
      evento.preventDefault();
      if (avisoIndisponivel) {
        avisoIndisponivel.hidden = false;
        avisoIndisponivel.classList.add('visivel');
      }
    }
  });
}

if (avisoIndisponivel && fecharAvisoIndisponivel) {
  fecharAvisoIndisponivel.addEventListener('click', function () {
    avisoIndisponivel.classList.remove('visivel');
    avisoIndisponivel.hidden = true;
  });
}

aplicarSelo();

/* Atualiza na hora quando o status é trocado no painel admin */
window.addEventListener('storage', function (evento) {
  if (evento.key === CHAVE_STATUS) aplicarSelo();
});
window.addEventListener('souza:status-atualizado', aplicarSelo);
if (window.SouzaDB) SouzaDB.iniciarSincronizacaoPublica();

/* Também atualiza ao voltar para a aba/site */
window.addEventListener('focus', aplicarSelo);
document.addEventListener('visibilitychange', function () {
  if (!document.hidden) aplicarSelo();
});

const linhaBanner = document.querySelector('.contato-banner-linha');
if (linhaBanner) {
  const CHAVE_GALERIA = 'souza-galeria';
  let imagensGaleria = [];
  let galeriaCompartilhada = null;
  let indiceImagemAtual = 0;
  let inicioToque = null;
  let mudandoPosicao = false;

  function lerGaleria() {
    if (Array.isArray(galeriaCompartilhada)) return galeriaCompartilhada;

    try {
      const imagens = JSON.parse(localStorage.getItem(CHAVE_GALERIA) || '[]');
      if (!Array.isArray(imagens)) throw new Error('Formato da galeria inválido.');
      return imagens.filter(function (imagem) {
        return imagem && typeof imagem.nome === 'string' &&
          typeof imagem.src === 'string' && imagem.src.indexOf('data:image/') === 0;
      });
    } catch (erro) {
      console.error('Não foi possível carregar as imagens do carrossel.', erro);
      return [];
    }
  }

  function atualizarImagens() {
    if (imagensGaleria.length === 0) return;

    const imagensPorPosicao = {
      'posicao-esquerda': (indiceImagemAtual - 1 + imagensGaleria.length) % imagensGaleria.length,
      'posicao-central': indiceImagemAtual,
      'posicao-direita': (indiceImagemAtual + 1) % imagensGaleria.length
    };

    Object.keys(imagensPorPosicao).forEach(function (classe) {
      const imagem = linhaBanner.querySelector('img.' + classe);
      if (!imagem) return;
      const dados = imagensGaleria[imagensPorPosicao[classe]];
      imagem.src = dados.src;
      imagem.alt = dados.nome;
    });
  }

  function prepararGaleria() {
    imagensGaleria = lerGaleria();
    indiceImagemAtual = 0;

    if (imagensGaleria.length > 1) {
      linhaBanner.replaceChildren();
      ['posicao-esquerda', 'posicao-central', 'posicao-direita'].forEach(function (classe) {
        const imagem = document.createElement('img');
        imagem.className = 'contato-banner ' + classe;
        imagem.width = 240;
        imagem.height = 300;
        linhaBanner.append(imagem);
      });
    } else if (imagensGaleria.length === 1) {
      linhaBanner.replaceChildren();

      const esquerda = document.createElement('div');
      esquerda.className = 'contato-bloco-vazio posicao-esquerda';
      esquerda.setAttribute('aria-hidden', 'true');

      const centro = document.createElement('img');
      centro.className = 'contato-banner posicao-central';
      centro.width = 240;
      centro.height = 300;
      centro.src = imagensGaleria[0].src;
      centro.alt = imagensGaleria[0].nome;

      const direita = document.createElement('div');
      direita.className = 'contato-bloco-vazio posicao-direita';
      direita.setAttribute('aria-hidden', 'true');

      linhaBanner.append(esquerda, centro, direita);
    } else {
      linhaBanner.replaceChildren();
      ['posicao-esquerda', 'posicao-central', 'posicao-direita'].forEach(function (classe) {
        const bloco = document.createElement('div');
        bloco.className = 'contato-bloco-vazio ' + classe;
        bloco.setAttribute('aria-hidden', 'true');
        linhaBanner.append(bloco);
      });
    }

    atualizarImagens();
  }

  function posicionarBlocos(direcao) {
    if (mudandoPosicao) return;
    mudandoPosicao = true;

    const esquerda = linhaBanner.querySelector('.posicao-esquerda');
    const centro = linhaBanner.querySelector('.posicao-central');
    const direita = linhaBanner.querySelector('.posicao-direita');
    if (!esquerda || !centro || !direita) {
      mudandoPosicao = false;
      return;
    }

    if (direcao > 0) {
      esquerda.classList.replace('posicao-esquerda', 'posicao-central');
      centro.classList.replace('posicao-central', 'posicao-direita');
      direita.classList.replace('posicao-direita', 'posicao-esquerda');
    } else {
      direita.classList.replace('posicao-direita', 'posicao-central');
      centro.classList.replace('posicao-central', 'posicao-esquerda');
      esquerda.classList.replace('posicao-esquerda', 'posicao-direita');
    }

    if (imagensGaleria.length > 0) {
      indiceImagemAtual = (indiceImagemAtual + (direcao > 0 ? -1 : 1) + imagensGaleria.length) % imagensGaleria.length;
      atualizarImagens();
    }

    window.setTimeout(function () {
      mudandoPosicao = false;
    }, 380);
  }

  prepararGaleria();
  window.addEventListener('storage', function (evento) {
    if (evento.key === CHAVE_GALERIA || evento.key === null) prepararGaleria();
  });
  window.addEventListener('souza:galeria-atualizada', function (evento) {
    galeriaCompartilhada = evento.detail;
    prepararGaleria();
  });

  linhaBanner.addEventListener('pointerdown', function (evento) {
    if (evento.button !== 0) return;
    const blocoCentral = evento.target.closest('.posicao-central');
    if (!blocoCentral || !linhaBanner.contains(blocoCentral)) return;
    inicioToque = { x: evento.clientX, y: evento.clientY };
    blocoCentral.setPointerCapture(evento.pointerId);
  });

  linhaBanner.addEventListener('pointerup', function (evento) {
    if (!inicioToque) return;
    const distanciaX = evento.clientX - inicioToque.x;
    const distanciaY = evento.clientY - inicioToque.y;
    inicioToque = null;

    if (Math.abs(distanciaX) > 40 && Math.abs(distanciaX) > Math.abs(distanciaY)) {
      posicionarBlocos(distanciaX < 0 ? -1 : 1);
    }
  });

  linhaBanner.addEventListener('pointercancel', function () {
    inicioToque = null;
  });

  const prefereMovimentoReduzido = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefereMovimentoReduzido) {
    window.setInterval(function () {
      if (document.visibilityState === 'visible') posicionarBlocos(-1);
    }, 4000);
  }
}

/* ============================================================
   ANIMAÇÃO DE ENTRADA — remove a camada depois que as placas passam
   ============================================================ */
const camadaEntrada = document.getElementById('entrada-placas');
if (camadaEntrada) {
  const removerCamadaEntrada = function () {
    camadaEntrada.remove();
  };

  const ultimaPlaca = camadaEntrada.lastElementChild;
  if (ultimaPlaca) {
    ultimaPlaca.addEventListener('animationend', removerCamadaEntrada, { once: true });
  }

  /* Garantia extra caso a animação não rode (aba em segundo plano, etc.) */
  window.setTimeout(removerCamadaEntrada, 2400);
}

/* ============================================================
   CONTA DO CLIENTE (SESSÃO SALVA NESTE NAVEGADOR)
   ============================================================ */
function sessaoDeContaValida() {
  try {
    const sessao = JSON.parse(localStorage.getItem('souza-usuario-logado') || 'null');
    if (!sessao || !sessao.email) return null;

    const usuarios = JSON.parse(localStorage.getItem('souza-usuarios') || '[]');
    const email = String(sessao.email).toLowerCase();
    const existe = Array.isArray(usuarios) && usuarios.some(function (usuario) {
      return String(usuario && usuario.email || '').toLowerCase() === email;
    });

    return existe ? sessao : null;
  } catch (erro) {
    return null;
  }
}

/* ============================================================
   PEDIDO PENDENTE DO CLIENTE
   A bolinha amarela aparece no perfil enquanto o pedido do
   próprio cliente estiver aguardando resposta do barbeiro.
   ============================================================ */
function chaveDoEmail(valor) {
  if (window.AnalisadorEmail && typeof AnalisadorEmail.chave === 'function') {
    return AnalisadorEmail.chave(valor);
  }
  return String(valor == null ? '' : valor).trim().toLowerCase();
}

function estadoPedidoDoCliente(sessao) {
  if (!sessao || !sessao.email) return false;

  try {
    const pedidos = JSON.parse(localStorage.getItem('souza-agendamentos') || '[]');
    if (!Array.isArray(pedidos)) return null;

    const chaveConta = chaveDoEmail(sessao.email);
    const nomeConta = String(sessao.nome || '').trim().toLowerCase();

    const pedidosCliente = pedidos.filter(function (pedido) {
      if (!pedido) return false;

      if (pedido.emailConta) {
        return chaveDoEmail(pedido.emailConta) === chaveConta;
      }

      return Boolean(nomeConta) && String(pedido.nome || '').trim().toLowerCase() === nomeConta;
    });

    if (pedidosCliente.some(function (pedido) {
      const estado = pedido.status === 'aceito' || pedido.status === 'recusado' || pedido.status === 'concluido'
        ? pedido.status
        : 'pendente';
      return estado === 'pendente';
    })) return 'pendente';

    if (pedidosCliente.some(function (pedido) {
      return pedido.status === 'aceito';
    })) return 'aceito';

    return null;
  } catch (erro) {
    return null;
  }
}

function temPedidoPendente(sessao) {
  return estadoPedidoDoCliente(sessao) === 'pendente';
}

/* ============================================================
   LINK DE CONTA NA BARRA SUPERIOR
   Sem conta: botão "Entrar".
   Com conta: círculo de perfil (estilo WhatsApp, sem foto).
   ============================================================ */
(function atualizarLinkConta() {
  const link = document.getElementById('link-conta');
  if (!link) return;

  const iconePerfil =
    '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false" aria-hidden="true">' +
      '<path d="M12 12a4.2 4.2 0 1 0 0-8.4A4.2 4.2 0 0 0 12 12Zm0 1.9c-4 0-7.2 2-7.2 4.6 0 .8.6 1.4 1.4 1.4h11.6c.8 0 1.4-.6 1.4-1.4 0-2.6-3.2-4.6-7.2-4.6Z"/>' +
    '</svg>';

  /* Se o navegador estiver com o CSS antigo em cache, aplica o formato
     de círculo direto no elemento para a barra não quebrar. */
  function garantirFormatoAvatar() {
    const estilo = getComputedStyle(link);
    if (estilo.borderRadius === '50%' && estilo.width === '42px') {
      link.removeAttribute('style');
      return;
    }

    link.style.width = '42px';
    link.style.height = '42px';
    link.style.padding = '0';
    link.style.display = 'inline-flex';
    link.style.alignItems = 'center';
    link.style.justifyContent = 'center';
    link.style.borderRadius = '50%';
    link.style.background = '#0b0b0d';
    link.style.borderColor = 'rgba(255, 255, 255, 0.55)';
    link.style.color = '#fff';
  }

  function desenharLinkConta() {
    const sessao = sessaoDeContaValida();
    const estadoPedido = sessao ? estadoPedidoDoCliente(sessao) : null;
    const pendente = estadoPedido === 'pendente';
    const aceito = estadoPedido === 'aceito';

    link.classList.toggle('tem-pendente', pendente);
    link.classList.toggle('tem-aceito', aceito);

    if (sessao && sessao.nome) {
      link.classList.add('barra-login-avatar');
      link.innerHTML = iconePerfil;
      link.setAttribute('aria-label', 'Minha conta de ' + sessao.nome +
        (pendente ? '. Você tem um pedido pendente.' : aceito ? '. Seu pedido foi aceito.' : ''));
      link.title = pendente ? 'Minha conta — pedido pendente' : aceito ? 'Minha conta — pedido aceito' : 'Minha conta';
      garantirFormatoAvatar();
      return;
    }

    link.classList.remove('barra-login-avatar');
    link.removeAttribute('style');
    link.textContent = 'Entrar';
    link.setAttribute('aria-label', 'Entrar na sua conta');
    link.title = 'Entrar';
  }

  desenharLinkConta();

  window.addEventListener('storage', function (evento) {
    if (evento.key === 'souza-usuario-logado' || evento.key === 'souza-usuarios' ||
        evento.key === 'souza-agendamentos' || evento.key === null) {
      desenharLinkConta();
    }
  });

  /* Mantém a barra correta ao voltar pelo histórico (bfcache) ou trocar de aba */
  window.addEventListener('pageshow', desenharLinkConta);
  window.addEventListener('focus', desenharLinkConta);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) desenharLinkConta();
  });
})();

/* ============================================================
   ACESSO ESCONDIDO AO PAINEL
   Só navega para o painel quando há uma conta logada.
   Sem conta, o clique no logo não faz nada.
   ============================================================ */
(function acessoEscondidoAoPainel() {
  const link = document.querySelector('.barra-logo-link');
  if (!link) return;

  function atualizarRotulo() {
    if (sessaoDeContaValida()) {
      link.setAttribute('aria-label', 'Abrir painel de controle');
      link.title = 'Painel de controle';
    } else {
      link.setAttribute('aria-label', 'Souza Barber Shop');
      link.removeAttribute('title');
    }
  }

  atualizarRotulo();

  link.addEventListener('click', function (evento) {
    if (sessaoDeContaValida()) return;
    evento.preventDefault();
    evento.stopPropagation();
  });

  window.addEventListener('storage', function (evento) {
    if (evento.key === 'souza-usuario-logado' || evento.key === 'souza-usuarios' || evento.key === null) {
      atualizarRotulo();
    }
  });
})();

