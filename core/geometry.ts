import type { Book } from "./types.ts";

export interface SpineSize {
	width: number;
	height: number;
	thickness: number;
	/** True when any of the three had to be guessed. */
	estimated: boolean;
}

const TYPICAL = { width: 142, height: 210, thickness: 20 };

/**
 * Thickness from page count, fitted on the spine photos of 197 Korean books (2026-12-31).
 * It is off by 2.2 mm on average and 17 mm at worst, so anything better always wins and
 * the result is marked as estimated.
 */
export function thicknessFromPages(pages: number, binding?: string): number {
	const [base, perPage] = binding === "양장" ? [3.5, 0.0565] : [2.9, 0.0449];
	return Math.round(Math.min(90, Math.max(5, base + perPage * pages)));
}

/**
 * Thickness as the spine photo shows it. Bookstores round the thickness they list, two in three times to a
 * multiple of 5, and a photo stretched to a wrong thickness has wrong lettering. The photo is drawn as it is.
 */
export function photoThickness(book: Book): number | undefined {
	if (!book.spine || !book.pictureRatio) return undefined;
	const [, , w, h] = book.spineBox ?? [0, 0, 1, 1];
	const ratio = (book.pictureRatio * w) / h;
	// Outside this range the picture is not a spine: a cover, or a blank.
	return ratio > 0.012 && ratio < 0.6 ? Math.round(ratio * (book.height ?? TYPICAL.height) * 10) / 10 : undefined;
}

/** The photo's thickness in whole millimetres, when it plainly disagrees with the listed one. */
export function thicknessByPhoto(book: Book): number | undefined {
	const photo = photoThickness(book);
	return photo && book.thickness && Math.abs(photo - book.thickness) > Math.max(1.5, book.thickness * 0.1) ? Math.round(photo) : undefined;
}

export function spineSize(book: Book): SpineSize {
	const photo = photoThickness(book);
	const estimated = !(book.width && book.height && (book.thickness || photo));
	return {
		width: book.width ?? TYPICAL.width,
		height: book.height ?? TYPICAL.height,
		thickness: photo ?? book.thickness ?? (book.pages ? thicknessFromPages(book.pages, book.binding) : TYPICAL.thickness),
		estimated,
	};
}

export function sizeText(book: Book): string {
	const size = [book.width, book.height, book.thickness].filter(Boolean).join(" × ");
	return [size && `${size} mm`, book.weight && `${book.weight.toLocaleString("ko-KR")} g`].filter(Boolean).join(", ");
}

/** Yes24 serves every picture in several sizes under the same address. */
export function sizedImage(url: string | undefined, size: "M" | "L" | "XL"): string | undefined {
	if (!url) return undefined;
	const yes24 = /^(https:\/\/image\.yes24\.com\/goods\/\d+(?:\/SIDE|\/BACK)?)\/\w+$/i.exec(url);
	return yes24 ? `${yes24[1]}/${size}` : url;
}

/** Spine pictures from Kyobo are a narrow band on white, so they need trimming first. */
export function needsTrim(url: string | undefined): boolean {
	return !!url && !/^https:\/\/image\.yes24\.com\//i.test(url);
}

/** The title as it would be printed on a spine: without the series note or the subtitle after a colon. */
export function spineTitle(title: string): string {
	const short = title.replace(/\s*[([（].*$/, "").split(/\s*[:：]\s/)[0]!.trim();
	return short.length >= 2 ? short : title;
}

/** Lettering size in millimetres: as large as the spine is wide, but small enough for the whole title to fit. */
export function letterSize(title: string, size: SpineSize): number {
	let length = 0;
	for (const ch of title) length += /[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u4e00-\u9fff\uac00-\ud7a3]/.test(ch) ? 1 : 0.56;
	const fits = (size.height * 0.5) / Math.max(length, 1);
	return Math.round(Math.max(4, Math.min(15, size.thickness * 0.52, fits)) * 10) / 10;
}

/** Pixel size of a JPEG or PNG, from the first few kilobytes of the file. */
export function pictureShape(file: Uint8Array): { width: number; height: number } | null {
	const two = (at: number) => (file[at]! << 8) | file[at + 1]!;
	if (file.length > 24 && two(0) === 0x8950) return { width: two(18), height: two(22) };
	if (two(0) !== 0xffd8) return null;
	for (let at = 2; at + 9 < file.length;) {
		const mark = file[at + 1]!;
		if (file[at] !== 0xff || mark === 0xff) { at++; continue; }
		if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return two(at + 5) && two(at + 7) ? { width: two(at + 7), height: two(at + 5) } : null;
		at += mark >= 0xd0 && mark <= 0xd9 ? 2 : 2 + two(at + 2);
	}
	return null;
}
