import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useDados } from '../hooks.js';
import { dataBR, diaDaSemana, diaMesBR, hoje, mesAtual, nomeDoMes, somarMeses } from '../fmt.js';
import { Estado, TituloPagina } from '../ui.jsx';
import Icone from '../icones.jsx';

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function textoProxima(a) {
  const quando = a.dias === 0 ? 'hoje' : a.dias === 1 ? 'amanhã' : `em ${a.dias} dias`;
  if (a.origem === 'cliente') {
    return a.titulo.toLowerCase().startsWith('anivers')
      ? `${a.cliente_nome} faz aniversário ${quando}.`
      : `${a.cliente_nome}: ${a.titulo} ${quando}.`;
  }
  return `${a.titulo} ${quando}.`;
}

export default function Calendario() {
  const [mes, setMes] = useState(mesAtual());
  const [escolhido, setEscolhido] = useState(hoje());
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/calendario', { mes }), [mes]);
  const proximas = useDados(() => api.get('/calendario/proximas', { dias: 30 }));

  const [ano, numeroMes] = mes.split('-').map(Number);
  const primeiroDia = new Date(ano, numeroMes - 1, 1).getDay();
  const totalDias = new Date(ano, numeroMes, 0).getDate();
  const celulas = [...Array(primeiroDia).fill(null), ...Array.from({ length: totalDias }, (_, i) => i + 1)];
  const chave = (d) => `${mes}-${String(d).padStart(2, '0')}`;
  const doDia = dados?.dias[escolhido];

  return (
    <>
      <TituloPagina titulo="Calendário" />

      {proximas.dados?.length > 0 && (
        <section className="secao">
          <h2>Próximas datas</h2>
          <ul className="lista-simples">
            {proximas.dados.slice(0, 8).map((a) => (
              <li key={`${a.origem}-${a.titulo}-${a.cliente_id ?? ''}-${a.data}`} className="aviso-data">
                <Icone nome={a.origem === 'cliente' ? 'sino' : 'estrela'} tamanho={18} />
                <span>{textoProxima(a)}</span>
                <small>{diaMesBR(a.data)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="seletor-dia">
        <button type="button" className="botao botao-claro" onClick={() => setMes(somarMeses(mes, -1))} aria-label="Mês anterior">←</button>
        <div className="seletor-dia-centro"><strong className="mes-nome">{nomeDoMes(mes)}</strong></div>
        <button type="button" className="botao botao-claro" onClick={() => setMes(somarMeses(mes, 1))} aria-label="Próximo mês">→</button>
        <button type="button" className="botao botao-turquesa" onClick={() => { setMes(mesAtual()); setEscolhido(hoje()); }}>Hoje</button>
      </div>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        <div className="calendario" role="grid" aria-label={`Calendário de ${nomeDoMes(mes)}`}>
          {SEMANA.map((d) => <div key={d} className="cal-cabecalho" role="columnheader">{d}</div>)}
          {celulas.map((d, i) => {
            if (d === null) return <div key={`v${i}`} className="cal-vazio" />;
            const iso = chave(d);
            const info = dados?.dias[iso];
            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                className={`cal-dia ${iso === hoje() ? 'cal-hoje' : ''} ${iso === escolhido ? 'cal-escolhido' : ''}`}
                onClick={() => setEscolhido(iso)}
                aria-label={`${d} de ${nomeDoMes(mes)}`}
                aria-pressed={iso === escolhido}
              >
                <span className="cal-numero">{d}</span>
                <span className="cal-marcas">
                  {info?.entregas.length > 0 && <span className="marca marca-entrega" title="Entregas"><Icone nome="entregas" tamanho={14} />{info.entregas.length}</span>}
                  {info?.datas.length > 0 && <span className="marca marca-data" title="Aniversários e datas"><Icone nome="bolo" tamanho={14} />{info.datas.length}</span>}
                  {info?.eventos.length > 0 && <span className="marca marca-evento" title={info.eventos.map((e) => e.titulo).join(', ')}><Icone nome="estrela" tamanho={14} /></span>}
                </span>
              </button>
            );
          })}
        </div>

        <section className="secao">
          <h2>{dataBR(escolhido)} <small>({diaDaSemana(escolhido)})</small></h2>
          {!doDia || (doDia.entregas.length + doDia.datas.length + doDia.eventos.length === 0 && !doDia.vendas)
            ? <p className="aviso-estado">Nada marcado para este dia.</p>
            : (
              <>
                {doDia.eventos.map((e) => (
                  <p key={e.id} className="aviso-data"><Icone nome="estrela" tamanho={18} /> <b>{e.titulo}</b> <small>{e.tipo === 'campanha' ? 'campanha' : 'data comemorativa'}</small></p>
                ))}
                {doDia.datas.map((d) => (
                  <p key={d.id} className="aviso-data"><Icone nome="bolo" tamanho={18} /> <Link to={`/clientes/${d.cliente_id}`}>{d.cliente}</Link> — {d.descricao}</p>
                ))}
                {doDia.vendas > 0 && <p className="aviso-data"><Icone nome="vendas" tamanho={18} /> {doDia.vendas} pedido(s) registrado(s) neste dia</p>}
                {doDia.entregas.length > 0 && (
                  <ul className="lista-entregas-resumo">
                    {doDia.entregas.map((e) => (
                      <li key={e.id}>
                        <span className="hora">{e.hora ?? 'Sem hora'}</span>
                        <Link to={`/vendas/${e.id}`}><b>{e.cliente}</b> · {e.bairro || 'sem bairro'}<small>{e.produtos}</small></Link>
                        <span className={`ponto-status ponto-${e.status}`} title={e.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
        </section>
      </Estado>
    </>
  );
}
