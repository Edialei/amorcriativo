import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { Campo, Erro } from '../ui.jsx';

export default function Login() {
  const { entrar } = useAuth();
  const [login, setLogin] = useState('');
  const [pin, setPin] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setOcupado(true);
    try {
      await entrar(login.trim(), pin);
    } catch (err) {
      setErro(err.message);
      setPin('');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="login-tela">
      <form className="login-caixa" onSubmit={enviar}>
        <img src="/logo.png" className="login-logo" width="240" height="155" alt="" />
        <h1 className="so-leitor">Amor Criativo <b>PE</b></h1>
        <p className="login-sub">Entre com seu usuário e PIN</p>
        <Campo rotulo="Usuário">
          <input
            id="login"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            required
          />
        </Campo>
        <Campo rotulo="PIN">
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{4,6}"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            autoComplete="current-password"
            required
          />
        </Campo>
        <Erro mensagem={erro} />
        <button type="submit" className="botao botao-principal botao-grande" disabled={ocupado || pin.length < 4 || !login.trim()}>
          {ocupado ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
