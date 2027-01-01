import { BasesView, Keymap, Modal, getAllTags } from "obsidian";
import type { App, BasesAllOptions, BasesEntry, CachedMetadata, QueryController, TFile } from "obsidian";
import { BIBLE, SECTION_LABEL, fromLink, fromTag, fromText, unique } from "../core/bible.ts";
import type { BibleBook, Passage } from "../core/bible.ts";
import { neighbour } from "./view.ts";
import { lang, t } from "./i18n.ts";

export const BIBLE_VIEW = "cmds-bible-shelf";

export function bibleOptions(): BasesAllOptions[] {
	return [
		{ type: "dropdown", key: "books", displayName: t.bibleBooks, default: "all", options: { all: t.bibleAll, noted: t.bibleNoted, old: t.bibleOld, new: t.bibleNew } },
		{ type: "slider", key: "height", displayName: t.bibleHeight, min: 120, max: 420, step: 20, default: 220 },
		{ type: "property", key: "passage", displayName: t.biblePassage, placeholder: t.biblePassageHint },
	];
}

const nameOf = (book: BibleBook) => (lang === "ko" ? book.ko : book.en);
const ROWS = 25;
/** How dark a chapter is: one note, two or three, four or more. */
const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n < 4 ? 2 : 3);

/** The notes of one book: under each chapter, and under 0 those that name only the book. */
type Notes = Map<number, TFile[]>;
type Shelf = Map<string, Notes>;

// Obsidian makes a new cache object whenever a note changes, so what was read from the old one can be kept.
const read = new WeakMap<CachedMetadata, Passage[]>();
function passagesOf(app: App, file: TFile): Passage[] {
	const cache = app.metadataCache.getFileCache(file);
	if (!cache) return [];
	let found = read.get(cache);
	if (!found) {
		const links = [...(cache.links ?? []), ...(cache.embeds ?? []), ...(cache.frontmatterLinks ?? [])];
		found = unique([...(getAllTags(cache) ?? []).map(fromTag), ...links.map((l) => fromLink(l.link))]);
		read.set(cache, found);
	}
	return found;
}

export class BibleView extends BasesView {
	readonly type = BIBLE_VIEW;
	private root: HTMLElement;
	private shelves: Shelf[] = [];

	constructor(controller: QueryController, parent: HTMLElement) {
		super(controller);
		this.root = parent.createDiv({ cls: "cbs-view cbb-view" });
		this.registerDomEvent(this.root, "click", (e) => this.onPick(e));
		this.registerDomEvent(this.root, "keydown", (e) => this.onKey(e));
	}

	onDataUpdated(): void {
		const scroller = this.root.parentElement, top = scroller?.scrollTop ?? 0;
		this.root.empty();
		this.shelves = [];
		this.root.setCssProps({ "--bh": `${Number(this.config.get("height")) || 220}px` });
		const grouped = this.data.groupedData;
		for (const group of grouped) {
			const shelf = this.sort(group.entries);
			const notes = new Set([...shelf.values()].flatMap((book) => [...book.values()].flat()));
			if (!notes.size && grouped.length > 1) continue;
			const section = this.root.createEl("section", { cls: "cbb-group" });
			const head = section.createDiv({ cls: "cbb-head" });
			if (group.hasKey()) group.key!.renderTo(head.createSpan({ cls: "cbb-key" }), this.app.renderContext);
			const chapters = [...shelf.values()].reduce((n, book) => n + [...book.keys()].filter((c) => c > 0).length, 0);
			head.createSpan({ cls: "cbs-count", text: notes.size ? t.bibleCount(notes.size, shelf.size, chapters) : t.bibleEmpty });
			this.draw(section, shelf, this.shelves.push(shelf) - 1);
		}
		if (!this.shelves.length) this.root.createDiv({ cls: "cbs-empty", text: t.bibleEmpty });
		if (scroller) scroller.scrollTop = top;
	}

	private sort(entries: BasesEntry[]): Shelf {
		const id = this.config.getAsPropertyId("passage"), shelf: Shelf = new Map();
		for (const entry of entries) {
			const written = id ? entry.getValue(id) : null;
			const all = written?.isTruthy() ? unique([...passagesOf(this.app, entry.file), ...fromText(written.toString())]) : passagesOf(this.app, entry.file);
			for (const { book, chapter } of all) {
				const notes = shelf.get(book.id) ?? shelf.set(book.id, new Map()).get(book.id)!;
				notes.set(chapter ?? 0, [...(notes.get(chapter ?? 0) ?? []), entry.file]);
			}
		}
		return shelf;
	}

	private draw(parent: HTMLElement, shelf: Shelf, index: number): void {
		const show = this.config.get("books");
		const books = BIBLE.filter((b) => (show === "old" || show === "new" ? b.testament === show : show === "noted" ? shelf.has(b.id) : true));
		for (const testament of ["old", "new"] as const) {
			const row = books.filter((b) => b.testament === testament);
			if (!row.length) continue;
			const el = parent.createDiv({ cls: "cbb-row" });
			let section = "";
			for (const book of row) {
				const notes = shelf.get(book.id), columns = Math.ceil(book.chapters / ROWS), noted = notes ? [...notes.keys()].filter((c) => c > 0).length : 0;
				const slot = el.createDiv({ cls: "cbb-slot", attr: { role: "button", tabindex: "0", "data-shelf": String(index), "data-book": book.id, "aria-label": t.bibleSpine(nameOf(book), book.chapters, noted), "data-tooltip-delay": "300" } });
				slot.createSpan({ cls: "cbb-section", text: book.section === section ? "" : SECTION_LABEL[lang][book.section] });
				if (book.section !== section && section) slot.addClass("is-first");
				section = book.section;
				const spine = slot.createSpan({ cls: "cbb-spine" });
				spine.setCssProps({ "--cols": String(columns), "--rows": String(Math.ceil(book.chapters / columns)) });
				for (let c = 1; c <= book.chapters; c++) {
					const files = notes?.get(c), cell = spine.createSpan({ cls: `cbb-ch is-${level(files?.length ?? 0)}` });
					if (files) { cell.dataset.chapter = String(c); cell.setAttribute("aria-label", t.bibleChapter(nameOf(book), c, files.length) + "\n" + files.slice(0, 6).map((f) => f.basename).join("\n")); cell.setAttribute("data-tooltip-delay", "120"); }
				}
				slot.createSpan({ cls: "cbs-board" });
				slot.createSpan({ cls: "cbb-name", text: nameOf(book) });
			}
		}
	}

	private onPick(e: MouseEvent): void {
		const slot = (e.target as HTMLElement).closest<HTMLElement>(".cbb-slot"), shelf = this.shelves[Number(slot?.dataset.shelf)];
		const book = BIBLE.find((b) => b.id === slot?.dataset.book);
		if (!slot || !shelf || !book) return;
		const chapter = Number((e.target as HTMLElement).closest<HTMLElement>(".cbb-ch[data-chapter]")?.dataset.chapter) || null;
		new BookModal(this, book, shelf.get(book.id) ?? new Map<number, TFile[]>(), chapter, slot).open();
	}

	private onKey(e: KeyboardEvent): void {
		const slot = (e.target as HTMLElement).closest<HTMLElement>(".cbb-slot");
		if (!slot || e.isComposing) return;
		if (e.key === "Enter" || e.key === " ") { e.preventDefault(); slot.click(); return; }
		const next = neighbour([...this.root.querySelectorAll<HTMLElement>(".cbb-slot")], slot, e.key);
		if (next) { e.preventDefault(); next.focus(); }
	}
}

/** One book open: every chapter with its number, and the notes of the chosen one. */
class BookModal extends Modal {
	constructor(private view: BibleView, private book: BibleBook, private notes: Notes, private chapter: number | null, private slot: HTMLElement) { super(view.app); }

	onOpen(): void {
		const { book, notes, contentEl } = this;
		this.modalEl.addClass("cbb-modal");
		this.setTitle(nameOf(book));
		const grid = contentEl.createDiv({ cls: "cbb-grid" }), list = contentEl.createDiv({ cls: "cbb-list" });
		const buttons = Array.from({ length: book.chapters }, (_, i) => {
			const n = notes.get(i + 1)?.length ?? 0;
			const b = grid.createEl("button", { cls: `cbb-cell is-${level(n)}`, text: String(i + 1), attr: { "aria-label": t.bibleChapter(nameOf(book), i + 1, n), "data-tooltip-delay": "400" } });
			b.addEventListener("click", () => { this.chapter = this.chapter === i + 1 ? null : i + 1; show(); });
			return b;
		});
		grid.addEventListener("keydown", (e) => { const next = neighbour(buttons, e.target as HTMLElement, e.key); if (next) { e.preventDefault(); next.focus(); } });
		const show = () => {
			const at = this.chapter;
			buttons.forEach((b, i) => { b.toggleClass("is-on", i + 1 === at); b.setAttribute("aria-pressed", String(i + 1 === at)); });
			list.empty();
			const files = at ? notes.get(at) ?? [] : [...new Set([...notes.values()].flat())];
			list.createEl("h3", { text: at ? t.bibleChapter(nameOf(book), at, files.length) : t.bibleBook(files.length) });
			const ul = list.createEl("ul");
			for (const file of [...files].sort((a, b) => b.basename.localeCompare(a.basename))) {
				const a = ul.createEl("li").createEl("a", { cls: "internal-link", text: file.basename, href: file.path });
				a.addEventListener("click", (e) => { e.preventDefault(); this.close(); void this.app.workspace.getLeaf(Keymap.isModEvent(e) || "tab").openFile(file); });
				a.addEventListener("mouseover", (e) => this.app.workspace.trigger("hover-link", { event: e, source: "bases", hoverParent: this.view, targetEl: a, linktext: file.path }));
			}
			if (at) list.createEl("button", { text: t.bibleNew1 }).addEventListener("click", () => {
				this.close();
				void this.view.createFileForView(`${nameOf(book)} ${at}`, (front: Record<string, unknown>) => { const had = front.tags; front.tags = [...(Array.isArray(had) ? (had as unknown[]) : typeof had === "string" ? [had] : []), `${book.id}${at}`]; });
			});
		};
		show();
		// Obsidian moves the focus to the first button once the window is open.
		window.setTimeout(() => buttons[(this.chapter ?? 1) - 1]?.focus(), 0);
	}

	onClose(): void { this.contentEl.empty(); if (this.slot.isConnected) this.slot.focus(); }
}
