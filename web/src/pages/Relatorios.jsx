import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useDados } from '../hooks.js';
import {
  baixarCSV, brl, dataBR, dataISO, hoje, rotuloForma, somarDias, telefone,
} from '../fmt.js';
import { Estado, StatusBadge, TituloPagina, resumoItens } from '../ui.jsx';

const PERIODOS = [
  ['hoje', 'Hoje'],
  ['ontem', 'Ontem'],
  ['semana', 'Esta semana'],
  ['mes', 'Este mês'],
  ['mes_anterior', 'Mês anterior'],
  ['personalizado', 'Período personalizado'],
];

function calcularPeriodo(tipo, personalizado) {
  const h = hoje();
  const [a, m] = h.split('-').map(Number);
  if (tipo === 'hoje') return { de: h, ate: h };
  if (tipo === 'ontem') return { de: somarDias(h, -1), ate: somarDias(h, -1) };
  if (tipo === 'semana') {
    const dia = new Date(a, m - 1, Number(h.slice(8))).getDay();
    const segunda = somarDias(h, -((dia + 6) % 7));
    return { de: segunda, ate: somarDias(segunda, 6) };
  }
  if (tipo === 'mes') return { de: dataISO(new Date(a, m - 1, 1)), ate: dataISO(new Date(a, m, 0)) };
  if (tipo === 'mes_anterior') return { de: dataISO(new Date(a, m - 2, 1)), ate: dataISO(new Date(a, m - 1, 0)) };
  return personalizado;
}

function Bloco({ rotulo, valor, destaque }) {
  return (
    <div className={`bloco-resumo ${destaque ? 'bloco-destaque' : ''}`}>
      <span className="bloco-rotulo">{rotulo}</span>
      <strong className="bloco-valor">{valor}</strong>
    </div>
  );
}

function Vendas({ de, ate }) {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/relatorios/vendas', { de, ate }), [de, ate]);

  function exportar() {
    baixarCSV(`vendas_${de}_a_${ate}.csv`, [
      ['Pedido', 'Data da venda', 'Cliente', 'Produtos', 'Total', 'Pago', 'Falta', 'Status'],
      ...dados.pedidos.map((p) => [p.numero_fmt, dataBR(p.data_venda), p.cliente_nome, resumoItens(p.itens), p.total.toFixed(2).replace('.', ','), p.pago.toFixed(2).replace('.', ','), p.falta.toFixed(2).replace('.', ','), p.status]),
    ]);
  }

  return (
    <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
      {dados && (
        <>
          <section className="grade-resumo">
            <Bloco rotulo="Quantidade de pedidos" valor={dados.resumo.pedidos} />
            <Bloco rotulo="Faturamento" valor={brl(dados.resumo.faturamento)} destaque />
            <Bloco rotulo="Valor recebido" valor={brl(dados.resumo.recebido)} />
            <Bloco rotulo="Valor pendente" valor={brl(dados.resumo.pendente)} />
          </section>
          <div className="duas-colunas">
            <section className="secao">
              <h2>Produtos vendidos</h2>
              {dados.produtos.length === 0 ? <p className="aviso-estado">Nada vendido no período.</p> : (
                <table className="tabela">
                  <thead><tr><th>Produto</th><th className="num">Qtd.</th><th className="num">Valor</th></tr></thead>
                  <tbody>{dados.produtos.map((p) => <tr key={p.nome}><td>{p.nome}</td><td className="num">{p.quantidade}</td><td className="num">{brl(p.valor)}</td></tr>)}</tbody>
                </table>
              )}
            </section>
            <section className="secao">
              <h2>Formas de pagamento</h2>
              {dados.formas.length === 0 ? <p className="aviso-estado">Nenhum pagamento no período.</p> : (
                <table className="tabela">
                  <thead><tr><th>Forma</th><th className="num">Pagamentos</th><th className="num">Valor</th></tr></thead>
                  <tbody>{dados.formas.map((f) => <tr key={f.forma}><td>{rotuloForma[f.forma]}</td><td className="num">{f.pagamentos}</td><td className="num">{brl(f.valor)}</td></tr>)}</tbody>
                </table>
              )}
            </section>
          </div>
          <section className="secao">
            <div className="titulo-pagina">
              <h2>Pedidos do período</h2>
              {dados.pedidos.length > 0 && <button type="button" className="botao botao-claro" onClick={exportar}>Baixar planilha (CSV)</button>}
            </div>
            {dados.pedidos.length === 0 ? <p className="aviso-estado">Nenhum pedido no período.</p> : (
              <div className="tabela-rolagem">
                <table className="tabela">
                  <thead><tr><th>Pedido</th><th>Data</th><th>Cliente</th><th>Produtos</th><th className="num">Total</th><th className="num">Falta</th><th>Status</th></tr></thead>
                  <tbody>
                    {dados.pedidos.map((p) => (
                      <tr key={p.id}>
                        <td><Link to={`/vendas/${p.id}`}>#{p.numero_fmt}</Link></td>
                        <td>{dataBR(p.data_venda)}</td>
                        <td>{p.cliente_nome}</td>
                        <td>{resumoItens(p.itens)}</td>
                        <td className="num">{brl(p.total)}</td>
                        <td className="num">{p.falta > 0 ? brl(p.falta) : '—'}</td>
                        <td><StatusBadge status={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </Estado>
  );
}

function Produtos({ de, ate }) {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/relatorios/produtos', { de, ate }), [de, ate]);
  const lista = dados?.produtos ?? [];
  const maximo = Math.max(...lista.map((p) => p.quantidade), 1);

  function exportar() {
    baixarCSV(`produtos_${de}_a_${ate}.csv`, [['Produto', 'Quantidade', 'Valor'], ...lista.map((p) => [p.nome, p.quantidade, p.valor.toFixed(2).replace('.', ',')])]);
  }

  return (
    <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={lista.length === 0 && 'Nenhum produto vendido no período.'}>
      <section className="secao">
        <div className="titulo-pagina">
          <h2>Mais vendidos</h2>
          <button type="button" className="botao botao-claro" onClick={exportar}>Baixar planilha (CSV)</button>
        </div>
        <ol className="ranking">
          {lista.map((p, i) => (
            <li key={p.nome}>
              <span className="ranking-pos">{i + 1}º</span>
              <span className="ranking-nome">{p.nome}</span>
              <span className="barras-h-trilho"><span style={{ width: `${(p.quantidade / maximo) * 100}%` }} /></span>
              <b>{p.quantidade}×</b>
              <small>{brl(p.valor)}</small>
            </li>
          ))}
        </ol>
      </section>
    </Estado>
  );
}

function Clientes({ de, ate }) {
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/relatorios/clientes', { de, ate }), [de, ate]);
  const lista = dados?.clientes ?? [];

  function exportar() {
    baixarCSV(`clientes_${de}_a_${ate}.csv`, [['Cliente', 'WhatsApp', 'Pedidos', 'Valor gasto'], ...lista.map((c) => [c.nome, telefone(c.whatsapp), c.pedidos, c.gasto.toFixed(2).replace('.', ',')])]);
  }

  return (
    <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={lista.length === 0 && 'Nenhuma compra no período.'}>
      <section className="secao">
        <div className="titulo-pagina">
          <h2>Clientes que mais compraram</h2>
          <button type="button" className="botao botao-claro" onClick={exportar}>Baixar planilha (CSV)</button>
        </div>
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead><tr><th>#</th><th>Cliente</th><th className="num">Pedidos</th><th className="num">Valor gasto</th></tr></thead>
            <tbody>
              {lista.map((c, i) => (
                <tr key={c.id}>
                  <td>{i + 1}º</td>
                  <td><Link to={`/clientes/${c.id}`}>{c.nome}</Link></td>
                  <td className="num">{c.pedidos}</td>
                  <td className="num">{brl(c.gasto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Estado>
  );
}

export default function Relatorios() {
  const [aba, setAba] = useState('vendas');
  const [tipo, setTipo] = useState('mes');
  const [personalizado, setPersonalizado] = useState({ de: somarDias(hoje(), -30), ate: hoje() });
  const periodo = useMemo(() => calcularPeriodo(tipo, personalizado), [tipo, personalizado]);
  const valido = periodo.de && periodo.ate && periodo.de <= periodo.ate;

  return (
    <>
      <TituloPagina titulo="Relatórios" />
      <div className="abas" role="tablist">
        {[['vendas', 'Vendas'], ['produtos', 'Produtos'], ['clientes', 'Clientes']].map(([k, r]) => (
          <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'ativa' : ''} onClick={() => setAba(k)}>{r}</button>
        ))}
      </div>

      <div className="filtros">
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Período">
          {PERIODOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
        {tipo === 'personalizado' && (
          <>
            <label className="filtro-data">De <input type="date" value={personalizado.de} onChange={(e) => setPersonalizado((p) => ({ ...p, de: e.target.value }))} /></label>
            <label className="filtro-data">até <input type="date" value={personalizado.ate} onChange={(e) => setPersonalizado((p) => ({ ...p, ate: e.target.value }))} /></label>
          </>
        )}
        {valido && <span className="campo-dica">{dataBR(periodo.de)} a {dataBR(periodo.ate)}</span>}
      </div>

      {!valido ? <p className="aviso-estado">Escolha uma data inicial que não seja depois da final.</p> : (
        <>
          {aba === 'vendas' && <Vendas {...periodo} />}
          {aba === 'produtos' && <Produtos {...periodo} />}
          {aba === 'clientes' && <Clientes {...periodo} />}
        </>
      )}
    </>
  );
}
