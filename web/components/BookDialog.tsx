"use client";
import { useEffect, useRef, useState } from "react";
import type { Book } from "../../core/types.ts";
import type { Facet } from "../../core/shelf.ts";
import { call } from "../lib/client.ts";
import type { BookPage, Owner } from "../lib/types.ts";
import { whole } from "../lib/types.ts";
import { Book3D } from "./Book3D.tsx";
import { BookFacts } from "./BookFacts.tsx";
import { Comments } from "./Comments.tsx";

export function BookDialog({ book, owner, close, pick }: { book: Book; owner: Owner; close: () => void; pick: (facet: Facet, value: string) => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	const [page, setPage] = useState<BookPage | null>(null);
	useEffect(() => {
		ref.current?.showModal();
		document.documentElement.classList.add("held");
		void call<BookPage | null>("get_book", { p_key: book.key }).then(setPage, () => undefined);
		return () => document.documentElement.classList.remove("held");
	}, [book.key]);
	const full = page ? { ...book, summary: whole(page.book).summary } : book;
	return (
		<dialog ref={ref} className="book" aria-label={book.title} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === ref.current) close(); }}>
			<button type="button" className="shut" onClick={close} aria-label="책 다시 꽂기">닫기 <kbd>Esc</kbd></button>
			<div className="spread">
				<Book3D book={book} />
				<BookFacts book={full} owner={owner} page={page} pick={pick} />
			</div>
			<Comments bookKey={book.key} />
		</dialog>
	);
}
