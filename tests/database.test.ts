import test, { before } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain JavaScript helper
import { callAs, openDatabase } from "../web/dev/database.mjs";

/* eslint-disable @typescript-eslint/no-explicit-any */
let db: any;
const id: Record<string, string> = {};
const as = (who: string | null, fn: string, args = {}): Promise<any> => callAs(db, who && id[who], fn, args);
const fails = (code: RegExp, job: Promise<unknown>) => assert.rejects(job, (e: Error) => code.test(e.message));
const book = (key: string, more = {}) => ({ key, title: "책 " + key, authors: ["저자"], topics: [], keywords: [], tags: [], recommendedBy: [], ...more });
const A = "9791189782900", B = "9791192372730";
let key = "";

before(async () => {
	db = await openDatabase();
	for (const name of ["yohan", "reader", "third", "fourth", "blocked"]) {
		id[name] = (await db.query("insert into auth.users (email) values ($1) returning id", [name + "@example.com"])).rows[0].id;
		await as(name, "my_profile");
		await as(name, "save_profile", { p_handle: name, p_name: name, p_bio: "" });
	}
	await db.query("update bookshelf.profiles set is_admin = true where handle = 'yohan'");
	key = await as("yohan", "create_publish_key", { p_name: "맥북" });
	await as(null, "publish_books", { p_token: key, p_books: [book(A, { rating: 5, recommendedBy: ["홍길동"] }), book(B)] });
});

test("tables cannot be reached, even by a signed-in person", async () => {
	for (const role of ["anon", "authenticated"]) {
		for (const table of ["profiles", "shelf_books", "comments", "reports", "publish_keys"]) {
			await fails(/permission denied/, db.transaction(async (tx: any) => { await tx.exec(`set local role ${role}`); await tx.query(`select * from bookshelf.${table}`); }));
		}
	}
	await fails(/permission denied/, db.transaction(async (tx: any) => { await tx.exec("set local role anon"); await tx.query("select bookshelf.me()"); }));
});

test("a visitor can read but not write", async () => {
	assert.equal((await as(null, "get_shelf", { p_handle: "YOHAN" })).books.length, 2);
	assert.equal(await as(null, "get_shelf", { p_handle: "nobody" }), null);
	for (const [fn, args] of [["add_comment", { p_key: A, p_body: "x" }], ["my_profile", {}], ["create_publish_key", { p_name: "x" }], ["delete_account", {}]] as const) {
		await fails(/permission denied/, as(null, fn, args));
	}
});

test("nothing returned to the public carries an e-mail address or an account id", async () => {
	await as("reader", "add_comment", { p_key: B, p_body: "좋은 책이다", p_stars: 4 });
	const all = JSON.stringify([await as(null, "get_shelf", { p_handle: "yohan" }), await as(null, "list_shelves"), await as(null, "get_book", { p_key: B }), await as(null, "get_comments", { p_key: B })]);
	assert.doesNotMatch(all, /example\.com/);
	for (const uuid of Object.values(id)) assert.ok(!all.includes(uuid));
});

test("publishing: wrong key, unknown fields, foreign pictures and odd values", async () => {
	await fails(/bad_key/, as(null, "publish_books", { p_token: "cbs_wrong", p_books: [] }));
	await as(null, "publish_books", { p_token: key, p_books: [
		book("9788932824093", { cover: "https://evil.example/track.gif", spine: "https://image.yes24.com/goods/1/SIDE/XL", source: "javascript:alert(1)", rating: 99, height: "tall", body: "노트 본문", color: "red", spineBox: [0, 0, 1, 2] }),
		{ key: "../../x", title: "나쁜 열쇠" }, { key: B }, "글자",
	] });
	const got = (await as(null, "get_shelf", { p_handle: "yohan" })).books.find((b: any) => b.key === "9788932824093");
	assert.deepEqual(Object.keys(got).sort(), ["authors", "key", "keywords", "recommendedBy", "spine", "tags", "title", "topics"]);
	assert.equal((await as(null, "get_shelf", { p_handle: "yohan" })).books.length, 3);
});

test("publishing with a keep list removes the rest, and only from that shelf", async () => {
	const other = await as("reader", "create_publish_key", { p_name: "내 것" });
	await as(null, "publish_books", { p_token: other, p_books: [book(B, { title: "다른 제목", note: "내 생각" })] });
	const answer = await as(null, "publish_books", { p_token: key, p_books: [], p_keep: [A, B] });
	assert.equal(answer.total, 2);
	const page = await as(null, "get_book", { p_key: B });
	assert.equal(page.book.title, "책 " + B, "the site owner's details lead");
	assert.deepEqual(page.shelves.map((s: any) => s.handle), ["yohan", "reader"]);
	assert.equal(page.shelves[1].note, "내 생각");
	assert.deepEqual(page.stars, { average: 4, count: 1 });
});

test("comments: replies, limits, and deleting only one's own", async () => {
	const first = await as("third", "add_comment", { p_key: A, p_body: "  의견  ", p_stars: 5 });
	const reply = await as("reader", "add_comment", { p_key: A, p_body: "답글", p_stars: 1, p_parent: first });
	const list = await as(null, "get_comments", { p_key: A });
	assert.equal(list[0].body, "의견");
	assert.equal(list.find((c: any) => c.id === reply).stars, null, "a reply gives no stars");
	await fails(/no_such_comment/, as("third", "add_comment", { p_key: A, p_body: "답글의 답글", p_parent: reply }));
	await fails(/no_such_comment/, as("fourth", "delete_comment", { p_id: first }));
	await fails(/bad_length/, as("third", "add_comment", { p_key: A, p_body: "   " }));
	await fails(/bad_length/, as("third", "add_comment", { p_key: A, p_body: "가".repeat(1001) }));
	await fails(/no_such_book/, as("third", "add_comment", { p_key: "9780000000000", p_body: "없는 책" }));
	for (let i = 0; i < 4; i++) await as("third", "add_comment", { p_key: A, p_body: "또 " + i });
	await fails(/too_fast/, as("third", "add_comment", { p_key: A, p_body: "여섯 번째" }));
	await as("third", "delete_comment", { p_id: first });
	assert.ok(!(await as(null, "get_comments", { p_key: A })).some((c: any) => c.id === reply), "replies go with it");
});

test("three reports hide a comment; the site owner can bring it back; others cannot", async () => {
	const target = await as("blocked", "add_comment", { p_key: A, p_body: "신고될 글" });
	await fails(/no_such_comment/, as("blocked", "report_comment", { p_id: target }));
	const visible = async (who: string | null) => (await as(who, "get_comments", { p_key: A })).some((c: any) => c.id === target);
	for (const who of ["reader", "reader", "third"]) await as(who, "report_comment", { p_id: target, p_reason: "광고" });
	assert.equal(await visible(null), true, "the same person counts once");
	await as("fourth", "report_comment", { p_id: target });
	assert.deepEqual([await visible(null), await visible("reader"), await visible("blocked"), await visible("yohan")], [false, false, true, true]);
	await fails(/not_allowed/, as("reader", "review_comment", { p_id: target, p_hidden: false }));
	await fails(/not_allowed/, as("reader", "list_reports"));
	assert.equal((await as("yohan", "list_reports"))[0].count, 3);
	await as("yohan", "review_comment", { p_id: target, p_hidden: false });
	assert.equal(await visible(null), true);
});

test("handles, names, blocking, keys and leaving", async () => {
	await fails(/handle_taken/, as("reader", "save_profile", { p_handle: "yohan", p_name: "가짜", p_bio: "" }));
	await fails(/handle_taken/, as("reader", "save_profile", { p_handle: "admin", p_name: "가짜", p_bio: "" }));
	await fails(/bad_handle/, as("reader", "save_profile", { p_handle: "한글", p_name: "이름", p_bio: "" }));
	const fresh = (await db.query("insert into auth.users (email) values ('new@example.com') returning id")).rows[0].id;
	id.fresh = fresh;
	assert.match((await as("fresh", "my_profile")).handle, /^reader-[0-9a-f]{8}$/);
	await fails(/name_required/, as("fresh", "add_comment", { p_key: A, p_body: "이름 없이" }));
	await db.query("update bookshelf.profiles set blocked = true where handle = 'blocked'");
	await fails(/blocked/, as("blocked", "add_comment", { p_key: A, p_body: "막힌 사람" }));
	const mine = (await as("reader", "my_profile")).keys[0].id;
	await as("fourth", "revoke_publish_key", { p_id: mine });
	assert.equal((await as("reader", "my_profile")).keys.length, 1, "someone else's key stays");
	await as("reader", "delete_account");
	assert.equal(await as(null, "get_shelf", { p_handle: "reader" }), null);
	assert.ok(!(await as(null, "get_comments", { p_key: B })).some((c: any) => c.handle === "reader"));
});

test("the neighbours on the same database keep their rights", async () => {
	for (const role of ["anon", "authenticated"]) await db.transaction(async (tx: any) => { await tx.exec(`set local role ${role}`); assert.equal((await tx.query("select public.increment_view('x') as n")).rows[0].n, 1); });
	const { rows } = await db.query("select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute') order by 1");
	assert.deepEqual(rows.map((r: any) => r.proname), ["bookshelf_get_book", "bookshelf_get_comments", "bookshelf_get_shelf", "bookshelf_list_book_keys", "bookshelf_list_shelves", "bookshelf_publish_books", "increment_view"]);
	assert.equal((await db.query("select count(*)::int n from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal")).rows[0].n, 0);
});

test("the site owner's shared sign-in cannot be deleted from here", async () => {
	await fails(/owner_cannot_leave/, as("yohan", "delete_account"));
	assert.equal((await db.query("select count(*)::int n from auth.users where id = $1", [id.yohan])).rows[0].n, 1);
});
