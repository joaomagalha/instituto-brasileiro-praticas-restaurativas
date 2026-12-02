-- =====================================================================
-- IBPR — Fotos de rosto no avatar do painel (01/12/2026)
-- =====================================================================
-- Rode UMA vez no SQL Editor do Supabase (projeto ibpr-site), DEPOIS de o
-- site novo estar no ar (as fotos moram em painel/assets/avatares/).
-- Troca a foto de corpo inteiro (que no círculo mostrava o peito) por um
-- recorte quadrado do rosto. Acha cada pessoa pelo nome, sem e-mail aqui.
-- Idempotente: pode rodar de novo.
-- =====================================================================

update public.editores set foto_url = 'https://www.ibpr.com.br/painel/assets/avatares/fernanda-mariela-lopes.jpg'
where nome ilike 'Fernanda%';

update public.editores set foto_url = 'https://www.ibpr.com.br/painel/assets/avatares/decildo-lopes.jpg'
where nome ilike 'Decildo%';

update public.editores set foto_url = 'https://www.ibpr.com.br/painel/assets/avatares/rauny-viana.jpg'
where nome ilike 'Rauny%';

-- João: a foto dele já era do painel; só garante o nome "João Victor" se a linha estiver sem nome
update public.editores set nome = 'João Victor'
where foto_url like '%avatares/joao-victor.jpg' and (nome is null or btrim(nome) = '');

-- Conferir (o painel mostra só o primeiro nome):
select e.nome, e.foto_url, u.email
from public.editores e join auth.users u on u.id = e.user_id
order by e.nome;
