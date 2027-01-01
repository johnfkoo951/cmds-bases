"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent as ReactKey, MouseEvent as ReactMouse } from "react";
import type { Book } from "../../core/types.ts";
import { spineSize } from "../../core/geometry.ts";
import { EMPTY_QUERY, FACETS, FACET_LABEL, SORTS, SORT_LABEL, arrange, facetCounts, fold, queryFromParams, queryToParams } from "../../core/shelf.ts";
import type { Facet, ShelfQuery, Sort } from "../../core/shelf.ts";
import type { ColorFamily } from "../../core/color.ts";
import type { Owner } from "../lib/types.ts";
import { composing } from "../lib/ime.ts";
import { nameOf } from "../lib/types.ts";
import { BookDialog } from "./BookDialog.tsx";
import { Rest, Slot } from "./Spine.tsx";

const DOT: Record<ColorFamily, string> = {
	빨강: "#dc3030", 주황: "#ee7a2c", 노랑: "#f3cf33", 초록: "#3f9a50", 청록: "#23929a", 파랑: "#2f66c0", 보라: "#7a52b8",
	분홍: "#e87ba6", 갈색: "#8a5a38", 베이지: "#e9d7b8", 흰색: "#ffffff", 회색: "#9a9c9b", 검정: "#1c1c1c",
};
const SIZES = { min: 0.6, max: 3.8, start: 1 };

export function ShelfApp({ owner, books }: { owner: Owner; books: Book[] }) {
	const [query, setQuery] = useState<ShelfQuery>(EMPTY_QUERY);
	const [open, setOpen] = useState<string | null>(null);
	const [panel, setPanel] = useState<Facet | null>(null);
	const [size, setSize] = useState(SIZES.start);
	const [help, setHelp] = useState(false);
	const search = useRef<HTMLInputElement>(null);
	const wall = useRef<HTMLDivElement>(null);
	const ready = useRef(false);

	const readAddress = useCallback(() => {
		const params = new URLSearchParams(location.search);
		setQuery(queryFromParams(params));
		setOpen(params.get("book"));
	}, []);

	useEffect(() => {
		readAddress();
		const saved = Number(window.localStorage.getItem("shelf-size"));
		if (saved >= SIZES.min && saved <= SIZES.max) setSize(saved);
		ready.current = true;
		addEventListener("popstate", readAddress);
		return () => removeEventListener("popstate", readAddress);
	}, [readAddress]);

	const address = useCallback((q: ShelfQuery, book: string | null) => {
		const params = queryToParams(q);
		if (book) params.set("book", book);
		const text = params.toString();
		return location.pathname + (text ? `?${text}` : "");
	}, []);

	const change = useCallback((next: Partial<ShelfQuery>) => {
		setQuery((q) => {
			const merged = { ...q, ...next };
			if (ready.current) queueMicrotask(() => history.replaceState(null, "", address(merged, null)));
			return merged;
		});
	}, [address]);

	const toggle = useCallback((facet: Facet, value: string) => {
		setQuery((q) => {
			const have = q.filters[facet] ?? [];
			const values = have.includes(value) ? have.filter((v) => v !== value) : [...have, value];
			const filters = { ...q.filters, [facet]: values };
			if (!values.length) delete filters[facet];
			const merged = { ...q, filters };
			queueMicrotask(() => history.replaceState(null, "", address(merged, null)));
			return merged;
		});
	}, [address]);

	const show = useCallback((key: string) => { history.pushState({ book: true }, "", address(query, key)); setOpen(key); }, [address, query]);
	const close = useCallback(() => {
		if ((history.state as { book?: boolean } | null)?.book) history.back(); else { history.replaceState(null, "", address(query, null)); setOpen(null); }
	}, [address, query]);

	// However a book is put back (Esc, the button, the browser's back), the hand returns to its place on the shelf.
	const last = useRef<string | null>(null);
	useEffect(() => {
		if (!open && last.current) wall.current?.querySelector<HTMLElement>(`[data-key="${last.current}"]`)?.focus({ preventScroll: true });
		last.current = open;
	}, [open]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (composing(e) || e.altKey) return;
			const typing = (e.target as HTMLElement).closest("input, textarea, select, [contenteditable]");
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); search.current?.focus(); return; }
			if (e.metaKey || e.ctrlKey || typing || open) return;
			if (e.key === "/") { e.preventDefault(); search.current?.focus(); }
			else if (e.key === "?") setHelp((h) => !h);
			else if (e.key === "Escape") { setHelp(false); setPanel(null); }
			else if (/^[0-9]$/.test(e.key)) { const f = FACETS[(Number(e.key) + 9) % 10]; if (f) setPanel((p) => (p === f ? null : f)); }
		};
		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, [open]);

	const groups = useMemo(() => arrange(books, query), [books, query]);
	const found = useMemo(() => new Set(groups.flatMap((g) => g.books.map((b) => b.key))).size, [groups]);
	const picked = FACETS.flatMap((f) => (query.filters[f] ?? []).map((value) => ({ facet: f, value })));
	const opened = open ? books.find((b) => b.key === open) : undefined;

	const onPick = (e: ReactMouse) => {
		const slot = (e.target as HTMLElement).closest<HTMLElement>("[data-key]");
		if (!slot || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
		e.preventDefault();
		show(slot.dataset.key!);
	};
	const onWalk = (e: ReactKey) => {
		const slots = [...(wall.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])];
		const next = neighbour(slots, document.activeElement as HTMLElement, e.key);
		if (next) { e.preventDefault(); next.focus(); }
	};

	return (
		<main className="shelf-page">
			<div className="title">
				<h1>{owner.name ? `${owner.name}의 책장` : `@${owner.handle}의 책장`}</h1>
				{owner.bio && <p>{owner.bio}</p>}
			</div>
			<div className="tools">
				<label className="find">
					<span className="hide">책장에서 찾기</span>
					<input ref={search} type="search" value={query.text} placeholder="제목, 저자, 키워드 찾기" enterKeyHint="search"
						onChange={(e) => change({ text: e.target.value })}
						onCompositionEnd={(e) => change({ text: e.currentTarget.value })}
						onKeyDown={(e) => {
							if (composing(e.nativeEvent)) return;
							if (e.key === "Escape") { change({ text: "" }); e.currentTarget.blur(); }
							if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); wall.current?.querySelector<HTMLElement>("[data-key]")?.focus(); }
						}} />
					<kbd>/</kbd>
				</label>
				<label>꽂는 순서
					<select value={query.sort} onChange={(e) => change({ sort: e.target.value as Sort })}>{SORTS.map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}</select>
				</label>
				<label>칸 나누기
					<select value={query.group} onChange={(e) => change({ group: e.target.value as Facet | "" })}>
						<option value="">나누지 않기</option>
						{FACETS.filter((f) => f !== "keyword").map((f) => <option key={f} value={f}>{FACET_LABEL[f]}별</option>)}
					</select>
				</label>
				<label className="size">책 크기
					<input type="range" min={SIZES.min} max={SIZES.max} step={0.1} value={size} onChange={(e) => { const v = Number(e.target.value); setSize(v); window.localStorage.setItem("shelf-size", String(v)); }}
						aria-valuetext={size >= 3.7 ? "실물에 가까운 크기" : `실물의 약 ${Math.round((size / 3.78) * 100)}퍼센트`} />
				</label>
			</div>
			<div className="facets" role="group" aria-label="거르기">
				{FACETS.map((f, i) => (
					<button key={f} type="button" aria-expanded={panel === f} aria-controls="facet-panel" onClick={() => setPanel(panel === f ? null : f)}>
						{FACET_LABEL[f]}{query.filters[f]?.length ? <b>{query.filters[f].length}</b> : <kbd>{(i + 1) % 10}</kbd>}
					</button>
				))}
			</div>
			{panel && <FacetPanel key={panel} facet={panel} books={books} query={query} toggle={toggle} />}
			<div className="state">
				<span aria-live="polite">{found === books.length ? `${books.length}권` : `${books.length}권 가운데 ${found}권`}</span>
				{picked.map(({ facet, value }) => (
					<button key={facet + value} type="button" className="picked" onClick={() => toggle(facet, value)} aria-label={`${FACET_LABEL[facet]} ${value} 빼기`}>{value}<span aria-hidden>×</span></button>
				))}
				{(picked.length > 0 || query.text) && <button type="button" className="plain" onClick={() => change({ filters: {}, text: "" })}>모두 지우기</button>}
			</div>
			<div ref={wall} className="cbs-groups" style={{ "--s": size } as CSSProperties} onClick={onPick} onKeyDown={onWalk}>
				{groups.map((g) => (
					<section key={g.name} className="cbs-group" style={{ "--sum": g.books.reduce((mm, b) => mm + spineSize(b).thickness, 0), "--n": g.books.length + 1 } as CSSProperties}>
						{g.name && <h2 className="cbs-group-name">{g.name}<span>{g.books.length}</span></h2>}
						<div className="cbs-shelf">
							{g.books.map((b) => <Slot key={b.key} book={b} out={b.key === open} href={`/b/${b.key}`} />)}
							<Rest />
						</div>
					</section>
				))}
			</div>
			{books.length > 0 && found === 0 && <p className="none">맞는 책이 없습니다. 거르기를 하나 빼 보세요.</p>}
			{books.length === 0 && <p className="none">아직 올린 책이 없습니다.</p>}
			<p className="foot-note">책은 실제 크기의 비율로 그렸고, 두께는 책등 사진의 비율을 따릅니다. 책등 사진이 없는 책은 표지 색으로 만들었습니다. <button type="button" className="plain" onClick={() => setHelp(true)}>단축키 <kbd>?</kbd></button> <a href={`/@${owner.handle}/shelf.json`}>책장 파일 받기</a></p>
			{help && <Help close={() => setHelp(false)} />}
			{opened && <BookDialog key={opened.key} book={opened} owner={owner} close={close} pick={(facet, value) => { setOpen(null); change({ filters: { [facet]: [value] }, text: "" }); }} />}
			<noscript><p>자바스크립트를 켜면 책을 거르고 꺼내 볼 수 있습니다. 책을 누르면 그 책의 페이지로 갑니다.</p></noscript>
			<span className="hide">{nameOf(owner)}</span>
		</main>
	);
}

function FacetPanel({ facet, books, query, toggle }: { facet: Facet; books: Book[]; query: ShelfQuery; toggle: (f: Facet, v: string) => void }) {
	const [text, setText] = useState("");
	const rows = useMemo(() => facetCounts(books, query, facet), [books, query, facet]);
	const have = query.filters[facet] ?? [];
	const match = text.trim() ? rows.filter((r) => fold(r.value).includes(fold(text))) : rows;
	const shown = match.slice(0, 60);
	return (
		<div className="panel" id="facet-panel">
			{rows.length > 24 && <input type="search" value={text} placeholder={`${FACET_LABEL[facet]} 찾기`} aria-label={`${FACET_LABEL[facet]} 찾기`} onChange={(e) => setText(e.target.value)} onCompositionEnd={(e) => setText(e.currentTarget.value)} />}
			<div className="values">
				{shown.map((r) => <button key={r.value} type="button" aria-pressed={have.includes(r.value)} onClick={() => toggle(facet, r.value)}>{facet === "color" && <i className="dot" style={{ background: DOT[r.value as ColorFamily] }} aria-hidden />}{r.value}<span>{r.count}</span></button>)}
			</div>
			{match.length > shown.length && <p>{match.length - shown.length}개가 더 있습니다. 위 칸에 적어 찾아보세요.</p>}
			{rows.length === 0 && <p>이 책장에는 {FACET_LABEL[facet]} 정보가 없습니다.</p>}
		</div>
	);
}

function Help({ close }: { close: () => void }) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => { ref.current?.showModal(); }, []);
	return (
		<dialog ref={ref} className="help" onClose={close} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
			<h2>단축키</h2>
			<dl>
				<dt><kbd>/</kbd> <kbd>⌘K</kbd></dt><dd>찾기</dd>
				<dt><kbd>1</kbd>에서 <kbd>9</kbd>, <kbd>0</kbd></dt><dd>거르기 칸 열고 닫기</dd>
				<dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>책 사이를 옮겨 다니기, 꺼낸 책 돌리기</dd>
				<dt><kbd>Enter</kbd></dt><dd>책 꺼내기</dd>
				<dt><kbd>Esc</kbd></dt><dd>다시 꽂기, 닫기</dd>
			</dl>
			<form method="dialog"><button className="main">닫기</button></form>
		</dialog>
	);
}

function neighbour(slots: HTMLElement[], from: HTMLElement, key: string): HTMLElement | undefined {
	const at = slots.indexOf(from);
	if (at < 0) return undefined;
	if (key === "ArrowRight") return slots[at + 1];
	if (key === "ArrowLeft") return slots[at - 1];
	if (key === "Home") return slots[0];
	if (key === "End") return slots.at(-1);
	if (key !== "ArrowUp" && key !== "ArrowDown") return undefined;
	const here = from.getBoundingClientRect(), x = here.left + here.width / 2;
	const boxes = slots.map((el) => ({ el, box: el.getBoundingClientRect() }));
	const beyond = boxes.filter(({ box }) => (key === "ArrowDown" ? box.bottom > here.bottom + 4 : box.bottom < here.bottom - 4));
	if (!beyond.length) return undefined;
	const row = key === "ArrowDown" ? Math.min(...beyond.map((b) => b.box.bottom)) : Math.max(...beyond.map((b) => b.box.bottom));
	const far = (b: DOMRect) => Math.abs(b.left + b.width / 2 - x);
	return beyond.filter(({ box }) => Math.abs(box.bottom - row) < 4).sort((a, b) => far(a.box) - far(b.box))[0]?.el;
}
