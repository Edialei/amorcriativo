import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useDados } from '../hooks.js';
import { dataBR, diaDaSemana, hoje, somarDias } from '../fmt.js';
import { LISTA_STATUS, STATUS_INFO } from '../menu.js';
import { AcoesStatus, EntregueEm, Estado, StatusBadge, TituloPagina, resumoItens } from '../ui.jsx';
import Icone from '../icones.jsx';

function linkMapa(p) {
  const rua = [p.endereco, p.endereco_numero].filter(Boolean).join(' ');
  const busca = [rua, p.bairro, p.cidade].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(busca)}`;
}

export default function Entregas() {
  const { usuario } = useAuth();
  const [atalho, setAtalho] = useState('hoje'); // hoje | amanha | data
  const [dataEscolhida, setDataEscolhida] = useState(hoje());
  const [bairro, setBairro] = useState('');
  const [status, setStatus] = useState('');

  const data = atalho === 'hoje' ? hoje() : atalho === 'amanha' ? somarDias(hoje(), 1) : dataEscolhida;
  const { dados, erro, carregando, recarregar } = useDados(
    () => api.get('/entregas', { data, bairro, status }),
    [data, bairro, status],
  );
  const bairros = useDados(() => api.get('/entregas/bairros'));
  const verCliente = usuario.perfil !== 'entregador';

  return (
    <>
      <TituloPagina titulo="Entregas" />
      <div className="filtros">
        <div className="abas" role="group" aria-label="Dia das entregas">
          <button type="button" className={atalho === 'hoje' ? 'ativa' : ''} onClick={() => setAtalho('hoje')}>Hoje</button>
          <button type="button" className={atalho === 'amanha' ? 'ativa' : ''} onClick={() => setAtalho('amanha')}>Amanhã</button>
          <button type="button" className={atalho === 'data' ? 'ativa' : ''} onClick={() => setAtalho('data')}>Outra data</button>
        </div>
        {atalho === 'data' && (
          <input type="date" value={dataEscolhida} onChange={(e) => e.target.value && setDataEscolhida(e.target.value)} aria-label="Data da entrega" />
        )}
        <select value={bairro} onChange={(e) => setBairro(e.target.value)} aria-label="Filtrar por bairro">
          <option value="">Todos os bairros</option>
          {bairros.dados?.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por status">
          <option value="">Todos os status</option>
          {LISTA_STATUS.map((s) => <option key={s} value={s}>{STATUS_INFO[s].rotulo}</option>)}
        </select>
      </div>

      <h2 className="titulo-dia"><Icone nome="entregas" /> Entregas — {dataBR(data)} <small>({diaDaSemana(data)})</small></h2>

      <Estado dados={dados} erro={erro} carregando={carregando} aoTentar={recarregar} vazio={dados?.length === 0 && 'Nenhuma entrega encontrada para este dia.'}>
        <ol className="lista-entregas">
          {dados?.map((p) => (
            <li key={p.id} className={`entrega entrega-${STATUS_INFO[p.status]?.cor}`}>
              <div className="entrega-hora">
                <span className="entrega-hora-pilula">{p.hora_entrega ?? 'Sem hora'}</span>
                <span className="entrega-fio" aria-hidden="true" />
              </div>
              <div className="entrega-corpo">
                <div className="cartao-linha">
                  <span className="entrega-nome"><Icone nome="usuario" tamanho={18} /> {p.cliente_nome}</span>
                  <StatusBadge status={p.status} />
                </div>
                {p.destinatario && <div className="entrega-linha">Quem recebe: <b>{p.destinatario}</b></div>}
                <div className="entrega-linha"><Icone nome="produtos" tamanho={18} /> {resumoItens(p.itens)}</div>
                <div className="entrega-linha"><Icone nome="local" tamanho={18} /> <b>{p.bairro || 'Bairro não informado'}</b></div>
                <div className="entrega-endereco">
                  {[p.endereco, p.endereco_numero].filter(Boolean).join(', ')}
                  {p.complemento ? ` · ${p.complemento}` : ''}
                  {p.referencia ? ` · Ref.: ${p.referencia}` : ''}
                </div>
                {p.observacoes && <div className="entrega-endereco">Obs.: {p.observacoes}</div>}
                <EntregueEm pedido={p} />
                <div className="entrega-acoes">
                  <AcoesStatus pedido={p} aoMudar={recarregar} grande />
                  {p.endereco && (
                    <a className="botao botao-turquesa" href={linkMapa(p)} target="_blank" rel="noopener noreferrer">Abrir no mapa</a>
                  )}
                  {verCliente && <Link className="botao botao-claro" to={`/vendas/${p.id}`}>Ver pedido #{p.numero_fmt}</Link>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Estado>
    </>
  );
}
