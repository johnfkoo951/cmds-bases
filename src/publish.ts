import { Modal, Notice, Setting, requestUrl } from "obsidian";
import type { TFile } from "obsidian";
import type CmdsBookshelf from "./main.ts";
import type { Book, ShelfFile } from "../core/types.ts";
import { mergeBooks, readSummary, unifyWords } from "../core/extract.ts";
import { needsTrim } from "../core/geometry.ts";
import { t } from "./i18n.ts";

const CHUNK = 100;

/** Notes → books ready to leave the vault. Private notes and whatever the settings hold back are dropped here. */
export async function collect(plugin: CmdsBookshelf, files: TFile[]): Promise<{ books: Book[]; merged: number }> {
	const { app, settings, pictures } = plugin;
	const books: Book[] = [];
	for (const file of files) {
		const props = app.metadataCache.getFileCache(file)?.frontmatter;
		if (!props || props.private === true) continue;
		const book = plugin.bookOf(file);
		if (!book) continue;
		if (settings.publishSummary) {
			const summary = readSummary(await app.vault.cachedRead(file));
			if (summary.length) book.summary = summary;
		}
		if (!settings.publishRecommenders) book.recommendedBy = [];
		books.push(book);
	}
	const shelf = unifyWords(mergeBooks(books));
	await Promise.all(shelf.map(async (book) => {
		if (book.spine && needsTrim(book.spine)) { await pictures.learnBox(book.spine); book.spineBox = pictures.box(book.spine); }
		if (book.cover) { await pictures.learnColor(book.cover); book.color = pictures.color(book.cover); }
	}));
	return { books: shelf, merged: books.length - shelf.length };
}

export function shelfFile(books: Book[]): ShelfFile {
	return { format: "cmds-shelf", version: 1, books };
}

export class PublishModal extends Modal {
	private replace = true;

	constructor(private plugin: CmdsBookshelf, private files: TFile[]) { super(plugin.app); }

	onOpen(): void { void this.fill(); }
	onClose(): void { this.contentEl.empty(); }

	private async fill(): Promise<void> {
		const { settings } = this.plugin;
		this.setTitle(t.sendTitle);
		const wait = this.contentEl.createEl("p", { text: t.reading });
		const { books, merged } = await collect(this.plugin, this.files);
		wait.setText(t.sendLead(books.length, settings.server.replace(/^https?:\/\//, "")));
		if (merged) this.contentEl.createEl("p", { cls: "setting-item-description", text: t.merged(merged) });
		const what = this.contentEl.createEl("ul", { cls: "cbs-what" });
		what.createEl("li", { text: t.sendYes });
		what.createEl("li", { text: t.sendRec + (settings.publishRecommenders ? t.on : t.off) });
		what.createEl("li", { text: t.sendSum + (settings.publishSummary ? t.on : t.off) });
		what.createEl("li", { text: t.sendNo });
		new Setting(this.contentEl).setName(t.replace).setDesc(t.replaceDesc).addToggle((c) => c.setValue(this.replace).onChange((v) => { this.replace = v; }));
		new Setting(this.contentEl).addButton((b) => b.setButtonText(t.send).setCta().setDisabled(!books.length).onClick(async () => {
			b.setDisabled(true).setButtonText(t.sending);
			try {
				await send(this.plugin, books, this.replace);
				new Notice(t.sent(books.length));
				this.close();
			} catch (e) {
				new Notice(t.failed(e instanceof Error ? e.message : String(e)), 10000);
				b.setDisabled(false).setButtonText(t.send);
			}
		}));
	}
}

async function send(plugin: CmdsBookshelf, books: Book[], replace: boolean): Promise<void> {
	const token = plugin.token();
	if (!token) throw new Error(t.noToken);
	// The full list of keys goes with the last part, so nothing is removed until every book has arrived.
	for (let at = 0; at < books.length; at += CHUNK) {
		const last = at + CHUNK >= books.length;
		const answer = await requestUrl({
			url: `${plugin.settings.server.replace(/\/+$/, "")}/api/publish`,
			method: "POST",
			contentType: "application/json",
			headers: { Authorization: `Bearer ${token}` },
			body: JSON.stringify({ ...shelfFile(books.slice(at, at + CHUNK)), keep: last && replace ? books.map((b) => b.key) : undefined }),
			throw: false,
		});
		if (answer.status >= 400) {
			let why = `HTTP ${answer.status}`;
			try { why = (answer.json as { error?: string }).error ?? why; } catch { /* the answer was not JSON */ }
			throw new Error(why);
		}
	}
}
