/* ============================================================
   PAINEL — ACESSO (PIN) E DADOS COMPARTILHADOS
   ============================================================ */
(function () {
  'use strict';

  var PIN_CORRETO = '172807';
  var CHAVE_ACESSO = 'souza-area-reservada-autorizada';
  var CHAVE_STATUS = 'souza-status';
  var CHAVE_GALERIA = 'souza-galeria';
  var CHAVE_PEDIDOS = 'souza-agendamentos';
  var CHAVE_USUARIOS = 'souza-usuarios';

  function lerJSON(chave, padrao) {
    try {
      var valor = JSON.parse(localStorage.getItem(chave) || 'null');
      return valor == null ? padrao : valor;
    } catch (erro) {
      return padrao;
    }
  }

  function salvarJSON(chave, valor) {
    localStorage.setItem(chave, JSON.stringify(valor));
    if (chave === CHAVE_PEDIDOS) atualizarContadorPedidos();
  }

  function lerPedidos() {
    var pedidos = lerJSON(CHAVE_PEDIDOS, []);
    return Array.isArray(pedidos) ? pedidos : [];
  }

  function atualizarContadorPedidos() {
    var elementos = document.querySelectorAll('[data-contador-pedidos-pendentes]');
    if (!elementos.length) return;

    var quantidade = lerPedidos().filter(function (pedido) {
      return pedido && (!pedido.status || pedido.status === 'pendente');
    }).length;

    Array.prototype.forEach.call(elementos, function (elemento) {
      elemento.textContent = String(quantidade);
      elemento.hidden = quantidade === 0;
      elemento.setAttribute('aria-label', quantidade + (quantidade === 1 ? ' pedido pendente' : ' pedidos pendentes'));
    });
  }

  /* Sessão de conta (login com Gmail) válida apenas se o usuário existir */
  function sessaoDeConta() {
    var sessao = lerJSON('souza-usuario-logado', null);
    if (!sessao || !sessao.email) return null;

    var usuarios = lerJSON(CHAVE_USUARIOS, []);
    if (!Array.isArray(usuarios)) return null;

    var email = String(sessao.email).toLowerCase();
    var existe = usuarios.some(function (usuario) {
      return String(usuario && usuario.email || '').toLowerCase() === email;
    });

    return existe ? sessao : null;
  }

  function formatarData(data) {
    if (typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return 'Data não informada';
    return data.split('-').reverse().join('/');
  }

  window.Painel = {
    chaves: {
      acesso: CHAVE_ACESSO,
      status: CHAVE_STATUS,
      galeria: CHAVE_GALERIA,
      pedidos: CHAVE_PEDIDOS
    },
    lerJSON: lerJSON,
    salvarJSON: salvarJSON,
    lerPedidos: lerPedidos,
    formatarData: formatarData,
    atualizarContadorPedidos: atualizarContadorPedidos
  };

  var telaLogin = document.getElementById('tela-login');
  var telaPainel = document.getElementById('tela-painel');
  if (!telaLogin || !telaPainel) return;

  /* Portão de acesso: o painel só abre para quem está logado em uma conta */
  var sessaoPainel = sessaoDeConta();
  if (!sessaoPainel) {
    var paginaAtual = location.pathname.split('/').pop() || 'area-reservada.html';
    location.replace('login.html?voltar=' + encodeURIComponent(paginaAtual));
    return;
  }

  /* Deixa claro de qual conta o painel está sendo acessado */
  var subtituloPainel = telaLogin.querySelector('.login-cartao > p');
  if (subtituloPainel) {
    subtituloPainel.textContent = 'Olá, ' + (sessaoPainel.nome || 'cliente') +
      '! Digite o PIN para acessar o painel.';
  }

  var formularioPin = document.getElementById('form-pin');
  var campoPin = document.getElementById('campo-pin');
  var botaoAlternarPin = document.getElementById('alternar-pin');
  var tracoOlho = document.getElementById('traco-olho');
  var mensagemPin = document.getElementById('mensagem-pin');
  var botaoSair = document.getElementById('btn-sair');

  atualizarContadorPedidos();
  window.addEventListener('storage', function (evento) {
    if (evento.key === CHAVE_PEDIDOS || evento.key === null) atualizarContadorPedidos();
  });
  window.addEventListener('focus', atualizarContadorPedidos);

  /* Estado inicial do campo: PIN oculto e olho com o traço diagonal */
  if (campoPin) campoPin.type = 'password';
  if (tracoOlho) tracoOlho.removeAttribute('hidden');

  function liberarAcesso() {
    telaLogin.hidden = true;
    telaPainel.hidden = false;
  }

  try {
    if (sessionStorage.getItem(CHAVE_ACESSO) === 'sim') liberarAcesso();
  } catch (erro) { /* segue para o login */ }

  if (botaoAlternarPin && campoPin && tracoOlho) {
    botaoAlternarPin.addEventListener('click', function () {
      var vaiMostrar = campoPin.type === 'password';
      campoPin.type = vaiMostrar ? 'text' : 'password';

      /* PIN visível = olho limpo (sem traço); PIN oculto = olho com traço na diagonal */
      if (vaiMostrar) {
        tracoOlho.setAttribute('hidden', '');
      } else {
        tracoOlho.removeAttribute('hidden');
      }

      botaoAlternarPin.setAttribute('aria-pressed', String(vaiMostrar));
      botaoAlternarPin.setAttribute('aria-label', vaiMostrar ? 'Ocultar PIN' : 'Mostrar PIN');
      botaoAlternarPin.title = vaiMostrar ? 'Ocultar PIN' : 'Mostrar PIN';
      campoPin.focus();
    });
  }

  if (formularioPin && campoPin) {
    formularioPin.addEventListener('submit', function (evento) {
      evento.preventDefault();
      if (campoPin.value !== PIN_CORRETO) {
        if (mensagemPin) mensagemPin.textContent = 'PIN incorreto. Tente novamente.';
        campoPin.value = '';
        campoPin.focus();
        return;
      }
      if (mensagemPin) mensagemPin.textContent = '';
      try { sessionStorage.setItem(CHAVE_ACESSO, 'sim'); } catch (erro) { /* acesso só nesta aba */ }
      liberarAcesso();
    });
  }

  if (botaoSair) {
    botaoSair.addEventListener('click', function () {
      try {
        sessionStorage.removeItem(CHAVE_ACESSO);
      } catch (erro) { /* ignora */ }
      window.location.href = 'index.html';
    });
  }
})();
