import { Notice, Plugin, PluginSettingTab, SecretComponent, Setting, debounce, normalizePath } from "obsidian";
import type { TFile } from "obsidian";
import type { Book } from "../core/types.ts";
import { bookFromNote } from "../core/extract.ts";
import { needsTrim } from "../core/geometry.ts";
import { Pictures } from "./pictures.ts";
import type { PictureFacts } from "./pictures.ts";
import { PublishModal, collect, shelfFile } from "./publish.ts";
import { ShelfView, VIEW_TYPE, viewOptions } from "./view.ts";
import { t } from "./i18n.ts";

interface Settings {
	server: string;
	/** Name of the secret in Obsidian's secret storage, never the key itself. */
	tokenSecret: string;
	publishRecommenders: boolean;
	publishSummary: boolean;
}

const DEFAULTS: Settings = { server: "https://books.cmdspace.work", tokenSecret: "", publishRecommenders: false, publishSummary: true };

export default class CmdsBookshelf extends Plugin {
	settings: Settings = { ...DEFAULTS };
	pictures!: Pictures;
	shelves = new Set<ShelfView>();
	private facts: PictureFacts = { colors: {}, boxes: {}, ratios: {} };

	async onload(): Promise<void> {
		const saved = (await this.loadData()) as { settings?: Partial<Settings>; pictures?: Partial<PictureFacts> } | null;
		this.settings = { ...DEFAULTS, ...saved?.settings };
		this.facts = { colors: { ...saved?.pictures?.colors }, boxes: { ...saved?.pictures?.boxes }, ratios: { ...saved?.pictures?.ratios } };
		const refresh = debounce(() => { for (const shelf of this.shelves) shelf.onDataUpdated(); void this.save(); }, 600, true);
		this.pictures = new Pictures(this.facts, refresh);

		this.registerBasesView(VIEW_TYPE, {
			name: t.viewName,
			icon: "library",
			factory: (controller, parent) => new ShelfView(controller, parent, this),
			options: viewOptions,
		});
		this.addCommand({ id: "publish", name: t.publish, checkCallback: (checking) => this.withShelf(checking, (files) => new PublishModal(this, files).open()) });
		this.addCommand({ id: "export", name: t.export, checkCallback: (checking) => this.withShelf(checking, (files) => void this.export(files)) });
		this.addCommand({ id: "create", name: t.create, callback: () => void this.create() });
		this.addSettingTab(new ShelfSettings(this));
	}

	/** A note as a book, with what is already known about its pictures. Unknown pictures are read in the background. */
	bookOf(file: TFile): Book | null {
		const props = this.app.metadataCache.getFileCache(file)?.frontmatter;
		if (!props) return null;
		const book = bookFromNote(props, "", file.basename);
		if (!book) return null;
		if (book.spine && needsTrim(book.spine)) {
			const box = this.pictures.box(book.spine);
			if (box) book.spineBox = box; else void this.pictures.learnBox(book.spine);
		}
		if (book.spine) {
			const ratio = this.pictures.ratio(book.spine);
			if (ratio) book.pictureRatio = ratio; else void this.pictures.learnRatio(book.spine);
		}
		if (book.cover) {
			const color = this.pictures.color(book.cover);
			if (color) book.color = color; else if (!book.spine) void this.pictures.learnColor(book.cover);
		}
		return book;
	}

	token(): string | null {
		return this.settings.tokenSecret ? this.app.secretStorage.getSecret(this.settings.tokenSecret) : null;
	}

	async save(): Promise<void> { await this.saveData({ settings: this.settings, pictures: this.facts }); }

	private withShelf(checking: boolean, act: (files: TFile[]) => void): boolean {
		// The shelf being looked at, or else one that is on screen.
		const open = [...this.shelves];
		const shelf = open.find((s) => s.isActive()) ?? open.find((s) => s.isOnScreen());
		if (!shelf) return false;
		if (!checking) act(shelf.files());
		return true;
	}

	private async export(files: TFile[]): Promise<void> {
		const { books } = await collect(this, files);
		const url = URL.createObjectURL(new Blob([JSON.stringify(shelfFile(books), null, 1)], { type: "application/json" }));
		const a = createEl("a", { href: url, attr: { download: "bookshelf.json" } });
		a.click();
		window.setTimeout(() => URL.revokeObjectURL(url), 10000);
		new Notice(t.exported);
	}

	private async create(): Promise<void> {
		const text = `filters:\n  or:\n    - '!note.cover_url.isEmpty()'\n    - file.hasTag("book")\n    - file.hasTag("📚Book")\nviews:\n  - type: ${VIEW_TYPE}\n    name: ${t.viewName}\n    order:\n      - status\n      - myRate\n      - category\n      - keywords\n      - recommended_by\n`;
		let path = normalizePath("Bookshelf.base");
		for (let n = 2; this.app.vault.getAbstractFileByPath(path); n++) path = normalizePath(`Bookshelf ${n}.base`);
		const file = await this.app.vault.create(path, text);
		await this.app.workspace.getLeaf("tab").openFile(file);
		new Notice(t.created(path));
	}
}

class ShelfSettings extends PluginSettingTab {
	constructor(private plugin: CmdsBookshelf) { super(plugin.app, plugin); }

	display(): void {
		const { containerEl, plugin } = this;
		const { settings } = plugin;
		containerEl.empty();
		new Setting(containerEl).setName(t.tokenName).setDesc(t.tokenDesc).addComponent((el) =>
			new SecretComponent(this.app, el).setValue(settings.tokenSecret).onChange((v) => { settings.tokenSecret = v ?? ""; void plugin.save(); }));
		new Setting(containerEl).setName(t.recName).setDesc(t.recDesc).addToggle((c) =>
			c.setValue(settings.publishRecommenders).onChange((v) => { settings.publishRecommenders = v; void plugin.save(); }));
		new Setting(containerEl).setName(t.sumName).setDesc(t.sumDesc).addToggle((c) =>
			c.setValue(settings.publishSummary).onChange((v) => { settings.publishSummary = v; void plugin.save(); }));
		new Setting(containerEl).setName(t.serverName).setDesc(t.serverDesc).addText((c) =>
			c.setPlaceholder(DEFAULTS.server).setValue(settings.server).onChange((v) => { settings.server = v.trim() || DEFAULTS.server; void plugin.save(); }));
	}
}
