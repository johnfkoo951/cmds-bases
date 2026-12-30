import { rpc } from "../lib/server.ts";
import { OWNER, SITE } from "../lib/site.ts";
import type { ShelfCard } from "../lib/types.ts";

export const revalidate = 3600;
export default async function sitemap() {
	const [keys, shelves] = await Promise.all([rpc<string[]>("list_book_keys"), rpc<ShelfCard[]>("list_shelves")]);
	return ["/", "/shelves", "/privacy", ...shelves.filter((s) => s.handle !== OWNER).map((s) => `/@${s.handle}`), ...keys.map((k) => `/b/${k}`)].map((path) => ({ url: SITE + path }));
}
