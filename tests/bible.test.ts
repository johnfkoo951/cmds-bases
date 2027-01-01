import assert from "node:assert/strict";
import { test } from "node:test";
import { BIBLE, fromLink, fromTag, fromText, unique } from "../core/bible.ts";
import type { Passage } from "../core/bible.ts";

const say = (p: Passage | null) => (p ? `${p.book.id} ${p.chapter ?? "-"}` : null);

test("66 books, 1,189 chapters, every name its own", () => {
	assert.equal(BIBLE.length, 66);
	assert.equal(BIBLE.reduce((n, b) => n + b.chapters, 0), 1189);
	assert.equal(BIBLE.filter((b) => b.testament === "old").length, 39);
	for (const b of BIBLE) { assert.equal(say(fromTag(b.id + b.chapters)), `${b.id} ${b.chapters}`); assert.equal(say(fromTag(b.ko + "1")), `${b.id} 1`); assert.equal(say(fromLink(`${b.en} 1`)), `${b.id} 1`); }
});
test("chapters in tags", () => {
	for (const [tag, want] of Object.entries({ "#John3": "John 3", "#1Samuel13": "1Samuel 13", "#Psalm23": "Psalms 23", "#bible/John/3": "John 3", "#John_3": "John 3", "#요한복음3장": "John 3", "#시편23편": "Psalms 23", "#1John2": "1John 2", "#SongofSongs2": "SongofSongs 2", "#Luke": "Luke -" })) assert.equal(say(fromTag(tag)), want, tag);
	for (const tag of ["#John", "#John30", "#John0", "#job", "#AI", "#2026", "#project/12", "#marketing3", "#요한3"]) assert.equal(fromTag(tag), null, tag);
});
test("chapters in links", () => {
	for (const [link, want] of Object.entries({ "John 3": "John 3", "John 3#16": "John 3", "Bible/John/John-03": "John 3", "1 Samuel 13": "1Samuel 13", "누가복음 2장": "Luke 2", "Luke": "Luke -", "Gen-01.md": "Genesis 1" })) assert.equal(say(fromLink(link)), want, link);
	for (const link of ["John Kim", "Mark 2026", "Meeting 3", "John", "2026-01-03"]) assert.equal(fromLink(link), null, link);
});
test("passages written out in a property", () => {
	const all = (t: string) => unique(fromText(t)).map(say).join(", ");
	assert.equal(all("Luke 1:46-56"), "Luke 1");
	assert.equal(all("Genesis 1-3"), "Genesis 1, Genesis 2, Genesis 3");
	assert.equal(all("창세기 1~2장; 요 3:16, 롬 8"), "Genesis 1, Genesis 2, John 3, Romans 8");
	assert.equal(all("1 Corinthians 13:4-7 and Song of Songs 2"), "1Corinthians 13, SongofSongs 2");
	assert.equal(all("John 3:16; John 3:17"), "John 3");
	assert.equal(all("Jude 1 · Psalm 151"), "Jude 1");
	assert.equal(all("오전 3:30에 만남"), "");
});
