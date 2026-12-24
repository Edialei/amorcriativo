import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { limparCacheMensagens, useDados } from '../hooks.js';
import { dataBR } from '../fmt.js';
import { rotuloPerfil } from '../menu.js';
import { Campo, Erro, Estado, Modal, TituloPagina, useAviso } from '../ui.jsx';

function FormUsuario({ inicial, aoSalvar, aoCancelar }) {
  const { usuario: eu } = useAuth();
  const novo = !inicial;
  const [u, setU] = useState({ nome: '', login: '', perfil: 'vendedor', ativo: true, pin: '', ...inicial });
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const proprio = inicial?.id === eu.id;

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setOcupado(true);
    try {
      if (novo) await api.post('/usuarios', u);
      else await api.put(`/usuarios/${inicial.id}`, u);
      aoSalvar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form onSubmit={enviar}>
      <Erro mensagem={erro} />
      <div className="grade-campos">
        <Campo rotulo="Nome"><input value={u.nome} onChange={(e) => setU({ ...u, nome: e.target.value })} required maxLength={80} /></Campo>
        <Campo rotulo="Usuário (para entrar)" dica={novo ? 'Letras minúsculas e números, sem espaços' : 'Não pode ser alterado'}>
          <input value={u.login} onChange={(e) => setU({ ...u, login: e.target.value })} required disabled={!novo} autoCapitalize="none" />
        </Campo>
        <Campo rotulo="Perfil">
          <select value={u.perfil} onChange={(e) => setU({ ...u, perfil: e.target.value })} disabled={proprio}>
            {Object.entries(rotuloPerfil).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </Campo>
        <Campo rotulo={novo ? 'PIN (4 a 6 números)' : 'Novo PIN (deixe em branco para manter)'}>
          <input
            type="password" inputMode="numeric" maxLength={6} value={u.pin} autoComplete="new-password"
            onChange={(e) => setU({ ...u, pin: e.target.value.replace(/\D/g, '') })} required={novo}
          />
        </Campo>
      </div>
      {!novo && (
        <label className="filtro-marcar">
          <input type="checkbox" checked={u.ativo} disabled={proprio} onChange={(e) => setU({ ...u, ativo: e.target.checked })} />
          Usuário ativo (pode entrar no sistema)
        </label>
      )}
      <div className="barra-salvar">
        <button type="button" className="botao botao-claro" onClick={aoCancelar}>Cancelar</button>
        <button type="submit" className="botao botao-principal" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </form>
  );
}

function Usuarios() {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/usuarios'));
  const [editando, setEditando] = useState(null);

  return (
    <section className="secao">
      <div className="titulo-pagina">
        <h2>Usuários e permissões</h2>
        <button type="button" className="botao botao-principal" onClick={() => setEditando('novo')}>+ Novo usuário</button>
      </div>
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        <ul className="lista-simples">
          {dados?.map((u) => (
            <li key={u.id} className={`linha-usuario ${u.ativo ? '' : 'inativo'}`}>
              <span><b>{u.nome}</b> <small>({u.login})</small></span>
              <span className="selo selo-azul">{rotuloPerfil[u.perfil]}</span>
              {!u.ativo && <span className="selo selo-vermelho">Inativo</span>}
              <button type="button" className="botao botao-claro" onClick={() => setEditando(u)}>Editar</button>
            </li>
          ))}
        </ul>
      </Estado>
      {editando && (
        <Modal titulo={editando === 'novo' ? 'Novo usuário' : 'Editar usuário'} aoFechar={() => setEditando(null)}>
          <FormUsuario
            inicial={editando === 'novo' ? null : editando}
            aoCancelar={() => setEditando(null)}
            aoSalvar={() => { setEditando(null); recarregar(); }}
          />
        </Modal>
      )}
    </section>
  );
}

function Categorias() {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/categorias'));
  const [nome, setNome] = useState('');
  const [msg, setMsg] = useState('');

  async function adicionar(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/categorias', { nome });
      setNome('');
      recarregar();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function remover(c) {
    if (!window.confirm(`Remover a categoria "${c.nome}"? Os produtos dela ficam sem categoria.`)) return;
    await api.del(`/categorias/${c.id}`);
    recarregar();
  }

  return (
    <section className="secao">
      <h2>Categorias de produtos</h2>
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        <ul className="lista-simples">
          {dados?.map((c) => (
            <li key={c.id} className="linha-pagamento">
              <span>{c.nome}</span>
              <button type="button" className="botao-texto" onClick={() => remover(c)}>Remover</button>
            </li>
          ))}
        </ul>
      </Estado>
      <form className="grade-campos" onSubmit={adicionar}>
        <Campo rotulo="Nova categoria"><input value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={80} /></Campo>
        <button type="submit" className="botao botao-turquesa">Adicionar</button>
      </form>
      {msg && <p className="texto-erro" role="alert">{msg}</p>}
    </section>
  );
}

const MENSAGENS = [
  ['msg_confirmado', 'Pedido confirmado'],
  ['msg_saiu', 'Pedido saiu para entrega'],
  ['msg_entregue', 'Pedido entregue'],
];

function MensagensWhatsapp() {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/configuracoes'));
  const [textos, setTextos] = useState({});
  const [msg, setMsg] = useState('');
  const avisar = useAviso();

  useEffect(() => {
    if (dados) setTextos(dados);
  }, [dados]);

  async function salvar(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api.put('/configuracoes', textos);
      limparCacheMensagens();
      avisar('Mensagens salvas.');
      recarregar();
    } catch (err) {
      setMsg(err.message);
    }
  }

  return (
    <section className="secao">
      <h2>Mensagens do WhatsApp</h2>
      <p className="campo-dica">Use {'{nome}'} para o primeiro nome do cliente e {'{numero}'} para o número do pedido.</p>
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        <form onSubmit={salvar}>
          {MENSAGENS.map(([chave, rotulo]) => (
            <Campo key={chave} rotulo={rotulo}>
              <textarea rows="3" maxLength={1000} value={textos[chave] ?? ''} onChange={(e) => setTextos({ ...textos, [chave]: e.target.value })} />
            </Campo>
          ))}
          <button type="submit" className="botao botao-principal">Salvar mensagens</button>
          {msg && <p className="texto-erro" role="alert">{msg}</p>}
        </form>
      </Estado>
    </section>
  );
}

function Eventos() {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/calendario/eventos'));
  const [e, setE] = useState({ titulo: '', data: '', tipo: 'comemorativa', recorrente: false });
  const [msg, setMsg] = useState('');

  async function adicionar(ev) {
    ev.preventDefault();
    setMsg('');
    try {
      await api.post('/calendario/eventos', e);
      setE({ titulo: '', data: '', tipo: 'comemorativa', recorrente: false });
      recarregar();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function remover(ev) {
    if (!window.confirm(`Remover "${ev.titulo}" do calendário?`)) return;
    await api.del(`/calendario/eventos/${ev.id}`);
    recarregar();
  }

  return (
    <section className="secao">
      <h2>Datas comemorativas e campanhas</h2>
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        <ul className="lista-simples">
          {dados?.map((ev) => (
            <li key={ev.id} className="linha-pagamento">
              <span>
                <b>{ev.titulo}</b> · {ev.recorrente ? `${dataBR(ev.data).slice(0, 5)} todo ano` : dataBR(ev.data)}
                {' '}<small>({ev.tipo === 'campanha' ? 'campanha' : 'data comemorativa'})</small>
              </span>
              <button type="button" className="botao-texto" onClick={() => remover(ev)}>Remover</button>
            </li>
          ))}
        </ul>
      </Estado>
      <form className="grade-campos" onSubmit={adicionar}>
        <Campo rotulo="Nome" className="largo"><input value={e.titulo} onChange={(x) => setE({ ...e, titulo: x.target.value })} required maxLength={100} /></Campo>
        <Campo rotulo="Data"><input type="date" value={e.data} onChange={(x) => setE({ ...e, data: x.target.value })} required /></Campo>
        <Campo rotulo="Tipo">
          <select value={e.tipo} onChange={(x) => setE({ ...e, tipo: x.target.value })}>
            <option value="comemorativa">Data comemorativa</option>
            <option value="campanha">Campanha</option>
          </select>
        </Campo>
        <label className="filtro-marcar">
          <input type="checkbox" checked={e.recorrente} onChange={(x) => setE({ ...e, recorrente: x.target.checked })} />
          Repete todo ano na mesma data
        </label>
        <button type="submit" className="botao botao-turquesa">Adicionar ao calendário</button>
      </form>
      {msg && <p className="texto-erro" role="alert">{msg}</p>}
    </section>
  );
}

export default function Configuracoes() {
  return (
    <>
      <TituloPagina titulo="Configurações" />
      <Usuarios />
      <Categorias />
      <MensagensWhatsapp />
      <Eventos />
    </>
  );
}
