import { useState } from 'react';
import { api } from '../api.js';
import { useDados } from '../hooks.js';
import { brl, diaMesBR, mesAtual, nomeDoMes, rotuloForma, somarMeses } from '../fmt.js';
import { Estado, TituloPagina } from '../ui.jsx';

// Barras verticais simples. `valor` define a altura; o rótulo curto vai embaixo.
export function Barras({ itens, rotuloVazio = 'Sem vendas neste período.' }) {
  if (itens.length === 0) return <p className="aviso-estado">{rotuloVazio}</p>;
  const maximo = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <div className="barras" role="list">
      {itens.map((i) => (
        <div key={i.chave} className="barra-coluna" role="listitem" title={`${i.titulo}: ${brl(i.valor)}`}>
          <span className="barra-valor">{i.valor >= 1000 ? `${(i.valor / 1000).toFixed(1).replace('.', ',')}k` : Math.round(i.valor)}</span>
          <span className="barra-haste" style={{ height: `${Math.max((i.valor / maximo) * 100, 2)}%` }} />
          <span className="barra-rotulo">{i.rotulo}</span>
        </div>
      ))}
    </div>
  );
}

export function BarrasHorizontais({ itens, formato = brl }) {
  const maximo = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ul className="barras-h">
      {itens.map((i) => (
        <li key={i.chave}>
          <span className="barras-h-nome">{i.nome}</span>
          <span className="barras-h-trilho"><span style={{ width: `${(i.valor / maximo) * 100}%` }} /></span>
          <b>{formato(i.valor)}</b>
          {i.extra && <small>{i.extra}</small>}
        </li>
      ))}
    </ul>
  );
}

function Bloco({ rotulo, valor, destaque }) {
  return (
    <div className={`bloco-resumo ${destaque ? 'bloco-destaque' : ''}`}>
      <span className="bloco-rotulo">{rotulo}</span>
      <strong className="bloco-valor">{valor}</strong>
    </div>
  );
}

export default function Financeiro() {
  const [mes, setMes] = useState(mesAtual());
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/financeiro', { mes }), [mes]);

  return (
    <>
      <TituloPagina titulo="Financeiro" />
      <div className="seletor-dia">
        <button type="button" className="botao botao-claro" onClick={() => setMes(somarMeses(mes, -1))} aria-label="Mês anterior">←</button>
        <div className="seletor-dia-centro">
          <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} aria-label="Mês" />
          <span>{nomeDoMes(mes)}</span>
        </div>
        <button type="button" className="botao botao-claro" onClick={() => setMes(somarMeses(mes, 1))} aria-label="Próximo mês">→</button>
        <button type="button" className="botao botao-turquesa" onClick={() => setMes(mesAtual())}>Este mês</button>
      </div>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        {dados && (
          <>
            <p className="campo-dica">Conta os pedidos vendidos no mês, sem os cancelados.</p>
            <section className="grade-resumo" aria-label="Resumo do mês">
              <Bloco rotulo="Faturamento do mês" valor={brl(dados.resumo.faturamento)} destaque />
              <Bloco rotulo="Recebido" valor={brl(dados.resumo.recebido)} />
              <Bloco rotulo="Pendente" valor={brl(dados.resumo.pendente)} />
              <Bloco rotulo="Quantidade de pedidos" valor={dados.resumo.pedidos} />
              <Bloco rotulo="Valor médio dos pedidos" valor={brl(dados.resumo.valor_medio)} />
            </section>

            <section className="secao">
              <h2>Vendas por dia</h2>
              <Barras
                itens={dados.porDia.map((d) => ({ chave: d.data, titulo: diaMesBR(d.data), rotulo: d.data.slice(8), valor: d.valor }))}
              />
            </section>

            <div className="duas-colunas">
              <section className="secao">
                <h2>Vendas por semana</h2>
                <Barras
                  itens={dados.porSemana.map((s) => ({ chave: s.inicio, titulo: `Semana de ${diaMesBR(s.inicio)}`, rotulo: diaMesBR(s.inicio), valor: s.valor }))}
                />
                <p className="campo-dica">Últimas 8 semanas, a partir de segunda-feira.</p>
              </section>
              <section className="secao">
                <h2>Vendas por mês</h2>
                <Barras
                  itens={dados.porMes.map((m) => ({ chave: m.mes, titulo: nomeDoMes(m.mes), rotulo: `${m.mes.slice(5)}/${m.mes.slice(2, 4)}`, valor: m.valor }))}
                />
                <p className="campo-dica">Últimos 12 meses.</p>
              </section>
            </div>

            <div className="duas-colunas">
              <section className="secao">
                <h2>Formas de pagamento</h2>
                {dados.formas.length === 0
                  ? <p className="aviso-estado">Nenhum pagamento recebido neste mês.</p>
                  : <BarrasHorizontais itens={dados.formas.map((f) => ({ chave: f.forma, nome: rotuloForma[f.forma], valor: f.valor }))} />}
              </section>
              <section className="secao">
                <h2>Produtos vendidos</h2>
                {dados.produtos.length === 0
                  ? <p className="aviso-estado">Nenhum produto vendido neste mês.</p>
                  : <BarrasHorizontais itens={dados.produtos.map((p) => ({ chave: p.nome, nome: p.nome, valor: p.quantidade, extra: brl(p.valor) }))} formato={(n) => `${n}×`} />}
              </section>
            </div>
          </>
        )}
      </Estado>
    </>
  );
}
