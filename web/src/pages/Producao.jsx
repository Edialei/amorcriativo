import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados } from '../hooks.js';
import { dataBR, diaDaSemana, hoje, somarDias } from '../fmt.js';
import { AcoesStatus, Estado, StatusBadge, TituloPagina, resumoItens } from '../ui.jsx';

export default function Producao() {
  const { usuario } = useAuth();
  const [data, setData] = useState(hoje());
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/producao', { data }), [data]);
  const gestao = ['administrador', 'vendedor'].includes(usuario.perfil);

  return (
    <>
      <TituloPagina titulo="Produção" />
      <div className="seletor-dia">
        <button type="button" className="botao botao-claro" onClick={() => setData(somarDias(data, -1))} aria-label="Dia anterior">←</button>
        <div className="seletor-dia-centro">
          <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} aria-label="Data da produção" />
          <span>{diaDaSemana(data)}</span>
        </div>
        <button type="button" className="botao botao-claro" onClick={() => setData(somarDias(data, 1))} aria-label="Próximo dia">→</button>
        <button type="button" className="botao botao-turquesa" onClick={() => setData(hoje())}>Hoje</button>
      </div>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        {dados && (
          <>
            <section className="secao">
              <h2>Produção — {dataBR(data).slice(0, 5)}</h2>
              {dados.produtos.length === 0
                ? <p className="aviso-estado">Nada para produzir nesta data.</p>
                : (
                  <ul className="lista-producao">
                    {dados.produtos.map((p) => (
                      <li key={p.nome}>
                        <span className="producao-qtd">{p.total}</span>
                        <span className="producao-nome">{p.nome}</span>
                        <span className="producao-estado">
                          {p.a_produzir > 0 ? <b className="texto-alerta">faltam {p.a_produzir}</b> : <b className="texto-ok">tudo pronto</b>}
                          {p.prontos > 0 && p.a_produzir > 0 && <small>{p.prontos} pronto(s)</small>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
            </section>

            {dados.pedidos.length > 0 && (
              <section className="secao">
                <h2>Pedidos do dia</h2>
                <div className="grade-cartoes">
                  {dados.pedidos.map((p) => (
                    <article key={p.id} className="cartao">
                      <div className="cartao-linha">
                        <strong>
                          {gestao ? <Link to={`/vendas/${p.id}`}>Pedido #{p.numero_fmt}</Link> : `Pedido #${p.numero_fmt}`}
                          {p.hora_entrega && <small> · entrega {p.hora_entrega}</small>}
                        </strong>
                        <StatusBadge status={p.status} />
                      </div>
                      <div className="cartao-produto">{resumoItens(p.itens)}</div>
                      {p.personalizacao && <p className="cartao-nota"><b>Personalização:</b> {p.personalizacao}</p>}
                      {p.mensagem_cartao && <p className="cartao-nota"><b>Cartão:</b> {p.mensagem_cartao}</p>}
                      {p.observacoes && <p className="cartao-nota"><b>Obs.:</b> {p.observacoes}</p>}
                      <AcoesStatus pedido={p} aoMudar={recarregar} />
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </Estado>
    </>
  );
}
