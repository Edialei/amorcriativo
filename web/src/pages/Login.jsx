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
        <svg viewBox="0 0 512 512" width="72" height="72" aria-hidden="true">
          <rect width="512" height="512" rx="112" fill="#E6007E" />
          <path d="M256 400C150 320 104 268 104 208c0-44 34-76 76-76 32 0 60 18 76 46 16-28 44-46 76-46 42 0 76 32 76 76 0 60-46 112-152 192z" fill="#fff" />
          <circle cx="256" cy="212" r="34" fill="#18BCC9" />
        </svg>
        <h1>Amor Criativo <b>PE</b></h1>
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
