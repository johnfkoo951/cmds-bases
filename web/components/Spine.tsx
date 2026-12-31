"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Book } from "../../core/types.ts";
import { needsTrim, sizedImage, spineTitle } from "../../core/geometry.ts";
import { measures } from "../lib/measures.ts";

/** The server usually knows the proportions of the photo already. If not, they come from the photo once it is here. */
export function useShape(book: Book): [Book, (img: HTMLImageElement) => void] {
	const [ratio, setRatio] = useState<number>();
	const onShape = useCallback((img: HTMLImageElement) => { if (img.naturalHeight > 0) setRatio(img.naturalWidth / img.naturalHeight); }, []);
	return [useMemo(() => (book.pictureRatio || !ratio ? book : { ...book, pictureRatio: ratio }), [book, ratio]), onShape];
}

export function SpineFace({ book, big = false, onShape }: { book: Book; big?: boolean; onShape?: (img: HTMLImageElement) => void }) {
	const [broken, setBroken] = useState(false);
	const img = useRef<HTMLImageElement>(null);
	// A picture can arrive or fail before React is listening.
	useEffect(() => { if (!img.current?.complete) return; if (img.current.naturalWidth === 0) setBroken(true); else onShape?.(img.current); }, [onShape]);
	if (book.spine && !broken) {
		if (!needsTrim(book.spine)) {
			const large = sizedImage(book.spine, "XL")!, small = sizedImage(book.spine, "L")!;
			// eslint-disable-next-line @next/next/no-img-element
			return <img ref={img} src={big ? large : small} srcSet={big ? undefined : `${small} 1x, ${large} 2x`} alt="" loading={big ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" draggable={false} onLoad={(e) => onShape?.(e.currentTarget)} onError={() => setBroken(true)} />;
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

export const Slot = memo(function Slot({ book: given, out, href }: { book: Book; out?: boolean; href: string }) {
	const [book, onShape] = useShape(given);
	const label = [book.title, book.authors[0]].filter(Boolean).join(", ");
	return (
		<a className={out ? "cbs-slot is-out" : "cbs-slot"} style={measures(book)} href={href} data-key={book.key} aria-label={label} title={label}>
			<span className="cbs-spine"><SpineFace book={book} onShape={onShape} /></span>
			<span className="cbs-board" />
		</a>
	);
});

export function Rest() {
	return <span className="cbs-slot cbs-rest"><span className="cbs-board" /></span>;
}
