// The real migration on an in-process Postgres, with the few things Supabase brings along (roles, auth.users, auth.uid()).
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS = new URL("../../supabase/migrations/", import.meta.url);

export async function openDatabase(dataDir) {
	const db = new PGlite(dataDir);
	const { rows } = await db.query("select to_regnamespace('app') is not null as ready");
	if (rows[0].ready) return db;
	await db.exec(`
		create role anon nologin; create role authenticated nologin;
		create schema auth; grant usage on schema auth to anon, authenticated;
		create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
		create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
		grant usage on schema public to anon, authenticated;
	`);
	for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
	return db;
}

/** Call a function the way the API does: as anon, or as authenticated with the person's id in the token. */
export function callAs(db, userId, name, args = {}) {
	if (!/^[a-z_]+$/.test(name)) throw new Error("bad function name");
	const names = Object.keys(args);
	const list = names.map((n, i) => { if (!/^p_[a-z]+$/.test(n)) throw new Error("bad argument"); return `${n} => $${i + 1}`; }).join(", ");
	const values = names.map((n) => (args[n] !== null && typeof args[n] === "object" ? JSON.stringify(args[n]) : args[n]));
	return db.transaction(async (tx) => {
		await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
		await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
		const { rows } = await tx.query(`select public.${name}(${list}) as result`, values);
		return rows[0]?.result ?? null;
	});
}
