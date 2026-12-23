import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Busca dados ao abrir e sempre que as dependências mudarem. Mantém os dados antigos durante a recarga.
export function useDados(buscar, deps = []) {
  const [estado, setEstado] = useState({ dados: null, erro: null, carregando: true });
  const [versao, setVersao] = useState(0);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  useEffect(() => {
    let ativo = true;
    setEstado((e) => ({ ...e, carregando: true, erro: null }));
    buscarRef.current()
      .then((dados) => ativo && setEstado({ dados, erro: null, carregando: false }))
      .catch((erro) => ativo && setEstado({ dados: null, erro: erro.message, carregando: false }));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { ...estado, recarregar };
}

// Mensagens de WhatsApp configuradas pelo administrador
let cacheMensagens = null;
export function useMensagens() {
  const [mensagens, setMensagens] = useState(cacheMensagens);
  useEffect(() => {
    if (cacheMensagens) return;
    api.get('/configuracoes').then((m) => {
      cacheMensagens = m;
      setMensagens(m);
    }).catch(() => {});
  }, []);
  return mensagens;
}

export function limparCacheMensagens() {
  cacheMensagens = null;
}

export function useDebounce(valor, ms = 300) {
  const [atual, setAtual] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtual(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return atual;
}
