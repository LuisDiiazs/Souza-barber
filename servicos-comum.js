/* Lista de serviços compartilhada pelo painel e pelo formulário de agendamento. */
(function () {
  'use strict';

  var CHAVE = 'souza-servicos';
  var CHAVE_DURACOES = 'souza-duracoes';
  var PADRAO = ['Corte de cabelo', 'Barba', 'Corte e barba'];
  var MAX_SERVICOS = 30;
  var DURACAO_PADRAO = 30;
  var DURACAO_MINIMA = 5;
  var DURACAO_MAXIMA = 240;

  function normalizar(lista) {
    if (!Array.isArray(lista)) return PADRAO.slice();

    var resultado = [];
    var nomesVistos = Object.create(null);
    lista.forEach(function (servico) {
      if (typeof servico !== 'string') return;
      var nome = servico.trim().replace(/\s+/g, ' ');
      var chaveNome = nome.toLowerCase();
      if (!nome || nome.length > 70 || nomesVistos[chaveNome] || resultado.length >= MAX_SERVICOS) return;
      nomesVistos[chaveNome] = true;
      resultado.push(nome);
    });

    return resultado.length ? resultado : PADRAO.slice();
  }

  function ler() {
    try {
      var salvo = localStorage.getItem(CHAVE);
      return salvo === null ? PADRAO.slice() : normalizar(JSON.parse(salvo));
    } catch (erro) {
      return PADRAO.slice();
    }
  }

  function salvar(lista) {
    var servicos = normalizar(lista);
    localStorage.setItem(CHAVE, JSON.stringify(servicos));
    return servicos;
  }

  function aplicarListaRemota(lista) {
    if (!Array.isArray(lista)) return false;

    var nomes = [];
    var duracoes = {};
    lista.forEach(function (item) {
      if (!item || typeof item.nome !== 'string') return;
      var nome = item.nome.trim().replace(/\s+/g, ' ');
      var minutos = Number(item.duracao_min);
      if (!nome) return;
      nomes.push(nome);
      if (Number.isFinite(minutos) && minutos >= DURACAO_MINIMA && minutos <= DURACAO_MAXIMA) {
        duracoes[chaveDoServico(nome)] = Math.round(minutos);
      }
    });

    if (nomes.length === 0) return false;

    try {
      localStorage.setItem(CHAVE, JSON.stringify(normalizar(nomes)));
      localStorage.setItem(CHAVE_DURACOES, JSON.stringify(duracoes));
      return true;
    } catch (erro) {
      return false;
    }
  }

  /* ---------- DURAÇÃO DE CADA SERVIÇO ---------- */
  function chaveDoServico(nome) {
    return String(nome || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function duracaoPadrao(nome) {
    var texto = chaveDoServico(nome);
    if (texto.indexOf('corte') !== -1 && texto.indexOf('barba') !== -1) return 60;
    return DURACAO_PADRAO;
  }

  function lerDuracoes() {
    try {
      var salvo = JSON.parse(localStorage.getItem(CHAVE_DURACOES) || '{}');
      if (!salvo || typeof salvo !== 'object' || Array.isArray(salvo)) return {};

      var mapa = {};
      Object.keys(salvo).forEach(function (chave) {
        var minutos = Number(salvo[chave]);
        if (Number.isFinite(minutos) && minutos >= DURACAO_MINIMA && minutos <= DURACAO_MAXIMA) {
          mapa[chave] = Math.round(minutos);
        }
      });
      return mapa;
    } catch (erro) {
      return {};
    }
  }

  function duracaoDoServico(nome) {
    var mapa = lerDuracoes();
    return mapa[chaveDoServico(nome)] || duracaoPadrao(nome);
  }

  function salvarDuracao(nome, minutos) {
    var chave = chaveDoServico(nome);
    var valor = Number(minutos);

    if (!chave) return duracaoPadrao(nome);
    if (!Number.isFinite(valor)) valor = duracaoPadrao(nome);
    valor = Math.min(DURACAO_MAXIMA, Math.max(DURACAO_MINIMA, Math.round(valor)));

    var mapa = lerDuracoes();
    mapa[chave] = valor;
    localStorage.setItem(CHAVE_DURACOES, JSON.stringify(mapa));
    return valor;
  }

  /* ---------- HORÁRIOS E CONFLITOS ---------- */
  function horarioParaMinutos(horario) {
    var partes = /^(\d{1,2}):(\d{2})$/.exec(String(horario || '').trim());
    if (!partes) return null;

    var horas = Number(partes[1]);
    var minutos = Number(partes[2]);
    if (horas > 23 || minutos > 59) return null;

    return horas * 60 + minutos;
  }

  function minutosParaHorario(minutos) {
    if (!Number.isFinite(minutos)) return '';
    var total = ((Math.round(minutos) % 1440) + 1440) % 1440;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  /* Intervalo ocupado por um pedido: início + duração do serviço */
  function intervaloDoPedido(pedido) {
    var inicio = horarioParaMinutos(pedido && pedido.horario);
    if (inicio === null) return null;

    var duracao = duracaoDoServico(pedido && pedido.servico);
    return { inicio: inicio, fim: inicio + duracao, duracao: duracao };
  }

  function haConflito(intervaloA, intervaloB) {
    if (!intervaloA || !intervaloB) return false;
    return intervaloA.inicio < intervaloB.fim && intervaloB.inicio < intervaloA.fim;
  }

  function formatarIntervalo(pedido) {
    var intervalo = intervaloDoPedido(pedido);
    if (!intervalo) return '';
    return minutosParaHorario(intervalo.inicio) + ' – ' + minutosParaHorario(intervalo.fim);
  }

  window.ServicosBarbearia = {
    chave: CHAVE,
    chaveDuracoes: CHAVE_DURACOES,
    padrao: PADRAO.slice(),
    maximo: MAX_SERVICOS,
    duracaoPadrao: DURACAO_PADRAO,
    duracaoMinima: DURACAO_MINIMA,
    duracaoMaxima: DURACAO_MAXIMA,
    ler: ler,
    salvar: salvar,
    aplicarListaRemota: aplicarListaRemota,
    lerDuracoes: lerDuracoes,
    duracaoDoServico: duracaoDoServico,
    salvarDuracao: salvarDuracao,
    horarioParaMinutos: horarioParaMinutos,
    minutosParaHorario: minutosParaHorario,
    intervaloDoPedido: intervaloDoPedido,
    haConflito: haConflito,
    formatarIntervalo: formatarIntervalo
  };
})();
