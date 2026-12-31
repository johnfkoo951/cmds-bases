import { STATUS_LABEL } from "./types.ts";
import type { Book, ReadingStatus } from "./types.ts";
import { spineSize } from "./geometry.ts";
import { COLOR_FAMILIES, colorFamily, isColor, oklch } from "./color.ts";

export const FACETS = ["topic", "keyword", "recommender", "rating", "status", "author", "publisher", "binding", "year", "color"] as const;
export type Facet = (typeof FACETS)[number];

export const FACET_LABEL: Record<Facet, string> = {
	topic: "주제", keyword: "키워드", recommender: "추천인", rating: "별점", status: "읽은 상태",
	author: "저자", publisher: "출판사", binding: "제본", year: "출간 연도", color: "표지 색깔",
};

export const SORTS = ["shelf", "title", "author", "height", "thickness", "color", "published", "added", "rating"] as const;
export type Sort = (typeof SORTS)[number];

export const SORT_LABEL: Record<Sort, string> = {
	shelf: "책장 순서", title: "제목순", author: "저자순", height: "키 큰 순", thickness: "두꺼운 순",
	color: "색깔순", published: "최근 출간순", added: "최근 담은 순", rating: "별점 높은 순",
};

export type Filters = Partial<Record<Facet, string[]>>;

export interface ShelfQuery {
	text: string;
	filters: Filters;
	sort: Sort;
	group: Facet | "";
}

export const EMPTY_QUERY: ShelfQuery = { text: "", filters: {}, sort: "shelf", group: "" };

const NONE: Record<Facet, string> = {
	topic: "주제 없음", keyword: "키워드 없음", recommender: "추천인 없음", rating: "별점 없음", status: "상태 없음",
	author: "저자 없음", publisher: "출판사 없음", binding: "제본 정보 없음", year: "출간 연도 없음", color: "표지 색 없음",
};

/** Every value a book has for a facet. Keywords include tags: people look for both in one place. */
export function facetValues(book: Book, facet: Facet): string[] {
	switch (facet) {
		case "topic": return book.topics.slice(0, 2);
		case "keyword": return [...new Set([...book.keywords, ...book.tags])];
		case "recommender": return book.recommendedBy;
		case "rating": return book.rating ? ["★".repeat(Math.floor(book.rating)) + (book.rating % 1 ? "½" : "")] : [];
		case "status": return book.status ? [STATUS_LABEL[book.status as ReadingStatus]] : [];
		case "author": return book.authors;
		case "publisher": return book.publisher ? [book.publisher] : [];
		case "binding": return book.binding ? [book.binding] : [];
		case "year": return book.published ? [book.published.slice(0, 4)] : [];
		case "color": return isColor(book.color) ? [colorFamily(book.color)] : [];
	}
}

/** Hangul typed on macOS can arrive decomposed, and people drop spaces: compare NFC, lower case, no spaces. */
export function fold(text: string): string {
	return text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

function haystack(book: Book): string {
	return fold([book.title, book.subtitle, ...book.authors, book.publisher, ...book.topics, ...book.keywords, ...book.tags, ...book.recommendedBy, book.isbn].filter(Boolean).join("\n"));
}

/** Within one facet any value will do; across facets all must hold. */
export function matches(book: Book, query: ShelfQuery, except?: Facet): boolean {
	for (const facet of FACETS) {
		if (facet === except) continue;
		const wanted = query.filters[facet];
		if (!wanted?.length) continue;
		const has = facetValues(book, facet);
		if (!wanted.some((v) => has.includes(v))) return false;
	}
	if (!query.text.trim()) return true;
	const text = haystack(book);
	return query.text.trim().split(/\s+/).every((word) => text.includes(fold(word)));
}

/** Counts for a facet as it would look if only the other facets were applied, so more values can be added. */
export function facetCounts(books: Book[], query: ShelfQuery, facet: Facet): { value: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const book of books) {
		if (!matches(book, query, facet)) continue;
		for (const value of facetValues(book, facet)) counts.set(value, (counts.get(value) ?? 0) + 1);
	}
	for (const value of query.filters[facet] ?? []) if (!counts.has(value)) counts.set(value, 0);
	const rows = [...counts].map(([value, count]) => ({ value, count }));
	if (facet === "rating" || facet === "year") return rows.sort((a, b) => b.value.localeCompare(a.value, "ko"));
	if (facet === "color") return rows.sort((a, b) => colorPlace(a.value) - colorPlace(b.value));
	return rows.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "ko"));
}

const colorPlace = (name: string) => (COLOR_FAMILIES as readonly string[]).indexOf(name);
const lightness = (book: Book) => isColor(book.color) ? oklch(book.color).l : 0;

function hue(color?: string): number {
	if (!color) return 999;
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number];
	const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
	if (d < 0.08) return 400 + max;
	const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return (h * 60 + 360) % 360;
}

const byTitle = (a: Book, b: Book) => a.title.localeCompare(b.title, "ko");
const desc = (a: number | string | undefined, b: number | string | undefined) =>
	a === b ? 0 : a === undefined ? 1 : b === undefined ? -1 : a < b ? 1 : -1;

/**
 * "책장 순서" is how a person shelves books: by topic, then the same author side by side,
 * then tall to short so the tops make a line.
 */
export function shelfOrder(a: Book, b: Book): number {
	return (a.topics[0] ?? "힣").localeCompare(b.topics[0] ?? "힣", "ko")
		|| (a.topics[1] ?? "힣").localeCompare(b.topics[1] ?? "힣", "ko")
		|| (a.authors[0] ?? "힣").localeCompare(b.authors[0] ?? "힣", "ko")
		|| spineSize(b).height - spineSize(a).height
		|| byTitle(a, b);
}

export function sortBooks(books: Book[], sort: Sort): Book[] {
	const compare: Record<Sort, (a: Book, b: Book) => number> = {
		shelf: shelfOrder,
		title: byTitle,
		author: (a, b) => (a.authors[0] ?? "힣").localeCompare(b.authors[0] ?? "힣", "ko") || byTitle(a, b),
		height: (a, b) => spineSize(b).height - spineSize(a).height || byTitle(a, b),
		thickness: (a, b) => spineSize(b).thickness - spineSize(a).thickness || byTitle(a, b),
		color: (a, b) => hue(a.color) - hue(b.color) || byTitle(a, b),
		published: (a, b) => desc(a.published, b.published) || byTitle(a, b),
		added: (a, b) => desc(a.added, b.added) || byTitle(a, b),
		rating: (a, b) => desc(a.rating, b.rating) || byTitle(a, b),
	};
	return [...books].sort(compare[sort]);
}

export interface ShelfGroup { name: string; books: Book[] }

export function arrange(books: Book[], query: ShelfQuery): ShelfGroup[] {
	const found = sortBooks(books.filter((b) => matches(b, query)), query.sort);
	if (!query.group) return found.length ? [{ name: "", books: found }] : [];
	const facet = query.group;
	const groups = new Map<string, Book[]>();
	const wanted = query.filters[facet];
	for (const book of found) {
		// A topic shelf goes by the top level only; the second level is for filtering.
		let values = facet === "topic" ? book.topics.slice(0, 1) : facetValues(book, facet);
		if (wanted?.length && facet !== "topic") values = values.filter((v) => wanted.includes(v));
		for (const value of values.length ? values : [NONE[facet]]) groups.set(value, [...(groups.get(value) ?? []), book]);
	}
	// On a colour shelf the usual topic order means nothing, so the books run from light to dark.
	if (facet === "color" && query.sort === "shelf") for (const list of groups.values()) list.sort((a, b) => lightness(b) - lightness(a));
	const last = NONE[facet];
	return [...groups]
		.map(([name, list]) => ({ name, books: list }))
		.sort((a, b) => Number(a.name === last) - Number(b.name === last)
			|| (facet === "color" ? colorPlace(a.name) - colorPlace(b.name) : facet === "rating" || facet === "year" ? b.name.localeCompare(a.name, "ko") : b.books.length - a.books.length || a.name.localeCompare(b.name, "ko")));
}

export function queryToParams(query: ShelfQuery): URLSearchParams {
	const params = new URLSearchParams();
	if (query.text.trim()) params.set("q", query.text.trim());
	for (const facet of FACETS) for (const value of query.filters[facet] ?? []) params.append(facet, value);
	if (query.sort !== "shelf") params.set("sort", query.sort);
	if (query.group) params.set("group", query.group);
	return params;
}

export function queryFromParams(params: URLSearchParams): ShelfQuery {
	const filters: Filters = {};
	for (const facet of FACETS) {
		const values = params.getAll(facet);
		if (values.length) filters[facet] = values;
	}
	const sort = params.get("sort") as Sort;
	const group = params.get("group") as Facet;
	return {
		text: params.get("q") ?? "",
		filters,
		sort: SORTS.includes(sort) ? sort : "shelf",
		group: FACETS.includes(group) ? group : "",
	};
}
