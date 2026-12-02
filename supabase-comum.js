/* ============================================================
   SUPABASE — REGISTRO DOS DADOS DO SITE
   ------------------------------------------------------------
   O site continua funcionando com o localStorage. Este módulo
   espelha dados no Supabase e sincroniza status, serviços e
   galeria entre os navegadores.

   Se o banco estiver fora do ar, nada quebra: as funções
   retornam false e o site segue normalmente.
   ============================================================ */
(function () {
  'use strict';

  var URL_PROJETO = 'https://nyhudfmhprktglcmboda.supabase.co';
  var CHAVE_PUBLICA = 'sb_publishable_Lk-po04hY3Hphkpq1aUTyA_j2dLIdun';
  var CABECALHOS = {
    apikey: CHAVE_PUBLICA,
    Authorization: 'Bearer ' + CHAVE_PUBLICA,
    'Content-Type': 'application/json'
  };

  var CHAVE_BACKFILL = 'souza-supabase-backfill';
  var CHAVE_TENTATIVA = 'souza-supabase-tentativa';
  var INTERVALO_TENTATIVA = 10 * 60 * 1000;
  var avisos = Object.create(null);

  function enviar(caminho, corpo) {
    if (typeof fetch !== 'function') return Promise.resolve(false);

    return fetch(URL_PROJETO + '/rest/v1/' + caminho, {
      method: 'POST',
      headers: CABECALHOS,
      body: JSON.stringify(corpo || {})
    }).then(function (resposta) {
      if (resposta.ok) return true;

      return resposta.text().then(function (texto) {
        var marca = caminho + '|' + resposta.status;
        if (!avisos[marca]) {
          avisos[marca] = true;
          console.warn('[Supabase] ' + caminho + ' respondeu ' + resposta.status + ': ' + texto);
        }
        return false;
      });
    }).catch(function (erro) {
      if (!avisos.offline) {
        avisos.offline = true;
        console.warn('[Supabase] Sem conexão com o banco:', erro && erro.message ? erro.message : erro);
      }
      return false;
    });
  }

  function rpc(nome, argumentos) {
    return enviar('rpc/' + nome, argumentos);
  }

  function consultarRpc(nome, argumentos) {
    if (typeof fetch !== 'function') return Promise.resolve(null);

    return fetch(URL_PROJETO + '/rest/v1/rpc/' + nome, {
      method: 'POST',
      headers: CABECALHOS,
      body: JSON.stringify(argumentos || {})
    }).then(function (resposta) {
      if (!resposta.ok) {
        return resposta.text().then(function (texto) {
          var marca = 'rpc/' + nome + '|' + resposta.status;
          if (!avisos[marca]) {
            avisos[marca] = true;
            console.warn('[Supabase] rpc/' + nome + ' respondeu ' + resposta.status + ': ' + texto);
          }
          return null;
        });
      }
      return resposta.json();
    }).catch(function (erro) {
      if (!avisos.offline) {
        avisos.offline = true;
        console.warn('[Supabase] Sem conexão com o banco:', erro && erro.message ? erro.message : erro);
      }
      return null;
    });
  }

  function lerJSON(chave, padrao) {
    try {
      var valor = JSON.parse(localStorage.getItem(chave) || 'null');
      return valor == null ? padrao : valor;
    } catch (erro) {
      return padrao;
    }
  }

  function dataLocal() {
    var agora = new Date();
    var mes = String(agora.getMonth() + 1).padStart(2, '0');
    var dia = String(agora.getDate()).padStart(2, '0');
    return agora.getFullYear() + '-' + mes + '-' + dia;
  }

  function chaveDoServico(nome) {
    return String(nome || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function duracaoDoServico(nome) {
    var mapa = lerJSON('souza-duracoes', {});
    var minutos = mapa && Number(mapa[chaveDoServico(nome)]);

    if (Number.isFinite(minutos) && minutos >= 5 && minutos <= 240) {
      return Math.round(minutos);
    }

    var texto = chaveDoServico(nome);
    return texto.indexOf('corte') !== -1 && texto.indexOf('barba') !== -1 ? 60 : 30;
  }

  /* ---------- CADASTROS E LOGINS ---------- */
  function registrarCadastro(dados) {
    if (!dados || !dados.email) return Promise.resolve(false);

    return rpc('registrar_cadastro', {
      p_nome: dados.nome || '',
      p_email: dados.email,
      p_senha_hash: dados.hash || '',
      p_senha_sal: dados.sal || '',
      p_criado_em: dados.criadoEm || new Date().toISOString()
    });
  }

  function registrarLogin(dados, tipo) {
    if (!dados || !dados.email) return Promise.resolve(false);

    return rpc('registrar_login', {
      p_nome: dados.nome || '',
      p_email: dados.email,
      p_tipo: tipo || 'login',
      p_user_agent: navigator.userAgent || '',
      p_criado_em: new Date().toISOString()
    });
  }

  /* ---------- AGENDAMENTOS ---------- */
  function salvarAgendamento(pedido) {
    if (!pedido || !pedido.id) return Promise.resolve(false);

    return rpc('salvar_agendamento', {
      p_id: String(pedido.id),
      p_nome: pedido.nome || '',
      p_celular: pedido.celular || '',
      p_email_conta: pedido.emailConta || '',
      p_servico: pedido.servico || 'Serviço',
      p_data: pedido.data,
      p_horario: pedido.horario,
      p_duracao_min: duracaoDoServico(pedido.servico),
      p_status: pedido.status || 'pendente',
      p_criado_em: pedido.criadoEm || new Date().toISOString()
    });
  }

  function listarAgendamentos(dataInicial) {
    return consultarRpc('listar_agendamentos', {
      p_a_partir: dataInicial || dataLocal()
    });
  }

  /* ---------- SERVIÇOS ---------- */
  function salvarServico(nome, duracaoMin, ativo) {
    if (!nome) return Promise.resolve(false);

    return rpc('salvar_servico', {
      p_nome: nome,
      p_duracao_min: Number(duracaoMin) || duracaoDoServico(nome),
      p_ativo: ativo !== false
    });
  }

  function sincronizarServicos(lista) {
    if (!Array.isArray(lista)) return Promise.resolve(false);

    var servicos = lista.map(function (nome) {
      return { nome: nome, duracao_min: duracaoDoServico(nome) };
    });

    return rpc('sincronizar_servicos', { p_servicos: servicos });
  }

  function listarServicos() {
    return consultarRpc('listar_servicos', {});
  }

  function obterVersaoServicos() {
    return consultarRpc('obter_versao_servicos', {});
  }

  /* ---------- FUNCIONAMENTO ---------- */
  function registrarFuncionamento(data, aberto) {
    return rpc('registrar_funcionamento', {
      p_data: data || dataLocal(),
      p_aberto: Boolean(aberto)
    });
  }

  function definirStatusBarbearia(status) {
    if (status !== 'aberto' && status !== 'fechado') return Promise.resolve(false);

    return registrarFuncionamento(dataLocal(), status === 'aberto').then(function (ok) {
      if (!ok) return false;
      return obterStatusBarbearia().then(function (salvo) {
        return salvo === status;
      });
    });
  }

  function obterStatusBarbearia() {
    return consultarRpc('obter_status_barbearia', {});
  }

  /* ---------- GALERIA COMPARTILHADA ---------- */
  function listarImagensGaleria() {
    return consultarRpc('listar_imagens_galeria', {});
  }

  function obterVersaoGaleria() {
    return consultarRpc('obter_versao_galeria', {});
  }

  function salvarImagemGaleria(id, nome, src) {
    if (!id || !nome || !src) return Promise.resolve(false);

    return rpc('salvar_imagem_galeria', {
      p_id: String(id),
      p_nome: String(nome),
      p_src: String(src)
    });
  }

  function removerImagemGaleria(id) {
    if (!id) return Promise.resolve(false);
    return rpc('remover_imagem_galeria', { p_id: String(id) });
  }

  function iniciarSincronizacaoPublica() {
    var statusEmAndamento = false;
    var galeriaEmAndamento = false;
    var servicosEmAndamento = false;
    var versaoGaleria = null;
    var versaoServicos = null;

    function atualizarStatus() {
      if (statusEmAndamento) return;
      statusEmAndamento = true;
      obterStatusBarbearia().then(function (status) {
        if (status !== 'aberto' && status !== 'fechado') return;
        var anterior = null;
        try {
          anterior = localStorage.getItem('souza-status');
          if (anterior !== status) localStorage.setItem('souza-status', status);
        } catch (erro) { /* cache opcional */ }
        if (anterior !== status) {
          window.dispatchEvent(new CustomEvent('souza:status-atualizado', { detail: status }));
        }
      }).then(function () {
        statusEmAndamento = false;
      });
    }

    function atualizarGaleria() {
      if (galeriaEmAndamento) return;
      galeriaEmAndamento = true;
      obterVersaoGaleria().then(function (versao) {
        if (typeof versao !== 'string' || versao === versaoGaleria) return;
        return listarImagensGaleria().then(function (imagens) {
          if (!Array.isArray(imagens)) return;
          versaoGaleria = versao;
          window.dispatchEvent(new CustomEvent('souza:galeria-atualizada', { detail: imagens }));
        });
      }).then(function () {
        galeriaEmAndamento = false;
      });
    }

    function atualizarServicos() {
      if (servicosEmAndamento) return;
      servicosEmAndamento = true;
      obterVersaoServicos().then(function (versao) {
        if (typeof versao !== 'string' || versao === versaoServicos) return;
        return listarServicos().then(function (servicos) {
          if (!Array.isArray(servicos)) return;

          var aplicados = window.ServicosBarbearia &&
            typeof window.ServicosBarbearia.aplicarListaRemota === 'function'
            ? window.ServicosBarbearia.aplicarListaRemota(servicos)
            : false;
          if (!aplicados && servicos.length) {
            try {
              localStorage.setItem('souza-servicos', JSON.stringify(servicos.map(function (item) {
                return item && item.nome;
              }).filter(Boolean)));
              var duracoes = {};
              servicos.forEach(function (item) {
                if (item && item.nome) {
                  duracoes[chaveDoServico(item.nome)] = Number(item.duracao_min) || 30;
                }
              });
              localStorage.setItem('souza-duracoes', JSON.stringify(duracoes));
            } catch (erro) {
              console.warn('[Supabase] Não foi possível atualizar o cache dos serviços:', erro);
            }
          }

          versaoServicos = versao;
          window.dispatchEvent(new CustomEvent('souza:servicos-atualizados', { detail: servicos }));
        });
      }).then(function () {
        servicosEmAndamento = false;
      });
    }

    function atualizarDados() {
      atualizarStatus();
      atualizarGaleria();
      atualizarServicos();
    }

    atualizarDados();
    window.setInterval(atualizarStatus, 3000);
    window.setInterval(function () {
      atualizarGaleria();
      atualizarServicos();
    }, 15000);
    window.addEventListener('focus', atualizarDados);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) atualizarDados();
    });
  }

  /* ---------- ENVIO INICIAL DOS DADOS JÁ EXISTENTES ---------- */
  function podeTentarBackfill() {
    try {
      if (localStorage.getItem(CHAVE_BACKFILL)) return false;

      var ultima = Number(localStorage.getItem(CHAVE_TENTATIVA) || 0);
      if (ultima && Date.now() - ultima < INTERVALO_TENTATIVA) return false;

      localStorage.setItem(CHAVE_TENTATIVA, String(Date.now()));
      return true;
    } catch (erro) {
      return false;
    }
  }

  function sincronizarTudo() {
    if (!podeTentarBackfill()) return Promise.resolve(true);

    var tarefas = [];

    var usuarios = lerJSON('souza-usuarios', []);
    if (Array.isArray(usuarios)) {
      usuarios.forEach(function (usuario) {
        if (usuario && usuario.email && usuario.hash && usuario.sal) {
          tarefas.push(registrarCadastro({
            nome: usuario.nome,
            email: usuario.email,
            hash: usuario.hash,
            sal: usuario.sal,
            criadoEm: usuario.criadoEm
          }));
        }
      });
    }

    var pedidos = lerJSON('souza-agendamentos', []);
    if (Array.isArray(pedidos)) {
      pedidos.slice(-60).forEach(function (pedido) {
        if (pedido && pedido.id && pedido.data && pedido.horario) {
          tarefas.push(salvarAgendamento(pedido));
        }
      });
    }

    return Promise.all(tarefas).then(function (resultados) {
      var tudoCerto = resultados.every(function (resultado) {
        return resultado === true;
      });

      if (tudoCerto) {
        try { localStorage.setItem(CHAVE_BACKFILL, new Date().toISOString()); } catch (erro) { /* ignora */ }
      }
      return tudoCerto;
    });
  }

  window.SouzaDB = {
    url: URL_PROJETO,
    chave: CHAVE_PUBLICA,
    dataLocal: dataLocal,
    duracaoDoServico: duracaoDoServico,
    registrarCadastro: registrarCadastro,
    registrarLogin: registrarLogin,
    salvarAgendamento: salvarAgendamento,
    listarAgendamentos: listarAgendamentos,
    salvarServico: salvarServico,
    sincronizarServicos: sincronizarServicos,
    listarServicos: listarServicos,
    obterVersaoServicos: obterVersaoServicos,
    registrarFuncionamento: registrarFuncionamento,
    definirStatusBarbearia: definirStatusBarbearia,
    obterStatusBarbearia: obterStatusBarbearia,
    listarImagensGaleria: listarImagensGaleria,
    obterVersaoGaleria: obterVersaoGaleria,
    salvarImagemGaleria: salvarImagemGaleria,
    removerImagemGaleria: removerImagemGaleria,
    iniciarSincronizacaoPublica: iniciarSincronizacaoPublica,
    sincronizarTudo: sincronizarTudo
  };

  /* Envia os dados que já estavam no navegador. */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      sincronizarTudo();
    });
  } else {
    sincronizarTudo();
  }
})();
