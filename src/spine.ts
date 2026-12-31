import type { Book } from "../core/types.ts";
import { clothColor, inkFor } from "../core/color.ts";
import { letterSize, needsTrim, sizedImage, spineSize, spineTitle, thicknessByPhoto } from "../core/geometry.ts";

export function measure(el: HTMLElement, book: Book): void {
	const size = spineSize(book);
	const color = book.color ?? clothColor(book.key);
	el.setCssProps({ "--w": String(size.width), "--h": String(size.height), "--t": String(size.thickness), "--c": color, "--ink": inkFor(color), "--fs": String(letterSize(spineTitle(book.title), size)) });
}

/** The spine itself: the photo when there is one, otherwise the title lettered on cover-coloured cloth. */
export function drawSpine(parent: HTMLElement, book: Book, big = false): void {
	const letter = () => {
		const box = parent.createSpan({ cls: "cbs-lettering" });
		box.createSpan({ cls: "cbs-title", text: spineTitle(book.title) });
		if (book.authors[0]) box.createSpan({ cls: "cbs-by", text: book.authors[0] });
	};
	if (!book.spine) return letter();
	if (needsTrim(book.spine)) {
		if (!book.spineBox) return letter();
		const [x, y, w, h] = book.spineBox;
		parent.createSpan({ cls: "cbs-photo" }).setCssStyles({
			backgroundImage: `url("${encodeURI(book.spine)}")`,
			backgroundSize: `${100 / w}% ${100 / h}%`,
			backgroundPosition: `${w < 1 ? (x / (1 - w)) * 100 : 0}% ${h < 1 ? (y / (1 - h)) * 100 : 0}%`,
		});
		return;
	}
	const img = parent.createEl("img", { attr: { src: sizedImage(book.spine, big ? "XL" : "L")!, alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer", draggable: "false" } });
	if (!big) img.srcset = `${sizedImage(book.spine, "L")} 1x, ${sizedImage(book.spine, "XL")} 2x`;
	img.addEventListener("error", () => { img.remove(); letter(); }, { once: true });
}

export function drawBook(parent: HTMLElement, book: Book): HTMLElement {
	const el = parent.createDiv({ cls: "cbs-book" });
	measure(el, book);
	const front = el.createDiv({ cls: "cbs-face cbs-front" });
	const plainCover = () => {
		const box = front.createDiv({ cls: "cbs-cover-text" });
		box.createEl("b", { text: book.title });
		box.createSpan({ text: book.authors.join(", ") });
	};
	if (book.cover) {
		const img = front.createEl("img", { attr: { src: sizedImage(book.cover, "XL")!, alt: "", referrerpolicy: "no-referrer", draggable: "false" } });
		img.addEventListener("error", () => { img.remove(); plainCover(); }, { once: true });
	} else plainCover();
	drawSpine(el.createDiv({ cls: "cbs-face cbs-left" }), book, true);
	for (const side of ["back", "right", "top", "bottom"]) el.createDiv({ cls: `cbs-face cbs-${side}` });
	for (const [side, mm] of [["w", book.width], ["h", book.height], ["t", book.thickness && (thicknessByPhoto(book) ?? book.thickness)]] as const) if (mm) el.createDiv({ cls: `cbs-dim cbs-dim-${side}`, text: String(mm) });
	return el;
}

/** Drag to turn the book. Returns nothing: listeners live and die with the element. */
export function letTurn(el: HTMLElement, turn = 34, tilt = 0): void {
	const set = () => el.setCssProps({ "--turn": `${turn}deg`, "--tilt": `${tilt}deg` });
	let from: { x: number; y: number; turn: number; tilt: number } | null = null;
	el.addEventListener("pointerdown", (e) => {
		from = { x: e.clientX, y: e.clientY, turn, tilt };
		el.setPointerCapture(e.pointerId);
		el.addClass("is-held");
	});
	el.addEventListener("pointermove", (e) => {
		if (!from) return;
		turn = from.turn + (e.clientX - from.x) * 0.5;
		tilt = Math.max(-35, Math.min(35, from.tilt - (e.clientY - from.y) * 0.3));
		set();
	});
	const drop = () => { from = null; el.removeClass("is-held"); };
	el.addEventListener("pointerup", drop);
	el.addEventListener("pointercancel", drop);
}
