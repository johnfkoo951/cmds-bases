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
 * Thickness from page count, fitted on 260 Korean books whose real thickness is known
 * (2026-12-31). It is off by 3.7 mm on average and 16 mm at worst, so a measured value
 * always wins and the result is marked as estimated.
 */
export function thicknessFromPages(pages: number, binding?: string): number {
	const [base, perPage] = binding === "양장" ? [10.3, 0.043] : [7.6, 0.0457];
	return Math.round(Math.min(90, Math.max(8, base + perPage * pages)));
}

export function spineSize(book: Book): SpineSize {
	const estimated = !(book.width && book.height && book.thickness);
	return {
		width: book.width ?? TYPICAL.width,
		height: book.height ?? TYPICAL.height,
		thickness: book.thickness ?? (book.pages ? thicknessFromPages(book.pages, book.binding) : TYPICAL.thickness),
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
	const fits = (size.height * 0.56) / Math.max(length, 1);
	return Math.round(Math.max(4, Math.min(15, size.thickness * 0.52, fits)) * 10) / 10;
}
