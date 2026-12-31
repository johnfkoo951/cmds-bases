import { BasesView, Keymap, Menu, Modal, TFile } from "obsidian";
import type { App, BasesAllOptions, BasesEntry, BasesPropertyId, QueryController } from "obsidian";
import type CmdsBookshelf from "./main.ts";
import type { Book } from "../core/types.ts";
import { STATUS_LABEL } from "../core/types.ts";
import { sizeText, spineSize, thicknessByPhoto } from "../core/geometry.ts";
import { shelfOrder } from "../core/shelf.ts";
import { drawBook, drawSpine, letTurn, measure } from "./spine.ts";
import { t } from "./i18n.ts";

export const VIEW_TYPE = "cmds-bookshelf";

export function viewOptions(): BasesAllOptions[] {
	return [
		{ type: "slider", key: "scale", displayName: t.scale, min: 0.5, max: 3.8, step: 0.1, default: 1 },
		{ type: "toggle", key: "photosOnly", displayName: t.photosOnly, default: false },
	];
}

interface Placed { book: Book; file: TFile; entry: BasesEntry }

export class ShelfView extends BasesView {
	readonly type = VIEW_TYPE;
	private root: HTMLElement;
	private placed = new Map<string, Placed>();

	constructor(controller: QueryController, parent: HTMLElement, private plugin: CmdsBookshelf) {
		super(controller);
		this.root = parent.createDiv({ cls: "cbs-view" });
		this.registerDomEvent(this.root, "click", (e) => this.onPick(e));
		this.registerDomEvent(this.root, "auxclick", (e) => { if (e.button === 1) this.onPick(e); });
		this.registerDomEvent(this.root, "contextmenu", (e) => this.onMenu(e));
		this.registerDomEvent(this.root, "keydown", (e) => this.onKey(e));
		this.registerDomEvent(this.root, "mouseover", (e) => this.onHover(e));
	}

	onload(): void {
		this.plugin.shelves.add(this);
		this.register(() => this.plugin.shelves.delete(this));
	}

	/** The notes behind this view, in shelf order. */
	files(): TFile[] { return this.data.data.map((entry) => entry.file); }

	isActive(): boolean { return this.root.closest(".workspace-leaf.mod-active") !== null && this.isOnScreen(); }
	isOnScreen(): boolean { return this.root.isShown(); }

	onDataUpdated(): void {
		const scroller = this.root.parentElement;
		const top = scroller?.scrollTop ?? 0;
		this.root.empty();
		this.placed.clear();
		const scale = Number(this.config.get("scale")) || 1;
		const photosOnly = this.config.get("photosOnly") === true;
		const sorted = this.config.getSort().length > 0;
		let shown = 0;
		const groups = this.root.createDiv({ cls: "cbs-groups" });
		for (const group of this.data.groupedData) {
			let books = group.entries
				.map((entry) => ({ entry, file: entry.file, book: this.plugin.bookOf(entry.file) }))
				.filter((p): p is Placed => p.book !== null && (!photosOnly || !!p.book.spine));
			if (!books.length) continue;
			if (!sorted) books = books.sort((a, b) => shelfOrder(a.book, b.book));
			shown += books.length;
			const section = groups.createDiv({ cls: "cbs-group" });
			const sum = books.reduce((mm, p) => mm + spineSize(p.book).thickness, 0);
			section.setCssProps({ "--s": String(scale), "--sum": String(sum), "--n": String(books.length + 1) });
			if (group.hasKey()) {
				const head = section.createDiv({ cls: "cbs-group-name" });
				group.key!.renderTo(head.createSpan(), this.app.renderContext);
				head.createSpan({ cls: "cbs-count", text: String(books.length) });
			}
			const shelf = section.createDiv({ cls: "cbs-shelf" });
			for (const p of books) this.place(shelf, p);
			shelf.createDiv({ cls: "cbs-slot cbs-rest" }).createSpan({ cls: "cbs-board" });
		}
		if (!shown) this.root.createDiv({ cls: "cbs-empty", text: t.empty });
		if (scroller) scroller.scrollTop = top;
	}

	private place(shelf: HTMLElement, p: Placed): void {
		const label = [p.book.title, p.book.authors[0]].filter(Boolean).join(", ");
		const slot = shelf.createDiv({ cls: "cbs-slot", attr: { role: "button", tabindex: "0", "data-path": p.file.path, "aria-label": label, "data-tooltip-delay": "300" } });
		measure(slot, p.book);
		drawSpine(slot.createSpan({ cls: "cbs-spine" }), p.book);
		slot.createSpan({ cls: "cbs-board" });
		this.placed.set(p.file.path, p);
	}

	private at(e: Event): { slot: HTMLElement; p: Placed } | null {
		const slot = (e.target as HTMLElement).closest<HTMLElement>(".cbs-slot[data-path]");
		const p = slot && this.placed.get(slot.dataset.path!);
		return slot && p ? { slot, p } : null;
	}

	private onPick(e: MouseEvent): void {
		const hit = this.at(e);
		if (!hit) return;
		const where = Keymap.isModEvent(e);
		if (where || e.button === 1) void this.app.workspace.getLeaf(where || "tab").openFile(hit.p.file);
		else new BookModal(this.app, hit.p, this.config.getOrder(), (id) => this.config.getDisplayName(id), hit.slot).open();
	}

	private onMenu(e: MouseEvent): void {
		const hit = this.at(e);
		if (!hit) return;
		e.preventDefault();
		const menu = new Menu();
		this.app.workspace.trigger("file-menu", menu, hit.p.file, "bases");
		menu.showAtMouseEvent(e);
	}

	private onHover(e: MouseEvent): void {
		const hit = this.at(e);
		if (hit) this.app.workspace.trigger("hover-link", { event: e, source: "bases", hoverParent: this, targetEl: hit.slot, linktext: hit.p.file.path });
	}

	private onKey(e: KeyboardEvent): void {
		const hit = this.at(e);
		if (!hit || e.isComposing) return;
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			hit.slot.click();
			return;
		}
		const slots = [...this.root.querySelectorAll<HTMLElement>(".cbs-slot[data-path]")];
		const next = neighbour(slots, hit.slot, e.key);
		if (next) { e.preventDefault(); next.focus(); }
	}
}

/** Left and right walk the shelf; up and down go to the book nearest above or below. */
export function neighbour(slots: HTMLElement[], from: HTMLElement, key: string): HTMLElement | undefined {
	const at = slots.indexOf(from);
	if (key === "ArrowRight") return slots[at + 1];
	if (key === "ArrowLeft") return slots[at - 1];
	if (key === "Home") return slots[0];
	if (key === "End") return slots[slots.length - 1];
	if (key !== "ArrowUp" && key !== "ArrowDown") return undefined;
	const here = from.getBoundingClientRect();
	const x = here.left + here.width / 2;
	const boxes = slots.map((el) => ({ el, box: el.getBoundingClientRect() }));
	const beyond = boxes.filter(({ box }) => (key === "ArrowDown" ? box.bottom > here.bottom + 4 : box.bottom < here.bottom - 4));
	if (!beyond.length) return undefined;
	const row = key === "ArrowDown" ? Math.min(...beyond.map((b) => b.box.bottom)) : Math.max(...beyond.map((b) => b.box.bottom));
	const distance = (b: DOMRect) => Math.abs(b.left + b.width / 2 - x);
	return beyond.filter(({ box }) => Math.abs(box.bottom - row) < 4).sort((a, b) => distance(a.box) - distance(b.box))[0]?.el;
}

/** The book pulled off the shelf: it starts showing its spine and turns to its cover. */
class BookModal extends Modal {
	constructor(app: App, private p: Placed, private order: BasesPropertyId[], private nameOf: (id: BasesPropertyId) => string, private slot: HTMLElement) {
		super(app);
	}

	onOpen(): void {
		const { book, file, entry } = this.p;
		this.slot.addClass("is-out");
		this.modalEl.addClass("cbs-modal");
		const stage = this.contentEl.createDiv({ cls: "cbs-stage" });
		const size = spineSize(book);
		stage.setCssProps({ "--s": String(Math.min(1.7, 380 / size.height, 260 / size.width)) });
		const el = drawBook(stage, book);
		el.setCssProps({ "--turn": "90deg" });
		window.setTimeout(() => el.setCssProps({ "--turn": "34deg" }), 60);
		letTurn(el);

		const info = this.contentEl.createDiv({ cls: "cbs-info" });
		info.createEl("h2", { text: book.title });
		if (book.subtitle) info.createEl("p", { cls: "cbs-sub", text: book.subtitle });
		info.createEl("p", { cls: "cbs-line", text: [book.authors.join(", "), book.publisher, book.published].filter(Boolean).join(" | ") });
		const facts = info.createEl("dl");
		const row = (name: string) => { facts.createEl("dt", { text: name }); return facts.createEl("dd"); };
		if (sizeText(book)) row(t.size).setText(sizeText(book) + (size.estimated ? ` (${t.estimated})` : "") + (thicknessByPhoto(book) ? ` (${t.byPhoto(thicknessByPhoto(book)!)})` : ""));
		const skip = new Set(["file.name", "note.title", "note.author", "note.subtitle", "note.cover_url", "note.spine_url", "note.bookWidth", "note.bookHeight", "note.bookThickness", "note.bookWeight"]);
		for (const id of this.order) {
			if (skip.has(id)) continue;
			const value = entry.getValue(id);
			if (!value || !value.isTruthy()) continue;
			if (id === "note.status" && book.status) row(this.nameOf(id)).setText(STATUS_LABEL[book.status]);
			else value.renderTo(row(this.nameOf(id)), this.app.renderContext);
		}
		if (book.note) info.createEl("blockquote", { text: book.note });
		const buttons = info.createDiv({ cls: "cbs-buttons" });
		const open = buttons.createEl("button", { cls: "mod-cta", text: t.openNote });
		open.addEventListener("click", (e) => { this.close(); void this.app.workspace.getLeaf(Keymap.isModEvent(e) || "tab").openFile(file); });
		if (book.source) buttons.createEl("a", { cls: "cbs-store", text: t.openStore, href: book.source });
		open.focus();
	}

	onClose(): void {
		this.slot.removeClass("is-out");
		if (this.slot.isConnected) this.slot.focus();
		this.contentEl.empty();
	}
}
