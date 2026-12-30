import type { Book } from "./types.ts";

const q = (text: string) => `"${text.replace(/\\/g, "").replace(/"/g, "'")}"`;
const link = (text: string) => q(`[[${text.replace(/[[\]|#^]/g, "")}]]`);

/** A book from somebody's shelf as a note with the clipper's own property names. */
export function noteFromBook(book: Book, from: string): string {
	const lines = ["---", `title: ${q(book.title)}`];
	const add = (name: string, value: string | number | undefined, quote = false) => { if (value !== undefined) lines.push(`${name}: ${quote ? q(String(value)) : value}`); };
	const each = (name: string, values: string[], as: (v: string) => string) => { if (values.length) lines.push(`${name}:`, ...values.map((v) => `  - ${as(v)}`)); };
	add("subtitle", book.subtitle, true);
	add("source_url", book.source, true);
	each("author", book.authors, link);
	each("publisher", book.publisher ? [book.publisher] : [], link);
	add("published_date", book.published);
	add("cover_url", book.cover, true);
	add("spine_url", book.spine, true);
	add("isbn", book.isbn, true);
	add("totalPage", book.pages);
	add("bookWidth", book.width);
	add("bookHeight", book.height);
	add("bookThickness", book.thickness);
	add("bookWeight", book.weight);
	add("binding", book.binding, true);
	each("category", book.topics, link);
	lines.push("status: unread", "myRate:");
	each("tags", ["📚Book"], q);
	each("keywords", book.keywords, link);
	if (from) lines.push(`recommended_by: ${link(from)}`);
	lines.push("---", "");
	if (book.cover) lines.push(`![image|240](${book.cover})`, "");
	return lines.join("\n") + "\n## 내 생각\n";
}

export function addToObsidianUrl(book: Book, from: string): string {
	const name = book.title.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim();
	return `obsidian://new?file=${encodeURIComponent(`Books/${name}`)}&content=${encodeURIComponent(noteFromBook(book, from))}`;
}
