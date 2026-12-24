import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados } from '../hooks.js';
import { brl, diaMesBR, dataBR, diaDaSemana, primeiroNome } from '../fmt.js';
import { Avatar, Estado, PedidoCartao, StatusBadge, resumoItens } from '../ui.jsx';
import Icone from '../icones.jsx';

const LETRAS_DIA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

// "2026-12-24" -> "Quinta-feira, 24 de dezembro" (sem passar por fuso)
function dataPorExtenso(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const texto = new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function Cartao({ rotulo, icone, tom = 'rosa', className = '', children }) {
  return (
    <div className={`pn-card pn-tom-${tom} ${className}`}>
      <div className="pn-card-topo">
        <span className="pn-icone"><Icone nome={icone} tamanho={20} /></span>
        {rotulo}
      </div>
      {children}
    </div>
  );
}

// Barras dos últimos 7 dias; o último é hoje.
function Semana({ dias }) {
  const maior = Math.max(...dias.map((d) => d.valor), 1);
  const largura = 40;
  const resumo = dias.map((d) => `${diaMesBR(d.data)}: ${brl(d.valor)}`).join('; ');
  return (
    <svg className="pn-grafico" viewBox={`0 0 ${dias.length * largura} 84`} role="img" aria-label={`Vendas dos últimos 7 dias. ${resumo}`}>
      {dias.map((d, i) => {
        const alt = Math.max(4, (d.valor / maior) * 56);
        const [a, m, dia] = d.data.split('-').map(Number);
        const hoje = i === dias.length - 1;
        return (
          <g key={d.data}>
            <rect x={i * largura + 8} y={62 - alt} width={largura - 16} height={alt} rx="6" className={hoje ? 'pn-barra pn-barra-hoje' : 'pn-barra'}>
              <title>{`${diaMesBR(d.data)}: ${brl(d.valor)}`}</title>
            </rect>
            <text x={i * largura + largura / 2} y="78" textAnchor="middle" className="pn-barra-letra">{LETRAS_DIA[new Date(a, m - 1, dia).getDay()]}</text>
          </g>
        );
      })}
    </svg>
  );
}

function fraseAviso(a) {
  if (a.origem === 'cliente') {
    const eAniversario = a.titulo.toLowerCase().startsWith('anivers');
    return eAniversario ? `${a.cliente_nome} faz aniversário` : `${a.cliente_nome}: ${a.titulo}`;
  }
  return a.titulo;
}

const quandoAviso = (dias) => (dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`);

export default function Painel() {
  const { usuario } = useAuth();
  const { dados, erro, carregando, recarregar } = useDados(() => api.get('/painel'));

  const entregas = dados?.resumo.entregas_hoje ?? 0;
  const entregues = dados?.resumo.entregues_hoje ?? 0;
  const pct = entregas > 0 ? Math.round((entregues / entregas) * 100) : 0;

  return (
    <>
      <header className="pn-topo">
        <Icone nome="coracao" tamanho={64} className="pn-coracao pn-c1" />
        <Icone nome="coracao" tamanho={36} className="pn-coracao pn-c2" />
        <Icone nome="coracao" tamanho={24} className="pn-coracao pn-c3" />
        <div className="pn-topo-texto">
          <h1>{saudacao()}, {primeiroNome(usuario.nome)}!</h1>
          <p className="pn-data">{dados ? dataPorExtenso(dados.resumo.hoje) : 'Painel'}</p>
        </div>
        <Link to="/vendas/nova" className="botao botao-principal botao-grande pn-topo-botao">
          <Icone nome="mais" tamanho={20} /> Nova venda
        </Link>
      </header>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar}>
        {dados && (
          <>
            <section aria-label="Resumo do dia" className="pn-resumo">
              <Cartao rotulo="Vendas de hoje" icone="financeiro" className="pn-hero">
                <strong className="pn-valor">{brl(dados.resumo.vendas_hoje)}</strong>
                <span className="pn-dica">{brl(dados.resumo.vendas_mes)} no mês · {dados.resumo.pedidos_hoje} pedido(s) hoje</span>
                <Semana dias={dados.ultimos7dias} />
              </Cartao>

              <Cartao rotulo="Pedidos de hoje" icone="vendas" tom="turquesa">
                <strong className="pn-valor">{dados.resumo.pedidos_hoje}</strong>
                <span className="pn-dica">registrados hoje</span>
              </Cartao>

              <Cartao rotulo="A receber" icone="sino" tom="ambar">
                <strong className="pn-valor">{brl(dados.resumo.a_receber)}</strong>
                <span className="pn-dica">de todos os pedidos</span>
              </Cartao>

              <Cartao rotulo="Entregas de hoje" icone="entregas" tom="lilas" className="pn-entregas">
                <div className="pn-entregas-linha">
                  <strong className="pn-valor">{entregues} <small>de {entregas}</small></strong>
                  <span className="pn-dica">
                    {entregas === 0 ? 'nenhuma entrega hoje' : pct === 100 ? 'todas entregues!' : 'entregues'}
                  </span>
                </div>
                <div className="pn-progresso" role="progressbar" aria-label="Entregas feitas hoje" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <span style={{ width: `${pct}%` }} />
                </div>
              </Cartao>
            </section>

            {dados.avisos.length > 0 && (
              <section className="secao">
                <h2>Datas chegando</h2>
                <ul className="lista-simples">
                  {dados.avisos.map((a) => (
                    <li key={`${a.origem}-${a.titulo}-${a.cliente_id ?? ''}-${a.data}`} className="aviso-data">
                      <span className="aviso-icone"><Icone nome={a.origem === 'cliente' ? 'bolo' : 'estrela'} tamanho={18} /></span>
                      <span className="aviso-texto">{fraseAviso(a)}<small>{diaMesBR(a.data)}</small></span>
                      <span className={`chip-quando ${a.dias <= 1 ? 'chip-quando-perto' : ''}`}>{quandoAviso(a.dias)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="duas-colunas">
              <section className="secao">
                <h2>Pedidos de hoje</h2>
                {dados.pedidosHoje.length === 0
                  ? <p className="aviso-estado">Nenhum pedido hoje ainda. Que tal a primeira venda do dia?</p>
                  : dados.pedidosHoje.map((p) => <PedidoCartao key={p.id} pedido={p} />)}
              </section>

              <section className="secao">
                <h2>Entregas de hoje</h2>
                {dados.entregasHoje.length === 0
                  ? <p className="aviso-estado">Nenhuma entrega marcada para hoje.</p>
                  : (
                    <ul className="lista-entregas-resumo">
                      {dados.entregasHoje.map((p) => (
                        <li key={p.id}>
                          <span className="hora">{p.hora_entrega ?? 'Sem hora'}</span>
                          <Link to={`/vendas/${p.id}`}>
                            <b>{p.cliente_nome}</b> · {p.bairro || 'sem bairro'}
                            <small>{resumoItens(p.itens)}</small>
                          </Link>
                          <StatusBadge status={p.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                <Link to="/entregas" className="link-ver-mais">Ver todas as entregas</Link>
              </section>
            </div>

            <section className="secao">
              <h2>Quem ainda não pagou</h2>
              {dados.pendentes.length === 0
                ? <p className="aviso-estado">Tudo pago. Nenhum pedido pendente.</p>
                : (
                  <ul className="lista-simples">
                    {dados.pendentes.map((p) => (
                      <li key={p.id} className="linha-pendente">
                        <Avatar nome={p.cliente_nome} />
                        <Link to={`/vendas/${p.id}`}>
                          <b>#{p.numero_fmt} · {p.cliente_nome}</b>
                          <small>
                            Entrega {dataBR(p.data_entrega)} ({diaDaSemana(p.data_entrega)})
                          </small>
                        </Link>
                        <strong className="valor-falta">{brl(p.falta)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              <Link to="/vendas?pendente=1" className="link-ver-mais">Ver todos os pendentes</Link>
            </section>
          </>
        )}
      </Estado>
    </>
  );
}
