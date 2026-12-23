import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Contexto = createContext(null);

export function AuthProvider({ children }) {
  // undefined = ainda verificando a sessão; null = ninguém logado
  const [usuario, setUsuario] = useState(undefined);

  useEffect(() => {
    api.get('/auth/eu').then(setUsuario).catch(() => setUsuario(null));
    const expirou = () => setUsuario(null);
    window.addEventListener('sessao-expirada', expirou);
    return () => window.removeEventListener('sessao-expirada', expirou);
  }, []);

  const entrar = useCallback(async (login, pin) => {
    setUsuario(await api.post('/auth/entrar', { login, pin }));
  }, []);

  const sair = useCallback(async () => {
    await api.post('/auth/sair').catch(() => {});
    setUsuario(null);
  }, []);

  return <Contexto.Provider value={{ usuario, entrar, sair }}>{children}</Contexto.Provider>;
}

export const useAuth = () => useContext(Contexto);
