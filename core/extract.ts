import type { Book, ReadingStatus } from "./types.ts";

type Props = Record<string, unknown>;

/** Property names each value may live under, first match wins. Covers the CMDS clipper, Book Search and older notes. */
const NAMES = {
	title: ["title"],
	subtitle: ["subtitle"],
	authors: ["author", "authors"],
	publisher: ["publisher"],
	published: ["published_date", "publish_date", "publishDate", "published", "publish"],
	isbn: ["isbn", "isbn13"],
	cover: ["cover_url", "coverUrl", "cover", "thumbnail"],
	spine: ["spine_url", "spineUrl", "spine"],
	source: ["source_url", "sourceUrl", "link", "source"],
	width: ["bookWidth"],
	height: ["bookHeight"],
	thickness: ["bookThickness"],
	weight: ["bookWeight"],
	pages: ["totalPage", "total_page", "pages", "pageCount", "total"],
	binding: ["binding"],
	topics: ["category", "categories"],
	keywords: ["keywords"],
	tags: ["tags", "tag"],
	recommendedBy: ["recommended_by", "recommendedBy"],
	status: ["status"],
	rating: ["myRate", "my_rate", "rating"],
	note: ["myComment"],
	added: ["created", "started", "date created"],
	completed: ["completed", "finishReadDate", "finish_read_date"],
} as const;

const STORE_ROOTS = new Set(["국내도서", "외국도서", "eBook", "ebook", "세종도서", "중고샵"]);
/** "📚Book", "None", and old tags that hold a whole bookstore category. */
const GENERIC_TAGS = /^(📚.*|books?|none|bookinfo)$/iu;

/** "[[path/Note|Shown]]" → "Shown", "[[60. People/Note]]" → "Note", "[[인문/교양]]" → "인문/교양". */
export function plain(text: string): string {
	return text
		.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
		.replace(/\[\[([^\]]+)\]\]/g, (_, target: string) => (isPath(target) ? target.split("/").pop()!.replace(/\.md$/, "") : target))
		.replace(/\s+/g, " ")
		.trim();
}

/** Bookstore names contain slashes ("인문/교양"), so only an .md target or a numbered folder counts as a path. */
function isPath(target: string): boolean {
	return /\.md$/.test(target) || /^\d+\.\s/.test(target);
}

function first(props: Props, names: readonly string[]): unknown {
	for (const name of names) {
		const value = props[name];
		if (value !== undefined && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0)) return value;
	}
	return undefined;
}

/** Text of a property. Notes hold strings and numbers; anything else (a nested object) has no text of its own. */
function str(value: unknown): string {
	return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : "";
}

export function list(value: unknown): string[] {
	if (value === undefined || value === null) return [];
	const parts = Array.isArray(value) ? value.flatMap((v) => split(str(v))) : split(str(value));
	return [...new Set(parts.map(plain).filter(Boolean))];
}

function split(text: string): string[] {
	const links = text.match(/\[\[[^\]]+\]\]/g);
	if (links && links.length > 1) return links;
	return links ? [text] : text.split(/\s*,\s*/);
}

function text(value: unknown): string | undefined {
	if (value === undefined || value === null) return undefined;
	const joined = Array.isArray(value) ? value.map(str).join(", ") : str(value);
	return plain(joined) || undefined;
}

function positive(value: unknown): number | undefined {
	const n = typeof value === "number" ? value : Number(str(value).replace(/,/g, ""));
	return Number.isFinite(n) && n > 0 ? n : undefined;
}

function url(value: unknown): string | undefined {
	const s = text(value);
	return s && /^https?:\/\//i.test(s) ? s.replace(/^http:/i, "https:") : undefined;
}

function day(value: unknown): string | undefined {
	if (value instanceof Date) return value.toISOString().slice(0, 10);
	const s = text(value);
	return s?.match(/^\d{4}(-\d{2}(-\d{2})?)?/)?.[0];
}

export function readStatus(value: unknown): ReadingStatus | undefined {
	switch (str(value).toLowerCase().replace(/[\s_-]/g, "")) {
		case "unread": case "tbr": case "toread": return "unread";
		case "inprogress": case "reading": return "reading";
		case "completed": case "done": case "read": return "completed";
		default: return undefined;
	}
}

/** Ratings are 1 to 5. An old note may hold a mark out of ten; 0 and blank mean not rated. */
export function readRating(value: unknown): number | undefined {
	const n = positive(value);
	if (!n || n > 10) return undefined;
	return Math.round((n > 5 ? n / 2 : n) * 2) / 2;
}

/** The first category path, without the store's own root. */
export function readTopics(value: unknown): string[] {
	const names = (Array.isArray(value) ? value : [value]).flatMap((v) => split(String(v ?? ""))).map(plain).filter(Boolean);
	const path: string[] = [];
	for (const name of names) {
		if (STORE_ROOTS.has(name)) {
			if (path.length) break;
			continue;
		}
		path.push(name);
	}
	return path;
}

export function readIsbn(value: unknown): string | undefined {
	const digits = str(value).replace(/[^0-9]/g, "");
	return /^97[89]\d{10}$/.test(digits) ? digits : undefined;
}

/** Lines of the "> [!summary]" callout the clipper writes. */
export function readSummary(body: string): string[] {
	const at = body.search(/^> ?\[!summary\]/im);
	if (at < 0) return [];
	const lines: string[] = [];
	for (const line of body.slice(at).split("\n").slice(1)) {
		if (!line.startsWith(">")) break;
		const item = /^>\s*[-*•]\s+(.+)$/.exec(line);
		if (item) lines.push(plain(item[1]!.replace(/\*\*/g, "")));
	}
	return lines.slice(0, 5);
}

export function hashKey(value: string): string {
	let a = 0x811c9dc5, b = 0x1000193;
	for (const ch of value.normalize("NFC")) {
		const c = ch.codePointAt(0)!;
		a = Math.imul(a ^ c, 0x01000193) >>> 0;
		b = Math.imul(b ^ c, 0x85ebca6b) >>> 0;
	}
	return "x-" + a.toString(36) + b.toString(36);
}

/** Frontmatter and body of one note → a book. Returns null when there is nothing to call a title. */
export function bookFromNote(props: Props, body: string, basename: string): Book | null {
	const title = text(first(props, NAMES.title)) ?? basename;
	if (!title) return null;
	const authors = list(first(props, NAMES.authors));
	const isbn = readIsbn(first(props, NAMES.isbn)) ?? readIsbn(props.isbn13);
	const book: Book = {
		key: isbn ?? hashKey(`${title}|${authors[0] ?? ""}`),
		isbn,
		title,
		subtitle: text(first(props, NAMES.subtitle)),
		authors,
		publisher: list(first(props, NAMES.publisher))[0],
		published: day(first(props, NAMES.published)),
		cover: url(first(props, NAMES.cover)),
		spine: url(first(props, NAMES.spine)),
		source: url(first(props, NAMES.source)),
		width: positive(props.bookWidth),
		height: positive(props.bookHeight),
		thickness: positive(props.bookThickness),
		weight: positive(props.bookWeight),
		pages: positive(first(props, NAMES.pages)),
		binding: text(first(props, NAMES.binding)),
		topics: readTopics(first(props, NAMES.topics)),
		keywords: list(first(props, NAMES.keywords)),
		tags: list(first(props, NAMES.tags)).filter((t) => !GENERIC_TAGS.test(t)),
		recommendedBy: list(first(props, NAMES.recommendedBy)),
		status: readStatus(first(props, NAMES.status)),
		rating: readRating(first(props, NAMES.rating)),
		note: text(first(props, NAMES.note)),
		summary: readSummary(body),
		added: day(first(props, NAMES.added)),
		completed: day(first(props, NAMES.completed)),
	};
	if (!book.summary?.length) delete book.summary;
	return clean(book);
}

function clean(book: Book): Book {
	return Object.fromEntries(Object.entries(book).filter(([, v]) => v !== undefined)) as unknown as Book;
}

/** Two notes about one book become one: the first keeps its values, the second fills the gaps. */
export function mergeBooks(books: Book[]): Book[] {
	const byKey = new Map<string, Book>();
	for (const book of books) {
		const have = byKey.get(book.key);
		if (!have) {
			byKey.set(book.key, book);
			continue;
		}
		const merged: Book = { ...book, ...have };
		for (const field of ["authors", "topics", "keywords", "tags", "recommendedBy"] as const) {
			merged[field] = have[field].length ? have[field] : book[field];
		}
		byKey.set(book.key, merged);
	}
	return [...byKey.values()];
}

/** "톰 라이트" and "톰라이트" are one keyword: the spelling used most on this shelf wins. */
export function unifyWords(books: Book[]): Book[] {
	const fold = (word: string) => word.normalize("NFC").toLowerCase().replace(/\s+/g, "");
	const uses = new Map<string, Map<string, number>>();
	for (const book of books) for (const word of new Set([...book.keywords, ...book.tags])) {
		const spellings = uses.get(fold(word)) ?? new Map<string, number>();
		spellings.set(word, (spellings.get(word) ?? 0) + 1);
		uses.set(fold(word), spellings);
	}
	// On a tie the spelling with spaces is easier to read.
	const best = new Map([...uses].map(([key, spellings]) => [key, [...spellings].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]![0]]));
	const same = (words: string[]) => [...new Set(words.map((w) => best.get(fold(w)) ?? w))];
	return books.map((book) => ({ ...book, keywords: same(book.keywords), tags: same(book.tags) }));
}
