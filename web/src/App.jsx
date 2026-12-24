import { useState } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { MENU, menuDoPerfil, paginaInicial, rotuloPerfil } from './menu.js';
import Login from './pages/Login.jsx';
import Painel from './pages/Painel.jsx';
import Vendas from './pages/Vendas.jsx';
import NovaVenda from './pages/NovaVenda.jsx';
import PedidoDetalhe from './pages/PedidoDetalhe.jsx';
import Clientes from './pages/Clientes.jsx';
import ClienteDetalhe from './pages/ClienteDetalhe.jsx';
import Produtos from './pages/Produtos.jsx';
import Producao from './pages/Producao.jsx';
import Entregas from './pages/Entregas.jsx';
import Financeiro from './pages/Financeiro.jsx';
import Relatorios from './pages/Relatorios.jsx';
import Calendario from './pages/Calendario.jsx';
import Configuracoes from './pages/Configuracoes.jsx';
import Busca from './pages/Busca.jsx';
import Icone from './icones.jsx';
import { Avatar } from './ui.jsx';

function Logo() {
  return (
    <span className="logo">
      <img src="/logo.png" width="62" height="40" alt="Amor Criativo PE" />
    </span>
  );
}

function CaixaBusca() {
  const navegar = useNavigate();
  const [termo, setTermo] = useState('');
  function enviar(e) {
    e.preventDefault();
    if (termo.trim().length >= 2) {
      navegar(`/busca?q=${encodeURIComponent(termo.trim())}`);
      setTermo('');
    }
  }
  return (
    <form className="busca-topo" onSubmit={enviar} role="search">
      <input
        type="search"
        value={termo}
        onChange={(e) => setTermo(e.target.value)}
        placeholder="Buscar cliente, telefone, pedido, bairro…"
        aria-label="Busca geral"
      />
      <button type="submit" className="botao-icone" aria-label="Buscar"><Icone nome="buscar" /></button>
    </form>
  );
}

function ItemBarra({ m }) {
  return (
    <NavLink to={m.rota} className="barra-item">
      <span className="barra-icone"><Icone nome={m.icone} /></span>{m.rotulo}
    </NavLink>
  );
}

function Estrutura() {
  const { usuario, sair } = useAuth();
  const [menuAberto, setMenuAberto] = useState(false);
  const itens = menuDoPerfil(usuario.perfil);
  const podeBuscar = ['administrador', 'vendedor'].includes(usuario.perfil);
  const podeVender = podeBuscar;
  const principais = podeVender ? itens.slice(0, 3) : itens.slice(0, 4);
  const lado = podeVender ? 2 : principais.length;
  const fechar = () => setMenuAberto(false);

  return (
    <div className="estrutura">
      <header className="topo">
        <button type="button" className="botao-icone botao-menu" onClick={() => setMenuAberto(true)} aria-label="Abrir menu"><Icone nome="menu" /></button>
        <Logo />
        {podeBuscar && <CaixaBusca />}
        {podeVender && (
          <NavLink to="/vendas/nova" className="botao botao-principal botao-nova-topo">+ Nova venda</NavLink>
        )}
        <div className="usuario-topo">
          <span className="usuario-nome">{usuario.nome}<small>{rotuloPerfil[usuario.perfil]}</small></span>
          <button type="button" className="botao botao-claro" onClick={sair}>Sair</button>
        </div>
      </header>

      <nav className={`menu-lateral ${menuAberto ? 'aberto' : ''}`} aria-label="Menu principal">
        <div className="menu-gaveta-topo">
          <Logo />
          <button type="button" className="botao-icone" onClick={fechar} aria-label="Fechar menu"><Icone nome="fechar" /></button>
        </div>
        {itens.map((m) => (
          <NavLink key={m.rota} to={m.rota} onClick={fechar} className={`menu-item tom-${m.icone}`}>
            <span className="menu-icone-caixa"><Icone nome={m.icone} tamanho={20} /></span>{m.rotulo}
          </NavLink>
        ))}
        <div className="menu-rodape">
          <span className="menu-usuario">
            <Avatar nome={usuario.nome} />
            <span><b>{usuario.nome}</b>{rotuloPerfil[usuario.perfil]}</span>
          </span>
          <button type="button" className="botao botao-claro" onClick={sair}>Sair</button>
        </div>
      </nav>
      {menuAberto && <div className="menu-cortina" onClick={fechar} />}

      <main className="conteudo">
        <Outlet />
      </main>

      <nav className="barra-inferior" aria-label="Atalhos">
        {principais.slice(0, lado).map((m) => <ItemBarra key={m.rota} m={m} />)}
        {podeVender && (
          <NavLink to="/vendas/nova" className="barra-nova" aria-label="Nova venda">
            <Icone nome="mais" />
          </NavLink>
        )}
        {principais.slice(lado).map((m) => <ItemBarra key={m.rota} m={m} />)}
        <button type="button" className="barra-item" onClick={() => setMenuAberto(true)}>
          <span className="barra-icone"><Icone nome="menu" /></span>Menu
        </button>
      </nav>
    </div>
  );
}

function Protegida({ perfis, children }) {
  const { usuario } = useAuth();
  if (!perfis.includes(usuario.perfil)) return <Navigate to={paginaInicial(usuario.perfil)} replace />;
  return children;
}

const pagina = (rota, elemento) => {
  const perfis = MENU.find((m) => m.rota === rota)?.perfis ?? [];
  return <Protegida perfis={perfis}>{elemento}</Protegida>;
};

export default function App() {
  const { usuario } = useAuth();

  if (usuario === undefined) {
    return (
      <div className="tela-cheia tela-abrindo" role="status">
        <img src="/monograma.png" alt="" width="96" height="83" />
        <span className="so-leitor">Carregando…</span>
      </div>
    );
  }
  if (usuario === null) return <Login />;

  const gestao = ['administrador', 'vendedor'];
  return (
    <Routes>
      <Route element={<Estrutura />}>
        <Route index element={<Navigate to={paginaInicial(usuario.perfil)} replace />} />
        <Route path="/painel" element={pagina('/painel', <Painel />)} />
        <Route path="/vendas" element={pagina('/vendas', <Vendas />)} />
        <Route path="/vendas/nova" element={<Protegida perfis={gestao}><NovaVenda /></Protegida>} />
        <Route path="/vendas/:id" element={pagina('/vendas', <PedidoDetalhe />)} />
        <Route path="/vendas/:id/editar" element={<Protegida perfis={gestao}><NovaVenda /></Protegida>} />
        <Route path="/clientes" element={pagina('/clientes', <Clientes />)} />
        <Route path="/clientes/:id" element={pagina('/clientes', <ClienteDetalhe />)} />
        <Route path="/produtos" element={pagina('/produtos', <Produtos />)} />
        <Route path="/producao" element={pagina('/producao', <Producao />)} />
        <Route path="/entregas" element={pagina('/entregas', <Entregas />)} />
        <Route path="/financeiro" element={pagina('/financeiro', <Financeiro />)} />
        <Route path="/relatorios" element={pagina('/relatorios', <Relatorios />)} />
        <Route path="/calendario" element={pagina('/calendario', <Calendario />)} />
        <Route path="/configuracoes" element={pagina('/configuracoes', <Configuracoes />)} />
        <Route path="/busca" element={<Protegida perfis={gestao}><Busca /></Protegida>} />
        <Route path="*" element={<Navigate to={paginaInicial(usuario.perfil)} replace />} />
      </Route>
    </Routes>
  );
}
