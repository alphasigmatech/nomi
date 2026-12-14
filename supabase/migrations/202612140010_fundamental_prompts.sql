alter table public.vault_saves
 drop constraint vault_saves_prompt_id_check,
 add constraint vault_saves_prompt_id_check check (prompt_id in (
 'session','macro','scenario','bias','risk','review',
 'morning','decoder','divergence','release','gold','narrative','counter','weekly'
 ));
