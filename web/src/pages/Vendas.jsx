import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados, useDebounce } from '../hooks.js';
import { LISTA_STATUS, STATUS_INFO } from '../menu.js';
import { Estado, PedidoCartao, TituloPagina } from '../ui.jsx';

export default function Vendas() {
  const { usuario } = useAuth();
  const [params, setParams] = useSearchParams();
  const [busca, setBusca] = useState('');
  const termo = useDebounce(busca.trim());
  const status = params.get('status') ?? '';
  const pendente = params.get('pendente') === '1';
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');

  const { dados, erro, carregando, recarregar } = useDados(
    () => api.get('/pedidos', { q: termo, status, pendente: pendente ? '1' : '', venda_de: de, venda_ate: ate, ordem: 'recentes', limite: 200 }),
    [termo, status, pendente, de, ate],
  );

  function mudar(chave, valor) {
    const novo = new URLSearchParams(params);
    if (valor) novo.set(chave, valor);
    else novo.delete(chave);
    setParams(novo, { replace: true });
  }

  const gestao = ['administrador', 'vendedor'].includes(usuario.perfil);

  return (
    <>
      <TituloPagina titulo="Vendas">
        {gestao && <Link to="/vendas/nova" className="botao botao-principal botao-grande">+ Nova venda</Link>}
      </TituloPagina>

      <div className="filtros">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por cliente, produto ou número"
          aria-label="Buscar pedidos"
        />
        <select value={status} onChange={(e) => mudar('status', e.target.value)} aria-label="Filtrar por status">
          <option value="">Todos os status</option>
          {LISTA_STATUS.map((s) => <option key={s} value={s}>{STATUS_INFO[s].rotulo}</option>)}
        </select>
        {gestao && (
          <label className="filtro-marcar">
            <input type="checkbox" checked={pendente} onChange={(e) => mudar('pendente', e.target.checked ? '1' : '')} />
            Só pendentes de pagamento
          </label>
        )}
        <label className="filtro-data">
          Vendas de
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </label>
        <label className="filtro-data">
          até
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </label>
      </div>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={dados?.length === 0 && 'Nenhum pedido encontrado com esses filtros.'}>
        <div className="grade-cartoes">
          {dados?.map((p) => <PedidoCartao key={p.id} pedido={p} comAcoes={usuario.perfil === 'producao'} aoMudar={recarregar} />)}
        </div>
      </Estado>
    </>
  );
}
