"use client";
import { memo, useEffect, useRef, useState } from "react";
import type { Book } from "../../core/types.ts";
import { needsTrim, sizedImage, spineTitle } from "../../core/geometry.ts";
import { measures } from "../lib/measures.ts";

export function SpineFace({ book, big = false }: { book: Book; big?: boolean }) {
	const [broken, setBroken] = useState(false);
	const img = useRef<HTMLImageElement>(null);
	// A picture can fail before React is listening.
	useEffect(() => { if (img.current?.complete && img.current.naturalWidth === 0) setBroken(true); }, []);
	if (book.spine && !broken) {
		if (!needsTrim(book.spine)) {
			const large = sizedImage(book.spine, "XL")!, small = sizedImage(book.spine, "L")!;
			// eslint-disable-next-line @next/next/no-img-element
			return <img ref={img} src={big ? large : small} srcSet={big ? undefined : `${small} 1x, ${large} 2x`} alt="" loading={big ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" draggable={false} onError={() => setBroken(true)} />;
		}
		if (book.spineBox) {
			const [x, y, w, h] = book.spineBox;
			return <span className="cbs-photo" style={{ backgroundImage: `url("${encodeURI(book.spine)}")`, backgroundSize: `${100 / w}% ${100 / h}%`, backgroundPosition: `${w < 1 ? (x / (1 - w)) * 100 : 0}% ${h < 1 ? (y / (1 - h)) * 100 : 0}%` }} />;
		}
	}
	return (
		<span className="cbs-lettering">
			<span className="cbs-title">{spineTitle(book.title)}</span>
			{book.authors[0] && <span className="cbs-by">{book.authors[0]}</span>}
		</span>
	);
}

export const Slot = memo(function Slot({ book, out, href }: { book: Book; out?: boolean; href: string }) {
	const label = [book.title, book.authors[0]].filter(Boolean).join(", ");
	return (
		<a className={out ? "cbs-slot is-out" : "cbs-slot"} style={measures(book)} href={href} data-key={book.key} aria-label={label} title={label}>
			<span className="cbs-spine"><SpineFace book={book} /></span>
			<span className="cbs-board" />
		</a>
	);
});

export function Rest() {
	return <span className="cbs-slot cbs-rest"><span className="cbs-board" /></span>;
}
