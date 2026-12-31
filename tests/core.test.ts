import test from "node:test";
import assert from "node:assert/strict";
import { bookFromNote, list, mergeBooks, plain, readRating, readTopics, unifyWords } from "../core/extract.ts";
import { letterSize, pictureShape, sizedImage, spineSize, spineTitle, thicknessByPhoto, thicknessFromPages } from "../core/geometry.ts";
import { EMPTY_QUERY, arrange, facetCounts, matches, queryFromParams, queryToParams } from "../core/shelf.ts";
import { colorFamily, dominantColor, inkFor } from "../core/color.ts";
import type { Book } from "../core/types.ts";

const note = {
	title: "역설", subtitle: "모순 가득한 그리스도인의 삶에서 발견한 인생 통찰",
	source_url: "https://www.yes24.com/product/goods/124347941",
	author: ["[[파커 J. 파머]]", "[[김종훈]]"], publisher: ["[[템북]]"], published_date: "2023-12-22",
	cover_url: "https://image.yes24.com/goods/124347941/xl", spine_url: "https://image.yes24.com/goods/124347941/SIDE/XL",
	isbn: "9791189782900", totalPage: 264, bookWidth: 128, bookHeight: 188, bookThickness: 21, bookWeight: 370, binding: "양장",
	category: ["[[국내도서]]", "[[종교]]", "[[기독교(개신교)]]", "[[신앙생활]]"], status: "unread", myRate: null,
	tags: ["📚Book", "역설", "공동체"], keywords: ["[[십자가]]", "[[공동체]]"], recommended_by: "[[홍길동]]",
};
const body = "> [!summary]+ 3줄 요약\n> - 첫 줄이다.\n> - **둘째** 줄이다.\n\n> [!Quote]\n> \"한마디\"\n> — [[구요한]]\n\n## 책소개\n본문";

test("a clipped note becomes a book, and publisher text is left out", () => {
	const book = bookFromNote(note, body, "역설")!;
	assert.equal(book.key, "9791189782900");
	assert.deepEqual(book.authors, ["파커 J. 파머", "김종훈"]);
	assert.deepEqual(book.topics, ["종교", "기독교(개신교)", "신앙생활"]);
	assert.deepEqual(book.tags, ["역설", "공동체"]);
	assert.deepEqual(book.summary, ["첫 줄이다.", "둘째 줄이다."]);
	assert.deepEqual(book.recommendedBy, ["홍길동"]);
	assert.equal(book.rating, undefined);
	assert.doesNotMatch(JSON.stringify(book), /한마디|책소개|본문/);
});

test("links, lists and odd values", () => {
	assert.equal(plain("[[인문/교양]]"), "인문/교양");
	assert.equal(plain("[[60. Collections/61. People/구요한]]"), "구요한");
	assert.equal(plain("[[구요한|구요한(저자)]]"), "구요한(저자)");
	assert.deepEqual(list("[[A]], [[B]]"), ["A", "B"]);
	assert.deepEqual(readTopics(["[[국내도서]]", "[[사회 정치]]", "[[사회학]]", "[[국내도서]]", "[[세종도서]]", "[[2020년 교양도서]]"]), ["사회 정치", "사회학"]);
	assert.deepEqual([0, "unrated", null, 4, 8, 11].map(readRating), [undefined, undefined, undefined, 4, 4, undefined]);
	assert.equal(bookFromNote({ isbn: "264쪽 | 370g | 128*188*21mm" }, "", "제목")!.isbn, undefined);
});

test("two notes on one book merge, the first one leading", () => {
	const [merged, ...rest] = mergeBooks([
		bookFromNote({ ...note, myRate: null, recommended_by: null }, "", "a")!,
		bookFromNote({ ...note, title: "옛 제목", myRate: 5, recommended_by: "[[홍길동]]" }, "", "b")!,
	]);
	assert.equal(rest.length, 0);
	assert.equal(merged!.title, "역설");
	assert.equal(merged!.rating, 5);
	assert.deepEqual(merged!.recommendedBy, ["홍길동"]);
});

test("size: measured values win, guesses are marked", () => {
	assert.deepEqual(spineSize(bookFromNote(note, "", "")!), { width: 128, height: 188, thickness: 21, estimated: false });
	const unknown = spineSize({ key: "x", title: "t", authors: [], topics: [], keywords: [], tags: [], recommendedBy: [], pages: 300 });
	assert.equal(unknown.estimated, true);
	assert.equal(unknown.thickness, thicknessFromPages(300));
	assert.equal(sizedImage(note.cover_url, "L"), "https://image.yes24.com/goods/124347941/L");
	assert.equal(sizedImage(note.spine_url, "L"), "https://image.yes24.com/goods/124347941/SIDE/L");
	assert.equal(sizedImage("https://example.com/a.jpg", "L"), "https://example.com/a.jpg");
});

test("size: a spine photo keeps its own proportions, whatever thickness the store lists", () => {
	const listed = { ...bookFromNote(note, "", "")!, height: 224, thickness: 30, pictureRatio: 84 / 1200 };
	assert.equal(spineSize(listed).thickness, 15.7);
	assert.equal(thicknessByPhoto(listed), 16);
	assert.equal(thicknessByPhoto({ ...listed, thickness: 16 }), undefined);
	assert.equal(spineSize({ ...listed, spineBox: [0.4, 0, 0.1, 1], pictureRatio: 0.65 }).thickness, 14.6);
	assert.equal(spineSize({ ...listed, pictureRatio: 0.68 }).thickness, 30, "a cover in the spine field is not a spine");
	assert.equal(spineSize({ ...listed, spine: undefined }).thickness, 30);
	assert.equal(spineSize({ ...listed, thickness: undefined }).estimated, false);
});

test("picture size from the head of the file", () => {
	const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc0, 0, 17, 8, 4, 0xb0, 0, 84, 3, 0, 0, 0, 0]);
	assert.deepEqual(pictureShape(jpeg), { width: 84, height: 1200 });
	const png = new Uint8Array(32); png.set([0x89, 0x50, 0x4e, 0x47]); png.set([0, 0, 0, 84, 0, 0, 4, 0xb0], 16);
	assert.deepEqual(pictureShape(png), { width: 84, height: 1200 });
	assert.equal(pictureShape(Uint8Array.from([0x3c, 0x68, 0x74, 0x6d, 0x6c])), null);
	assert.equal(pictureShape(jpeg.slice(0, 10)), null);
});

const make = (title: string, more: Partial<Book>): Book => ({ key: title, title, authors: [], topics: [], keywords: [], tags: [], recommendedBy: [], ...more });
const books = [
	make("십계명", { topics: ["종교", "기독교"], recommendedBy: ["홍길동"], rating: 5, height: 210 }),
	make("이기적 유전자", { topics: ["자연과학"], keywords: ["진화"], rating: 4, height: 225 }),
	make("공감은 지능이다", { topics: ["인문", "심리"], keywords: ["공감"], recommendedBy: ["홍길동"], height: 215 }),
];

test("filters: any within a facet, all across facets", () => {
	const q = { ...EMPTY_QUERY, filters: { topic: ["종교", "인문"], recommender: ["홍길동"] } };
	assert.deepEqual(books.filter((b) => matches(b, q)).map((b) => b.title), ["십계명", "공감은 지능이다"]);
	assert.equal(facetCounts(books, q, "topic").find((r) => r.value === "인문")!.count, 1);
});

test("search ignores spacing and decomposed Hangul", () => {
	for (const text of ["이기적유전자", "이기적 유전자", "이기적".normalize("NFD"), "진화 유전"]) {
		assert.deepEqual(books.filter((b) => matches(b, { ...EMPTY_QUERY, text })).map((b) => b.title), ["이기적 유전자"], text);
	}
});

test("grouping puts the unknown last and ratings high to low", () => {
	assert.deepEqual(arrange(books, { ...EMPTY_QUERY, group: "rating" }).map((g) => g.name), ["★★★★★", "★★★★", "별점 없음"]);
	assert.deepEqual(arrange(books, { ...EMPTY_QUERY, group: "recommender" }).map((g) => [g.name, g.books.length]), [["홍길동", 2], ["추천인 없음", 1]]);
});

test("a query survives the address bar", () => {
	const q = { text: "하나님 나라", filters: { topic: ["종교"], rating: ["★★★★★"] }, sort: "color" as const, group: "recommender" as const };
	assert.deepEqual(queryFromParams(new URLSearchParams(queryToParams(q).toString())), q);
	assert.deepEqual(queryFromParams(new URLSearchParams("sort=nope&group=nope")), EMPTY_QUERY);
});

test("colour: a red title on white paper gives red, ink stays readable", () => {
	const px: number[] = [];
	for (let i = 0; i < 90; i++) px.push(255, 255, 255, 255);
	for (let i = 0; i < 10; i++) px.push(200, 20, 30, 255);
	assert.equal(dominantColor(px), "#c8141e");
	assert.equal(inkFor("#134538"), "#ffffff");
	assert.equal(inkFor("#f4e3a0"), "#1b1b1b");
});

test("colour names agree with the eye", () => {
	const named: [string, string][] = [
		["#e6151b", "빨강"], ["#f25b13", "주황"], ["#f7ed07", "노랑"], ["#38a338", "초록"], ["#8f9232", "초록"], ["#2b8b8d", "청록"],
		["#126cb4", "파랑"], ["#050668", "파랑"], ["#6942bb", "보라"], ["#ec75aa", "분홍"], ["#835012", "갈색"], ["#483633", "갈색"],
		["#f3d8c7", "베이지"], ["#fdfcfb", "흰색"], ["#e2dedb", "흰색"], ["#b2b2b2", "회색"], ["#a89996", "회색"], ["#14171a", "검정"], ["#ffffff", "흰색"], ["#000000", "검정"],
	];
	for (const [color, name] of named) assert.equal(colorFamily(color), name, color);
});

test("colour shelves follow the rainbow, light to dark, books without a cover last", () => {
	const shelf = [make("검은 책", { color: "#14171a" }), make("표지 없는 책", {}), make("남색 책", { color: "#0c108d" }), make("하늘색 책", { color: "#a4d0f4" }), make("빨간 책", { color: "#e6151b" })];
	const groups = arrange(shelf, { ...EMPTY_QUERY, group: "color" });
	assert.deepEqual(groups.map((g) => g.name), ["빨강", "파랑", "검정", "표지 색 없음"]);
	assert.deepEqual(groups[1]!.books.map((b) => b.title), ["하늘색 책", "남색 책"]);
	assert.deepEqual(arrange(shelf, { ...EMPTY_QUERY, group: "color", sort: "title" })[1]!.books.map((b) => b.title), ["남색 책", "하늘색 책"]);
	assert.deepEqual(facetCounts(shelf, EMPTY_QUERY, "color").map((r) => r.value), ["빨강", "파랑", "검정"]);
	assert.equal(arrange(shelf, { ...EMPTY_QUERY, filters: { color: ["파랑"] } })[0]!.books.length, 2);
});

test("lettering fits the spine", () => {
	assert.equal(spineTitle("재난 불평등 (재난은 왜 약자에게 더 가혹한가 개정판)"), "재난 불평등");
	assert.equal(spineTitle("(주)한국"), "(주)한국");
	const size = { width: 142, height: 210, thickness: 30, estimated: false };
	const long = "나는 무엇을 위해 살아왔는가 그리고 어떻게";
	assert.ok(letterSize(long, size) * long.length <= 210 * 0.75);
	assert.equal(letterSize("숨", size), 15);
});

test("a book taken from a shelf reads back as the same book", async () => {
	const { noteFromBook } = await import("../core/note.ts");
	const book = bookFromNote({ ...note, title: 'He said "yes": 1' }, "", "")!;
	const text = noteFromBook(book, "구요한");
	assert.match(text, /^---\ntitle: "He said 'yes': 1"\n/);
	assert.match(text, /author:\n  - "\[\[파커 J\. 파머\]\]"\n  - "\[\[김종훈\]\]"/);
	assert.match(text, /recommended_by: "\[\[구요한\]\]"/);
	assert.match(text, /bookThickness: 21\n/);
});

test("one keyword spelled two ways becomes one", () => {
	const out = unifyWords([make("a", { keywords: ["하나님 나라"], tags: ["하나님나라", "톰라이트"] }), make("b", { keywords: ["하나님 나라", "톰 라이트"] })]);
	assert.deepEqual(out[0]!.tags, ["하나님 나라", "톰 라이트"]);
	assert.deepEqual(bookFromNote({ tags: ["📚Books 국내도서 인문", "Book", "None", "뇌과학"] }, "", "x")!.tags, ["뇌과학"]);
});
