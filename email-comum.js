/* ============================================================
   ANALISADOR DE E-MAIL
   Valida o formato do endereço e exige uma conta @gmail.com.
   ============================================================ */
(function () {
  'use strict';

  var DOMINIO_ACEITO = 'gmail.com';
  var TAMANHO_MINIMO_LOCAL = 6;
  var TAMANHO_MAXIMO_LOCAL = 30;
  var TAMANHO_MAXIMO_EMAIL = 254;

  /* Chave de comparação: ignora maiúsculas e os pontos do Gmail
     (no Gmail, "luis.teste" e "luisteste" são o mesmo endereço). */
  function chave(valor) {
    var email = String(valor == null ? '' : valor).trim().toLowerCase();
    var arroba = email.lastIndexOf('@');
    if (arroba <= 0) return email;
    return email.slice(0, arroba).replace(/\./g, '') + email.slice(arroba);
  }

  function falha(motivo, codigo) {
    return {
      valido: false,
      email: '',
      chave: '',
      motivo: motivo,
      codigo: codigo,
      provedor: ''
    };
  }

  function mensagemDominio(dominio) {
    if (dominio === 'gmail' || /^gmail\.(com\.br|co|coml|con|cim|cm|comm)$/.test(dominio)) {
      return 'O domínio do Gmail está incompleto ou incorreto. Use @gmail.com.';
    }

    if (/gmail|gmai|gmal|gmial|gmil/.test(dominio)) {
      return 'Você quis dizer @gmail.com? Confira o domínio digitado.';
    }

    if (dominio.indexOf('.') === -1) {
      return 'Falta o ".com" no domínio (ex.: @gmail.com).';
    }

    return 'Este site aceita apenas contas @gmail.com.';
  }

  function analisar(valor) {
    var bruto = String(valor == null ? '' : valor);
    var email = bruto.trim().toLowerCase();

    if (!email) return falha('Informe seu Gmail.', 'vazio');
    if (/\s/.test(bruto.trim())) return falha('O Gmail não pode ter espaços.', 'espaco');
    if (email.length > TAMANHO_MAXIMO_EMAIL) return falha('Este Gmail é longo demais.', 'longo');

    var partes = email.split('@');
    if (partes.length !== 2) {
      return falha(
        email.indexOf('@') === -1
          ? 'Falta o @ no Gmail (ex.: seunome@gmail.com).'
          : 'O Gmail precisa ter apenas um @.',
        'arroba'
      );
    }

    var local = partes[0];
    var dominio = partes[1];

    if (!local) return falha('Falta o nome antes do @.', 'local-vazio');
    if (!dominio) return falha('Falta o domínio depois do @ (ex.: gmail.com).', 'dominio-vazio');

    if (local.length < TAMANHO_MINIMO_LOCAL || local.length > TAMANHO_MAXIMO_LOCAL) {
      return falha('O nome do Gmail precisa ter entre 6 e 30 caracteres.', 'local-tamanho');
    }

    if (!/^[a-z0-9.]+$/.test(local)) {
      return falha('Use apenas letras, números e pontos antes do @ (sem acentos, espaços ou símbolos).', 'local-caracteres');
    }

    if (local.charAt(0) === '.' || local.charAt(local.length - 1) === '.') {
      return falha('O nome do Gmail não pode começar nem terminar com ponto.', 'local-ponto');
    }

    if (local.indexOf('..') !== -1) {
      return falha('O nome do Gmail não pode ter dois pontos seguidos.', 'local-pontos');
    }

    if (dominio !== DOMINIO_ACEITO) {
      return falha(mensagemDominio(dominio), 'dominio');
    }

    return {
      valido: true,
      email: local + '@' + dominio,
      chave: local.replace(/\./g, '') + '@' + dominio,
      motivo: '',
      codigo: '',
      provedor: 'Gmail'
    };
  }

  window.AnalisadorEmail = {
    dominioAceito: DOMINIO_ACEITO,
    minimo: TAMANHO_MINIMO_LOCAL,
    maximo: TAMANHO_MAXIMO_LOCAL,
    analisar: analisar,
    chave: chave
  };
})();
