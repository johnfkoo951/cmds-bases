// Fills a local database with a published shelf, so that the browser checks have books to look at.
// usage: curl -s https://books.cmdspace.work/@yohan/shelf.json -o shelf.json && node dev/fill.mjs <database folder> shelf.json
//        then: node dev/supabase-local.mjs 54399 <database folder>
import fs from "node:fs";
import { openDatabase, callAs } from "./database.mjs";

const db = await openDatabase(process.argv[2]);
const id = (await db.query("insert into auth.users (email) values ('owner@example.com') returning id")).rows[0].id;
await callAs(db, id, "my_profile");
await callAs(db, id, "save_profile", { p_handle: "yohan", p_name: "구요한", p_bio: "" });
const key = await callAs(db, id, "create_publish_key", { p_name: "local" });
// The checks look for a summary on this book; the public file carries none.
const books = JSON.parse(fs.readFileSync(process.argv[3], "utf8")).books.map((b) => (b.key === "9791189782900" ? { ...b, summary: ["시험용 요약"] } : b));
for (let i = 0; i < books.length; i += 100) await callAs(db, null, "publish_books", { p_token: key, p_books: books.slice(i, i + 100) });
console.log("filled", books.length);
await db.close();
