-- Six random UUID bytes encode to eight URL-safe characters without padding.
-- Reserve codes across all revisions, including archived posts.
create function public.research_link_code(p_id uuid)
returns text language sql immutable strict parallel safe set search_path='' as $$
 select translate(encode(substring(uuid_send(p_id) from 1 for 6),'base64'),'+/','-_')
$$;
create unique index research_link_codes on public.research_posts(public.research_link_code(id));

create function public.resolve_research_link(p_code text)
returns uuid language sql stable security definer set search_path='' as $$
 select p.id from public.research_posts p
 where public.research_link_code(p.id)=p_code and p.status='published'
 and (exists(select 1 from public.research_cards c where c.post_id=p.id and c.revision=p.version and c.approved)
 or (auth.uid() is not null and auth.jwt()->>'client_id' is null and public.has_premium_access()))
$$;
revoke all on function public.resolve_research_link(text) from public;
grant execute on function public.resolve_research_link(text) to anon,authenticated;
