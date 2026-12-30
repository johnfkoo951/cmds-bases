import type { CSSProperties } from "react";
import type { Book } from "../../core/types.ts";
import { clothColor, inkFor, isColor } from "../../core/color.ts";
import { letterSize, spineSize, spineTitle } from "../../core/geometry.ts";

/** The numbers spine.css draws a book from. */
export function measures(book: Book): CSSProperties {
	const size = spineSize(book);
	const color = isColor(book.color) ? book.color : clothColor(book.key);
	return { "--w": size.width, "--h": size.height, "--t": size.thickness, "--c": color, "--ink": inkFor(color), "--fs": letterSize(spineTitle(book.title), size) } as CSSProperties;
}
