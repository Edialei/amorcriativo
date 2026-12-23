import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useDados } from '../hooks.js';
import { telefone } from '../fmt.js';
import { Estado, PedidoCartao, TituloPagina } from '../ui.jsx';

export default function Busca() {
  const [params] = useSearchParams();
  const termo = params.get('q') ?? '';
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/busca', { q: termo }), [termo]);
  const vazio = dados && dados.clientes.length === 0 && dados.pedidos.length === 0;

  return (
    <>
      <TituloPagina titulo={`Busca: ${termo}`} />
      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={vazio && `Nada encontrado para "${termo}".`}>
        {dados && (
          <>
            {dados.clientes.length > 0 && (
              <section className="secao">
                <h2>Clientes ({dados.clientes.length})</h2>
                <ul className="lista-simples">
                  {dados.clientes.map((c) => (
                    <li key={c.id} className="linha-pendente">
                      <Link to={`/clientes/${c.id}`}><b>{c.nome}</b><small>{telefone(c.whatsapp)}{c.bairro ? ` · ${c.bairro}` : ''}</small></Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {dados.pedidos.length > 0 && (
              <section className="secao">
                <h2>Pedidos ({dados.pedidos.length})</h2>
                <div className="grade-cartoes">
                  {dados.pedidos.map((p) => <PedidoCartao key={p.id} pedido={p} />)}
                </div>
              </section>
            )}
          </>
        )}
      </Estado>
    </>
  );
}
