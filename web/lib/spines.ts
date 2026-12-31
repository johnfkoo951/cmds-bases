import "server-only";
import { unstable_cache } from "next/cache";
import type { Book } from "../../core/types.ts";
import { pictureShape, sizedImage } from "../../core/geometry.ts";
import { whole } from "./types.ts";

// Addresses come from people's notes, so the server only ever calls on bookstores it knows.
const STORES = /^https:\/\/(?:image\.yes24\.com|contents\.kyobobook\.co\.kr|image\.aladin\.co\.kr)\//i;

/** Width over height of each picture, from the first 4 KB of the file. One entry per set of pictures, kept for a week. */
const readShapes = unstable_cache(async (urls: string[]): Promise<Record<string, number>> => {
	const signal = AbortSignal.timeout(9000), left = [...urls], shapes: Record<string, number> = {};
	await Promise.all(Array.from({ length: 12 }, async () => {
		for (let url = left.pop(); url && !signal.aborted; url = left.pop()) {
			try {
				const answer = await fetch(sizedImage(url, "M")!, { headers: { range: "bytes=0-4095" }, redirect: "error", cache: "no-store", signal });
				const shape = answer.ok && pictureShape(new Uint8Array(await answer.arrayBuffer()));
				if (shape) shapes[url] = Math.round((shape.width / shape.height) * 1e4) / 1e4;
			} catch { /* The browser measures what is missing here once the picture has loaded. */ }
		}
	}));
	// Thrown, not returned, so that a bad moment at the bookstore is not remembered for a week.
	if (Object.keys(shapes).length < urls.length * 0.9) throw new Error(`read ${Object.keys(shapes).length} of ${urls.length} spine pictures`);
	return shapes;
}, ["spine-shapes-1"], { revalidate: 604800 });

/** Books ready to draw: empty lists filled in, and the proportions of each spine photo known. */
export async function withShapes(books: Book[]): Promise<Book[]> {
	const urls = [...new Set(books.flatMap((b) => (b.spine && STORES.test(b.spine) ? [b.spine] : [])))].sort();
	const shapes = urls.length ? await readShapes(urls).catch((e: Error): Record<string, number> => { console.warn(e.message); return {}; }) : {};
	return books.map((b) => ({ ...whole(b), pictureRatio: b.spine ? shapes[b.spine] : undefined }));
}
