// A stand-in for Supabase on this machine: the same SQL functions behind /rest/v1/rpc, and just enough of
// /auth/v1 for the real sign-in flow (mail link and Google, both with PKCE). Mail lands in GET /dev/outbox.
// Never deployed. usage: node dev/supabase-local.mjs [port] [data folder]
import { createHash, randomUUID } from "node:crypto";
import http from "node:http";
import { callAs, openDatabase } from "./database.mjs";

const PORT = Number(process.argv[2] ?? 54399);
const db = await openDatabase(process.argv[3]);
const outbox = [], links = new Map(), codes = new Map(), refresh = new Map();

const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const token = (user) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.${b64("local")}`;
const readToken = (req) => {
	const part = /^Bearer [^.]+\.([^.]+)\./.exec(req.headers.authorization ?? "")?.[1];
	return part ? JSON.parse(Buffer.from(part, "base64url")) : null;
};
const person = (user) => ({ id: user.id, aud: "authenticated", role: "authenticated", email: user.email, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() });
const session = (user) => {
	const r = randomUUID();
	refresh.set(r, user);
	return { access_token: token(user), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: r, user: person(user) };
};
const userFor = async (email) => (await db.query("insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id, email", [email])).rows[0];

http.createServer(async (req, res) => {
	const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
	const send = (status, body, headers = {}) => {
		res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", ...headers });
		res.end(body === undefined ? "" : JSON.stringify(body));
	};
	if (req.method === "OPTIONS") return send(204);
	let raw = "";
	for await (const part of req) raw += part;
	const body = raw ? JSON.parse(raw) : {};
	try {
		const fn = /^\/rest\/v1\/rpc\/bookshelf_([a-z_]+)$/.exec(url.pathname)?.[1];
		if (fn) return send(200, await callAs(db, readToken(req)?.sub, fn, body));
		switch (url.pathname) {
			case "/auth/v1/otp": {
				const id = randomUUID();
				links.set(id, { email: body.email, challenge: body.code_challenge });
				outbox.push({ to: body.email, link: `http://127.0.0.1:${PORT}/auth/v1/verify?token=${id}&redirect_to=${encodeURIComponent(url.searchParams.get("redirect_to") ?? "")}` });
				return send(200, {});
			}
			case "/auth/v1/verify":
			case "/auth/v1/authorize": {
				const link = links.get(url.searchParams.get("token")) ?? { email: "google-person@example.com", challenge: url.searchParams.get("code_challenge") };
				const code = randomUUID();
				codes.set(code, { user: await userFor(link.email), challenge: link.challenge });
				const back = new URL(url.searchParams.get("redirect_to"));
				back.searchParams.set("code", code);
				return send(303, undefined, { location: back.toString() });
			}
			case "/auth/v1/token": {
				if (url.searchParams.get("grant_type") === "refresh_token") {
					const user = refresh.get(body.refresh_token);
					return user ? send(200, session(user)) : send(400, { error: "invalid_grant" });
				}
				const held = codes.get(body.auth_code);
				codes.delete(body.auth_code);
				const proof = createHash("sha256").update(body.code_verifier ?? "").digest("base64url");
				return held && proof === held.challenge ? send(200, session(held.user)) : send(400, { error: "invalid_grant", error_description: "bad code" });
			}
			case "/auth/v1/user": { const who = readToken(req); return who ? send(200, person({ id: who.sub, email: who.email })) : send(401, {}); }
			case "/auth/v1/logout": return send(204);
			case "/dev/outbox": return send(200, outbox);
			case "/dev/make-admin": await db.query("update bookshelf.profiles set is_admin = true where handle = $1", [url.searchParams.get("handle")]); return send(200, {});
			default: return send(404, { message: "not here: " + url.pathname });
		}
	} catch (e) {
		send(e.code === "42501" ? 401 : 400, { code: e.code, message: e.message });
	}
}).listen(PORT, "127.0.0.1", () => console.log(`local Supabase stand-in on http://127.0.0.1:${PORT}`));
