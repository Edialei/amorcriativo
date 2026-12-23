// Cliente da API: sempre JSON, erros viram Error com a mensagem em português do servidor

async function chamar(metodo, url, corpo, { formulario = false } = {}) {
  const opcoes = { method: metodo, credentials: 'same-origin', headers: {} };
  if (corpo !== undefined) {
    if (formulario) {
      opcoes.body = corpo;
    } else {
      opcoes.headers['Content-Type'] = 'application/json';
      opcoes.body = JSON.stringify(corpo);
    }
  }

  let resposta;
  try {
    resposta = await fetch(`/api${url}`, opcoes);
  } catch {
    throw new Error('Sem conexão com o sistema. Verifique a internet e tente de novo.');
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    // resposta sem corpo
  }

  if (!resposta.ok) {
    if (resposta.status === 401 && !url.startsWith('/auth/')) {
      window.dispatchEvent(new Event('sessao-expirada'));
    }
    const erro = new Error(dados?.erro ?? 'Não foi possível concluir. Tente de novo.');
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

export const api = {
  get: (url, params) => {
    const filtros = Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== '');
    const consulta = filtros.length ? `?${new URLSearchParams(filtros)}` : '';
    return chamar('GET', url + consulta);
  },
  post: (url, corpo = {}) => chamar('POST', url, corpo),
  put: (url, corpo = {}) => chamar('PUT', url, corpo),
  patch: (url, corpo = {}) => chamar('PATCH', url, corpo),
  del: (url) => chamar('DELETE', url),
  enviarArquivo: (url, formulario) => chamar('POST', url, formulario, { formulario: true }),
};
