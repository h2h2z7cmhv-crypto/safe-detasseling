-- Safe Detasseling · esquema do Supabase (rodar uma vez no SQL Editor do painel)
-- Uma linha por "caminho" da sessão: config, crew, crewAck, machine, presence/<perfil>.
create table if not exists public.safezone_state (
  session    text        not null,
  path       text        not null,
  value      jsonb,
  updated_at timestamptz not null default now(),
  primary key (session, path)
);

-- Acesso pela API só para usuários logados (o projeto não libera tabelas novas automaticamente).
revoke all on public.safezone_state from anon;
grant select, insert, update on public.safezone_state to authenticated;

-- Segurança: só usuários logados leem e escrevem (MVP; perfis por usuário ficam para depois).
alter table public.safezone_state enable row level security;
drop policy if exists "logados leem"     on public.safezone_state;
drop policy if exists "logados inserem"  on public.safezone_state;
drop policy if exists "logados alteram"  on public.safezone_state;
create policy "logados leem"    on public.safezone_state for select to authenticated using (true);
create policy "logados inserem" on public.safezone_state for insert to authenticated with check (true);
create policy "logados alteram" on public.safezone_state for update to authenticated using (true) with check (true);

-- Tempo real: avisa os aparelhos quando uma linha muda.
alter publication supabase_realtime add table public.safezone_state;
