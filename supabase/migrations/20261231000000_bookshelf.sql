-- CMDS Bookshelf: shelves published from Obsidian, and what readers say about the books.
--
-- Made to share a database with other CMDSPACE services without touching them:
--   * every table is in the schema "bookshelf", which the API does not expose
--   * every function the API can call is public.bookshelf_*, and each one checks who is asking
--   * nothing is attached to auth.users, and no grant outside these names is changed
--   * a size limit stops the shelves from crowding out the neighbours
-- To remove it all: drop schema bookshelf cascade; then drop the public.bookshelf_* functions.

create schema bookshelf;
revoke all on schema bookshelf from public;

create table bookshelf.profiles (
	id uuid primary key references auth.users (id) on delete cascade,
	handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9-]{2,23}$'),
	name text not null default '' check (char_length(name) <= 40),
	bio text not null default '' check (char_length(bio) <= 200),
	is_admin boolean not null default false,
	blocked boolean not null default false,
	created_at timestamptz not null default now(),
	shelf_updated_at timestamptz
);

create table bookshelf.shelf_books (
	owner uuid not null references bookshelf.profiles (id) on delete cascade,
	book_key text not null check (book_key ~ '^(97[89][0-9]{10}|x-[a-z0-9]{4,20})$'),
	data jsonb not null check (octet_length(data::text) <= 8000),
	added_at timestamptz not null default now(),
	primary key (owner, book_key)
);
create index on bookshelf.shelf_books (book_key);

create table bookshelf.comments (
	id bigint generated always as identity primary key,
	book_key text not null,
	author uuid not null references bookshelf.profiles (id) on delete cascade,
	parent bigint references bookshelf.comments (id) on delete cascade,
	body text not null check (char_length(body) between 1 and 1000),
	stars smallint check (stars between 1 and 5),
	hidden boolean not null default false,
	created_at timestamptz not null default now()
);
create index on bookshelf.comments (book_key, created_at);
create index on bookshelf.comments (author, created_at);
create index on bookshelf.comments (parent);

create table bookshelf.reports (
	comment_id bigint not null references bookshelf.comments (id) on delete cascade,
	reporter uuid not null references bookshelf.profiles (id) on delete cascade,
	reason text not null default '' check (char_length(reason) <= 300),
	created_at timestamptz not null default now(),
	primary key (comment_id, reporter)
);
create index on bookshelf.reports (reporter);

create table bookshelf.publish_keys (
	id bigint generated always as identity primary key,
	owner uuid not null references bookshelf.profiles (id) on delete cascade,
	name text not null check (char_length(name) between 1 and 40),
	key_hash bytea not null unique,
	created_at timestamptz not null default now(),
	last_used_at timestamptz
);
create index on bookshelf.publish_keys (owner);

alter table bookshelf.profiles enable row level security;
alter table bookshelf.shelf_books enable row level security;
alter table bookshelf.comments enable row level security;
alter table bookshelf.reports enable row level security;
alter table bookshelf.publish_keys enable row level security;

create function bookshelf.fail(code text) returns void language plpgsql set search_path = '' as $$
begin
	raise exception '%', code using errcode = 'P0001';
end $$;

-- The signed-in person, or an error. Blocked people can read but not write.
create function bookshelf.me(writing boolean default false) returns bookshelf.profiles language plpgsql stable security definer set search_path = '' as $$
declare p bookshelf.profiles;
begin
	select * into p from bookshelf.profiles where id = auth.uid();
	if p.id is null then perform bookshelf.fail('login_required'); end if;
	if writing and p.blocked then perform bookshelf.fail('blocked'); end if;
	return p;
end $$;

-- 150 MB for everything here. Real shelves are far smaller: 277 books take about half a megabyte.
create function bookshelf.check_room() returns void language plpgsql stable security definer set search_path = '' as $$
begin
	if pg_total_relation_size('bookshelf.shelf_books') + pg_total_relation_size('bookshelf.comments') > 150 * 1024 * 1024 then perform bookshelf.fail('no_room'); end if;
end $$;

create function bookshelf.txt(v jsonb, max_length int) returns text language sql immutable set search_path = '' as $$
	select nullif(btrim(left(regexp_replace(v #>> '{}', '[[:cntrl:]]+', ' ', 'g'), max_length)), '') where jsonb_typeof(v) = 'string'
$$;

create function bookshelf.num(v jsonb, lo numeric, hi numeric) returns numeric language sql immutable set search_path = '' as $$
	select n from (select (v #>> '{}')::numeric as n where jsonb_typeof(v) = 'number') s where n between lo and hi
$$;

create function bookshelf.words(v jsonb, max_items int) returns jsonb language sql immutable set search_path = '' as $$
	select coalesce(jsonb_agg(w order by at), '[]'::jsonb) from (
		select bookshelf.txt(e, 80) as w, at from jsonb_array_elements(case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end) with ordinality as x (e, at)
		where at <= max_items
	) s where w is not null
$$;

-- Pictures may only come from bookstores and book databases, so a shelf cannot be used to show or track anything else.
create function bookshelf.picture(v jsonb) returns text language sql immutable set search_path = '' as $$
	select u from (select bookshelf.txt(v, 400) as u) s
	where u ~ '^https://(image\.yes24\.com|contents\.kyobobook\.co\.kr|image\.aladin\.co\.kr|shopping-phinf\.pstatic\.net|bookthumb-phinf\.pstatic\.net|covers\.openlibrary\.org|books\.google\.com)/[^\s"''<>\\]*$'
$$;

create function bookshelf.link(v jsonb) returns text language sql immutable set search_path = '' as $$
	select u from (select bookshelf.txt(v, 400) as u) s where u ~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/[^\s"''<>\\]*)?$'
$$;

-- Only the fields a shelf knows, each within its limits. Whatever else was sent is dropped.
create function bookshelf.clean_book(b jsonb) returns jsonb language sql immutable set search_path = '' as $$
	select jsonb_strip_nulls(jsonb_build_object(
		'key', b ->> 'key',
		'isbn', case when b ->> 'isbn' ~ '^97[89][0-9]{10}$' then b ->> 'isbn' end,
		'title', bookshelf.txt(b -> 'title', 200),
		'subtitle', bookshelf.txt(b -> 'subtitle', 300),
		'authors', bookshelf.words(b -> 'authors', 12),
		'publisher', bookshelf.txt(b -> 'publisher', 80),
		'published', case when b ->> 'published' ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$' then b ->> 'published' end,
		'cover', bookshelf.picture(b -> 'cover'),
		'spine', bookshelf.picture(b -> 'spine'),
		'spineBox', case when jsonb_typeof(b -> 'spineBox') = 'array' and jsonb_array_length(b -> 'spineBox') = 4
			and not exists (select 1 from jsonb_array_elements(b -> 'spineBox') e where bookshelf.num(e, 0, 1) is null) then b -> 'spineBox' end,
		'source', bookshelf.link(b -> 'source'),
		'width', bookshelf.num(b -> 'width', 20, 600),
		'height', bookshelf.num(b -> 'height', 20, 800),
		'thickness', bookshelf.num(b -> 'thickness', 1, 300),
		'weight', bookshelf.num(b -> 'weight', 1, 20000),
		'pages', bookshelf.num(b -> 'pages', 1, 20000),
		'binding', bookshelf.txt(b -> 'binding', 20),
		'topics', bookshelf.words(b -> 'topics', 8),
		'keywords', bookshelf.words(b -> 'keywords', 20),
		'tags', bookshelf.words(b -> 'tags', 20),
		'recommendedBy', bookshelf.words(b -> 'recommendedBy', 10),
		'status', case when b ->> 'status' in ('unread', 'reading', 'completed') then b ->> 'status' end,
		'rating', bookshelf.num(b -> 'rating', 0.5, 5),
		'note', bookshelf.txt(b -> 'note', 500),
		'summary', case when jsonb_typeof(b -> 'summary') = 'array' then (
			select jsonb_agg(bookshelf.txt(e, 400)) from jsonb_array_elements(b -> 'summary') with ordinality x (e, at) where at <= 5 and bookshelf.txt(e, 400) is not null) end,
		'color', case when b ->> 'color' ~* '^#[0-9a-f]{6}$' then b ->> 'color' end,
		'added', case when b ->> 'added' ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$' then b ->> 'added' end,
		'completed', case when b ->> 'completed' ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$' then b ->> 'completed' end
	))
$$;

-- ── What anyone may read ────────────────────────────────────────────────────────────────────────

create function public.bookshelf_get_shelf(p_handle text) returns jsonb language sql stable security definer set search_path = '' as $$
	select jsonb_build_object(
		'owner', jsonb_build_object('handle', p.handle, 'name', p.name, 'bio', p.bio, 'updatedAt', p.shelf_updated_at),
		'books', coalesce((select jsonb_agg(b.data - 'summary' order by b.added_at, b.book_key) from bookshelf.shelf_books b where b.owner = p.id), '[]'::jsonb)
	) from bookshelf.profiles p where p.handle = lower(p_handle) and not p.blocked
$$;

create function public.bookshelf_list_shelves() returns jsonb language sql stable security definer set search_path = '' as $$
	select coalesce(jsonb_agg(s.shelf order by s.updated desc), '[]'::jsonb) from (
		select p.shelf_updated_at as updated, jsonb_build_object('handle', p.handle, 'name', p.name, 'bio', p.bio, 'updatedAt', p.shelf_updated_at,
			'count', (select count(*) from bookshelf.shelf_books b where b.owner = p.id),
			'sample', (select coalesce(jsonb_agg(x.data), '[]'::jsonb) from (
				select jsonb_build_object('key', b.data -> 'key', 'title', b.data -> 'title', 'authors', b.data -> 'authors', 'spine', b.data -> 'spine', 'spineBox', b.data -> 'spineBox',
					'cover', b.data -> 'cover', 'color', b.data -> 'color', 'width', b.data -> 'width', 'height', b.data -> 'height', 'thickness', b.data -> 'thickness', 'pages', b.data -> 'pages') as data
				from bookshelf.shelf_books b where b.owner = p.id order by (b.data ? 'spine') desc, b.data ->> 'added' desc nulls last limit 14) x)
		) as shelf
		from bookshelf.profiles p where not p.blocked and p.shelf_updated_at is not null and exists (select 1 from bookshelf.shelf_books b where b.owner = p.id)
		limit 200
	) s
$$;

-- One book: details from the site owner's shelf if it is there, otherwise from whoever shelved it first.
create function public.bookshelf_get_book(p_key text) returns jsonb language sql stable security definer set search_path = '' as $$
	with copies as (
		select b.data, b.added_at, p.handle, p.name, p.is_admin from bookshelf.shelf_books b join bookshelf.profiles p on p.id = b.owner
		where b.book_key = p_key and not p.blocked
	), said as (
		select c.stars from bookshelf.comments c where c.book_key = p_key and not c.hidden and c.stars is not null
	)
	select jsonb_build_object(
		'book', (select data - 'note' - 'rating' - 'status' - 'recommendedBy' - 'added' - 'completed' from copies order by is_admin desc, added_at limit 1),
		'shelves', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('handle', handle, 'name', name, 'rating', data -> 'rating', 'status', data -> 'status',
			'note', data -> 'note', 'recommendedBy', data -> 'recommendedBy')) order by is_admin desc, added_at) from copies),
		'stars', (select jsonb_build_object('average', round(avg(stars), 1), 'count', count(*)) from said)
	) where exists (select 1 from copies)
$$;

create function public.bookshelf_list_book_keys() returns jsonb language sql stable security definer set search_path = '' as $$
	select coalesce(jsonb_agg(distinct b.book_key), '[]'::jsonb) from bookshelf.shelf_books b join bookshelf.profiles p on p.id = b.owner where not p.blocked
$$;

create function public.bookshelf_get_comments(p_key text) returns jsonb language sql stable security definer set search_path = '' as $$
	select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'parent', c.parent, 'body', c.body, 'stars', c.stars, 'at', c.created_at, 'hidden', c.hidden,
		'handle', p.handle, 'name', p.name, 'mine', c.author = auth.uid()) order by c.created_at), '[]'::jsonb)
	from bookshelf.comments c join bookshelf.profiles p on p.id = c.author
	where c.book_key = p_key and not p.blocked
		and (not c.hidden or c.author = auth.uid() or exists (select 1 from bookshelf.profiles a where a.id = auth.uid() and a.is_admin))
$$;

-- ── What a signed-in person may do ──────────────────────────────────────────────────────────────

-- Also makes the profile on the first call after signing in: a neutral handle and no name, so nothing
-- from Google or the e-mail address is ever shown.
create function public.bookshelf_my_profile() returns jsonb language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles;
begin
	if auth.uid() is null then perform bookshelf.fail('login_required'); end if;
	insert into bookshelf.profiles (id, handle) values (auth.uid(), 'reader-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) on conflict (id) do nothing;
	select * into p from bookshelf.profiles where id = auth.uid();
	return jsonb_build_object('handle', p.handle, 'name', p.name, 'bio', p.bio, 'isAdmin', p.is_admin, 'blocked', p.blocked, 'updatedAt', p.shelf_updated_at,
		'count', (select count(*) from bookshelf.shelf_books where owner = p.id),
		'keys', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'createdAt', created_at, 'lastUsedAt', last_used_at) order by created_at), '[]'::jsonb) from bookshelf.publish_keys where owner = p.id));
end $$;

create function public.bookshelf_save_profile(p_handle text, p_name text, p_bio text) returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me(true); h text := lower(btrim(p_handle));
begin
	if h !~ '^[a-z0-9][a-z0-9-]{2,23}$' then perform bookshelf.fail('bad_handle'); end if;
	if h in ('admin', 'api', 'auth', 'login', 'about', 'privacy', 'shelves', 'written', 'cmdspace', 'help') and not p.is_admin then perform bookshelf.fail('handle_taken'); end if;
	if char_length(btrim(p_name)) not between 1 and 40 then perform bookshelf.fail('bad_name'); end if;
	update bookshelf.profiles set handle = h, name = btrim(p_name), bio = left(btrim(coalesce(p_bio, '')), 200) where id = p.id;
exception when unique_violation then perform bookshelf.fail('handle_taken');
end $$;

create function public.bookshelf_add_comment(p_key text, p_body text, p_stars int default null, p_parent bigint default null) returns bigint language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me(true); new_id bigint; body text := btrim(p_body);
begin
	if p.name = '' then perform bookshelf.fail('name_required'); end if;
	if char_length(coalesce(body, '')) not between 1 and 1000 then perform bookshelf.fail('bad_length'); end if;
	if not exists (select 1 from bookshelf.shelf_books where book_key = p_key) then perform bookshelf.fail('no_such_book'); end if;
	if p_parent is not null and not exists (select 1 from bookshelf.comments where id = p_parent and book_key = p_key and parent is null and not hidden) then perform bookshelf.fail('no_such_comment'); end if;
	perform bookshelf.check_room();
	perform pg_advisory_xact_lock(hashtextextended('bookshelf:' || p.id::text, 0));
	if (select count(*) from bookshelf.comments where author = p.id and created_at > now() - interval '10 minutes') >= 5
		or (select count(*) from bookshelf.comments where author = p.id and created_at > now() - interval '1 day') >= 40 then perform bookshelf.fail('too_fast'); end if;
	insert into bookshelf.comments (book_key, author, parent, body, stars) values (p_key, p.id, p_parent, body, case when p_parent is null then p_stars end) returning id into new_id;
	return new_id;
end $$;

create function public.bookshelf_delete_comment(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me();
begin
	delete from bookshelf.comments where id = p_id and (author = p.id or p.is_admin);
	if not found then perform bookshelf.fail('no_such_comment'); end if;
end $$;

-- Three different people reporting a comment hides it until the site owner has looked.
create function public.bookshelf_report_comment(p_id bigint, p_reason text default '') returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me(true);
begin
	if not exists (select 1 from bookshelf.comments where id = p_id and author <> p.id) then perform bookshelf.fail('no_such_comment'); end if;
	insert into bookshelf.reports (comment_id, reporter, reason) values (p_id, p.id, left(coalesce(p_reason, ''), 300)) on conflict do nothing;
	if (select count(*) from bookshelf.reports where comment_id = p_id) >= 3 then update bookshelf.comments set hidden = true where id = p_id; end if;
end $$;

create function public.bookshelf_review_comment(p_id bigint, p_hidden boolean) returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me();
begin
	if not p.is_admin then perform bookshelf.fail('not_allowed'); end if;
	update bookshelf.comments set hidden = p_hidden where id = p_id;
	if not p_hidden then delete from bookshelf.reports where comment_id = p_id; end if;
end $$;

create function public.bookshelf_list_reports() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me();
begin
	if not p.is_admin then perform bookshelf.fail('not_allowed'); end if;
	return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'key', c.book_key, 'body', c.body, 'hidden', c.hidden, 'name', a.name, 'handle', a.handle,
		'count', r.n, 'reasons', r.reasons) order by r.latest desc), '[]'::jsonb)
		from (select comment_id, count(*) n, max(created_at) latest, jsonb_agg(reason) filter (where reason <> '') reasons from bookshelf.reports group by comment_id) r
		join bookshelf.comments c on c.id = r.comment_id join bookshelf.profiles a on a.id = c.author);
end $$;

-- The key is shown once. Only its hash is kept.
create function public.bookshelf_create_publish_key(p_name text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me(true); k text := 'cbs_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
	if (select count(*) from bookshelf.publish_keys where owner = p.id) >= 5 then perform bookshelf.fail('too_many_keys'); end if;
	insert into bookshelf.publish_keys (owner, name, key_hash) values (p.id, coalesce(nullif(left(btrim(p_name), 40), ''), 'Obsidian'), sha256(convert_to(k, 'UTF8')));
	return k;
end $$;

create function public.bookshelf_revoke_publish_key(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me();
begin
	delete from bookshelf.publish_keys where id = p_id and owner = p.id;
end $$;

create function public.bookshelf_clear_shelf() returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me();
begin
	delete from bookshelf.shelf_books where owner = p.id;
	update bookshelf.profiles set shelf_updated_at = null where id = p.id;
end $$;

create function public.bookshelf_delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles := bookshelf.me();
begin
	-- The site owner signs in to other services on this database with the same account.
	if p.is_admin then perform bookshelf.fail('owner_cannot_leave'); end if;
	delete from auth.users where id = p.id;
end $$;

-- ── What the plugin may do with a publishing key ────────────────────────────────────────────────

create function public.bookshelf_publish_books(p_token text, p_books jsonb, p_keep jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p bookshelf.profiles; k bookshelf.publish_keys; saved int;
begin
	select * into k from bookshelf.publish_keys where key_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
	if k.id is null then perform bookshelf.fail('bad_key'); end if;
	select * into p from bookshelf.profiles where id = k.owner;
	if p.blocked then perform bookshelf.fail('blocked'); end if;
	if jsonb_typeof(p_books) is distinct from 'array' or jsonb_array_length(p_books) > 200 then perform bookshelf.fail('bad_shelf'); end if;
	perform bookshelf.check_room();

	insert into bookshelf.shelf_books (owner, book_key, data)
	select distinct on (c ->> 'key') p.id, c ->> 'key', c from (
		select bookshelf.clean_book(e) as c from jsonb_array_elements(p_books) e where jsonb_typeof(e) = 'object'
	) s where c ->> 'key' ~ '^(97[89][0-9]{10}|x-[a-z0-9]{4,20})$' and c ? 'title'
	on conflict (owner, book_key) do update set data = excluded.data;
	get diagnostics saved = row_count;

	if jsonb_typeof(p_keep) = 'array' then
		delete from bookshelf.shelf_books b where b.owner = p.id and not (p_keep ? b.book_key);
	end if;
	if (select count(*) from bookshelf.shelf_books where owner = p.id) > 3000 then perform bookshelf.fail('shelf_full'); end if;
	update bookshelf.publish_keys set last_used_at = now() where id = k.id;
	update bookshelf.profiles set shelf_updated_at = now() where id = p.id;
	return jsonb_build_object('saved', saved, 'handle', p.handle, 'total', (select count(*) from bookshelf.shelf_books where owner = p.id));
end $$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on all functions in schema bookshelf from public, anon, authenticated;
do $$
declare f regprocedure;
begin
	for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'bookshelf\_%' loop
		execute format('revoke execute on function %s from public, anon, authenticated', f);
	end loop;
end $$;
grant execute on function public.bookshelf_get_shelf(text), public.bookshelf_list_shelves(), public.bookshelf_get_book(text), public.bookshelf_list_book_keys(), public.bookshelf_get_comments(text),
	public.bookshelf_publish_books(text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.bookshelf_my_profile(), public.bookshelf_save_profile(text, text, text), public.bookshelf_add_comment(text, text, int, bigint), public.bookshelf_delete_comment(bigint),
	public.bookshelf_report_comment(bigint, text), public.bookshelf_review_comment(bigint, boolean), public.bookshelf_list_reports(), public.bookshelf_create_publish_key(text),
	public.bookshelf_revoke_publish_key(bigint), public.bookshelf_clear_shelf(), public.bookshelf_delete_account() to authenticated;
