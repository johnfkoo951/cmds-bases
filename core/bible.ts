/** The 66 books, and how to find the chapters a note is about in its tags, links and properties. */
export type Section = "law" | "history" | "poetry" | "prophets" | "gospels" | "letters" | "revelation";

export interface BibleBook {
	/** English name without spaces: "1Samuel", "SongofSongs". */
	id: string;
	en: string;
	ko: string;
	chapters: number;
	section: Section;
	testament: "old" | "new";
}

export const SECTION_LABEL: Record<"en" | "ko", Record<Section, string>> = {
	en: { law: "Law", history: "History", poetry: "Poetry", prophets: "Prophets", gospels: "Gospels and Acts", letters: "Letters", revelation: "Revelation" },
	ko: { law: "오경", history: "역사서", poetry: "시가서", prophets: "예언서", gospels: "복음서와 행전", letters: "서신서", revelation: "계시록" },
};

// English name | Korean name | chapters | other names, English and Korean.
const TABLE: Record<Section, string> = {
	law: "Genesis|창세기|50|Gen,Gn,창;Exodus|출애굽기|40|Exod,Exo,Ex,출;Leviticus|레위기|27|Lev,Lv,레;Numbers|민수기|36|Num,Nm,민;Deuteronomy|신명기|34|Deut,Deu,Dt,신",
	history: "Joshua|여호수아|24|Josh,Jos,수;Judges|사사기|21|Judg,Jdg,삿;Ruth|룻기|4|Rut,룻;1 Samuel|사무엘상|31|1Sam,1Sa,삼상;2 Samuel|사무엘하|24|2Sam,2Sa,삼하;1 Kings|열왕기상|22|1Kgs,1Ki,왕상;2 Kings|열왕기하|25|2Kgs,2Ki,왕하;1 Chronicles|역대상|29|1Chr,1Ch,역대기상,대상;2 Chronicles|역대하|36|2Chr,2Ch,역대기하,대하;Ezra|에스라|10|Ezr,스;Nehemiah|느헤미야|13|Neh,느;Esther|에스더|10|Esth,Est,에",
	poetry: "Job|욥기|42|욥;Psalms|시편|150|Psalm,Psa,Ps,시;Proverbs|잠언|31|Prov,Pro,Prv,잠;Ecclesiastes|전도서|12|Eccl,Ecc,전;Song of Songs|아가|8|SongofSolomon,Song,Sng,SoS,아",
	prophets: "Isaiah|이사야|66|Isa,사;Jeremiah|예레미야|52|Jer,렘;Lamentations|예레미야애가|5|Lam,애가,애;Ezekiel|에스겔|48|Ezek,Ezk,Eze,겔;Daniel|다니엘|12|Dan,단;Hosea|호세아|14|Hos,호;Joel|요엘|3|Jol,욜;Amos|아모스|9|Amo,암;Obadiah|오바댜|1|Obad,Oba,옵;Jonah|요나|4|Jon,욘;Micah|미가|7|Mic,미;Nahum|나훔|3|Nah,Nam,나;Habakkuk|하박국|3|Hab,합;Zephaniah|스바냐|3|Zeph,Zep,습;Haggai|학개|2|Hag,학;Zechariah|스가랴|14|Zech,Zec,슥;Malachi|말라기|4|Mal,말",
	gospels: "Matthew|마태복음|28|Matt,Mat,Mt,마;Mark|마가복음|16|Mrk,Mk,막;Luke|누가복음|24|Luk,Lk,눅;John|요한복음|21|Jhn,Jn,요;Acts|사도행전|28|Act,행",
	letters: "Romans|로마서|16|Rom,롬;1 Corinthians|고린도전서|16|1Cor,1Co,고전;2 Corinthians|고린도후서|13|2Cor,2Co,고후;Galatians|갈라디아서|6|Gal,갈;Ephesians|에베소서|6|Eph,엡;Philippians|빌립보서|4|Phil,Php,빌;Colossians|골로새서|4|Col,골;1 Thessalonians|데살로니가전서|5|1Thess,1Th,살전;2 Thessalonians|데살로니가후서|3|2Thess,2Th,살후;1 Timothy|디모데전서|6|1Tim,1Ti,딤전;2 Timothy|디모데후서|4|2Tim,2Ti,딤후;Titus|디도서|3|Tit,딛;Philemon|빌레몬서|1|Phlm,Phm,몬;Hebrews|히브리서|13|Heb,히;James|야고보서|5|Jas,약;1 Peter|베드로전서|5|1Pet,1Pe,벧전;2 Peter|베드로후서|3|2Pet,2Pe,벧후;1 John|요한일서|5|1Jn,요일;2 John|요한이서|1|2Jn,요이;3 John|요한삼서|1|3Jn,요삼;Jude|유다서|1|Jud,유",
	revelation: "Revelation|요한계시록|22|Rev,계시록,계",
};

const NAMES = new Map<string, BibleBook>();
const plain = (name: string) => name.normalize("NFC").replace(/[\s_.-]/g, "").toLowerCase();

export const BIBLE: readonly BibleBook[] = (Object.entries(TABLE) as [Section, string][]).flatMap(([section, rows]) => rows.split(";").map((row) => {
	const [en = "", ko = "", chapters, others = ""] = row.split("|");
	const book: BibleBook = { id: en.replace(/ /g, ""), en, ko, chapters: Number(chapters), section, testament: ["gospels", "letters", "revelation"].includes(section) ? "new" : "old" };
	for (const name of [en, ko, ...others.split(",")]) NAMES.set(plain(name), book);
	return book;
}));

/** A chapter, or the whole book when the note names no chapter. */
export interface Passage { book: BibleBook; chapter: number | null }

const LAST_VERSE = 176;
const named = (name: string): BibleBook | undefined => NAMES.get(plain(name));
const passage = (book: BibleBook, chapter: number): Passage | null => (chapter >= 1 && chapter <= book.chapters ? { book, chapter } : null);

/** "John3", "John/3", "bible/John_3", "요한복음3장", or "John" alone. The leading # is optional. */
export function fromTag(tag: string): Passage | null {
	const parts = tag.replace(/^#/, "").split("/");
	const end = parts.pop() ?? "";
	// "John/3": the number is a level of its own.
	const text = /^\d{1,3}$/.test(end) && parts.length ? `${parts.pop()}${end}` : end;
	const m = /^((?:[123][ _-]?)?\p{L}[\p{L} _-]*?)[ _-]?(\d{1,3})?(?:장|편)?$/u.exec(text.normalize("NFC"));
	const book = m?.[1] && named(m[1]);
	if (!book) return null;
	return m[2] ? passage(book, Number(m[2])) : isFullName(m[1]!, book) ? { book, chapter: null } : null;
}

/** "John 3", "Bible/John/John-03", "요한복음 3장", with or without "#16" after it. */
export function fromLink(target: string): Passage | null {
	const name = target.split("#")[0]!.split("/").pop()!.replace(/\.md$/, "");
	return fromTag(name.trim());
}

// A bare "Job" or "수" is more often a word than a book, so only whole names count without a chapter.
const WORDS = new Set(["job", "acts", "mark", "numbers", "judges", "kings", "james", "john", "ruth", "daniel", "joel", "amos", "micah", "titus", "jude", "에스더", "다니엘", "룻기", "아가"]);
function isFullName(name: string, book: BibleBook): boolean { return [plain(book.en), plain(book.ko)].includes(plain(name)) && !WORDS.has(plain(name)); }

/** Passages written out in a property: "Luke 1:46-56", "창세기 1-3장", "요 3:16; 롬 8". */
export function fromText(text: string): Passage[] {
	const found: Passage[] = [];
	for (const m of text.normalize("NFC").matchAll(/((?:[123] ?)?\p{L}[\p{L}.]*(?: of \p{L}+)?) ?(\d{1,3})(?:(?:장|편)? ?[:：] ?(\d{1,3})[\d,–~-]*|(?:장|편)?(?: ?[–~-] ?(\d{1,3})(?![\d:])(?:장|편)?)?)/gu)) {
		const book = named(m[1]!);
		if (!book || (m[3] && Number(m[3]) > LAST_VERSE)) continue;
		const first = Number(m[2]), last = m[4] ? Math.min(Number(m[4]), book.chapters) : first;
		for (let n = first; n <= last; n++) { const p = passage(book, n); if (p) found.push(p); }
	}
	return found;
}

/** Each chapter once, however many ways the note names it. */
export function unique(passages: (Passage | null)[]): Passage[] {
	const seen = new Map<string, Passage>();
	for (const p of passages) if (p) seen.set(`${p.book.id} ${p.chapter ?? 0}`, p);
	return [...seen.values()];
}
