-- =====================================================================
-- IBPR — Cada editor troca a própria foto de perfil (01/12/2026)
-- =====================================================================
-- Rode UMA vez no SQL Editor do Supabase (projeto ibpr-site). Idempotente.
--
-- Desde a revisão de 19/10 (arquivo 20) a conta logada NÃO escreve em
-- `editores`, e continua assim. A troca passa por esta função, que só
-- mexe na linha de quem está logado e só aceita uma foto que essa pessoa
-- mesma enviou pro bucket `pessoas`, na pasta `avatares/`, com o próprio
-- id no começo do nome. Mandar `null` volta pras iniciais.
-- O painel envia o arquivo (a regra "editor envia foto de pessoa" do
-- arquivo 04 já deixa) e depois chama esta função.
-- =====================================================================

create or replace function public.trocar_minha_foto(p_url text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  prefixo text;
begin
  if auth.uid() is null or not public.e_editor() then
    raise exception 'NAO_AUTORIZADO';
  end if;

  prefixo := 'https://dlqisnyhuexcjjbglzxp.supabase.co/storage/v1/object/public/pessoas/avatares/'
             || auth.uid()::text || '-';

  if p_url is not null and (
       left(p_url, length(prefixo)) <> prefixo
       or p_url !~ '^[A-Za-z0-9:/._-]+$'
       or length(p_url) > 300
     ) then
    raise exception 'FOTO_INVALIDA';
  end if;

  update public.editores set foto_url = p_url where user_id = auth.uid();
  if not found then raise exception 'NAO_AUTORIZADO'; end if;
  return p_url;
end;
$$;

comment on function public.trocar_minha_foto(text) is
  'Troca a foto de perfil de quem está logado no painel. Só aceita arquivo em pessoas/avatares/<id da pessoa>-*. null = iniciais.';

revoke execute on function public.trocar_minha_foto(text) from public, anon;
grant execute on function public.trocar_minha_foto(text) to authenticated;

-- Conferência: tem que sair tudo "ok"
select
  case when has_function_privilege('authenticated', 'public.trocar_minha_foto(text)', 'execute') then 'ok' else 'ERRO' end as logado_pode_trocar,
  case when has_function_privilege('anon', 'public.trocar_minha_foto(text)', 'execute') then 'ERRO' else 'ok' end as visitante_nao_pode,
  case when has_table_privilege('authenticated', 'public.editores', 'UPDATE') then 'ERRO' else 'ok' end as editores_continua_travada;
