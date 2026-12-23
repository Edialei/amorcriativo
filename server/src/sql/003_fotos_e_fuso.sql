-- Fotos dos produtos ficam no próprio banco: em hospedagens como o Render o disco é apagado a cada deploy.
create table fotos (
  nome text primary key,
  tipo text not null,
  dados bytea not null,
  criado_em timestamptz not null default now()
);

-- Fuso padrão do banco, sem depender de parâmetro de conexão (o pooler do Neon não aceita).
-- Se o usuário não puder alterar o banco, segue sem erro (a conexão direta já envia o fuso).
do $$
begin
  execute format('alter database %I set timezone to %L', current_database(), 'America/Recife');
exception when others then
  raise notice 'Não foi possível definir o fuso do banco: %', sqlerrm;
end
$$;
