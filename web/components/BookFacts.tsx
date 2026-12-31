"use client";
import Link from "next/link";
import type { Book } from "../../core/types.ts";
import { STATUS_LABEL } from "../../core/types.ts";
import { sizeText, spineSize, thicknessByPhoto } from "../../core/geometry.ts";
import { addToObsidianUrl } from "../../core/note.ts";
import type { Facet } from "../../core/shelf.ts";
import type { BookPage, Owner } from "../lib/types.ts";
import { nameOf } from "../lib/types.ts";

export const starText = (n: number) => "★".repeat(Math.floor(n)) + (n % 1 ? "½" : "");

/** Everything known about a book. With `owner`, this is their copy; without, the book in general. */
export function BookFacts({ book, owner, page, pick, main = false }: { book: Book; owner?: Owner; page?: BookPage | null; pick?: (facet: Facet, value: string) => void; main?: boolean }) {
	const chips = (facet: Facet, values: string[]) => values.map((v) => pick
		? <button key={v} type="button" className="chip" onClick={() => pick(facet, v)}>{v}</button>
		: <Link key={v} className="chip" href={`/?${facet}=${encodeURIComponent(v)}`}>{v}</Link>);
	const Title = main ? "h1" : "h2";
	const others = page?.shelves.filter((s) => s.handle !== owner?.handle) ?? [];
	const words = [...new Set([...book.keywords, ...book.tags])];
	return (
		<div className="facts">
			<Title>{book.title}</Title>
			{book.subtitle && <p className="sub">{book.subtitle}</p>}
			<p className="by">{book.authors.join(", ")}{book.publisher && <span>{book.publisher}</span>}{book.published && <span>{book.published}</span>}</p>
			{book.note && <blockquote>{book.note}<footer>{owner && nameOf(owner)}</footer></blockquote>}
			<dl>
				{sizeText(book) && <><dt>크기</dt><dd>{sizeText(book)}{spineSize(book).estimated && " (일부는 짐작)"}{thicknessByPhoto(book) && <small className="by-photo">두께는 서점 표기입니다. 책등 사진으로 재면 약 {thicknessByPhoto(book)} mm입니다.</small>}</dd></>}
				{book.pages && <><dt>쪽수</dt><dd>{book.pages.toLocaleString("ko-KR")}쪽{book.binding && `, ${book.binding}`}</dd></>}
				{book.status && <><dt>상태</dt><dd>{STATUS_LABEL[book.status]}</dd></>}
				{book.rating && <><dt>별점</dt><dd aria-label={`5점 만점에 ${book.rating}점`}>{starText(book.rating)}</dd></>}
				{book.recommendedBy.length > 0 && <><dt>추천</dt><dd>{chips("recommender", book.recommendedBy)}</dd></>}
				{book.topics.length > 0 && <><dt>주제</dt><dd>{chips("topic", book.topics.slice(0, 2))}</dd></>}
				{words.length > 0 && <><dt>키워드</dt><dd>{chips("keyword", words)}</dd></>}
				{book.isbn && <><dt>ISBN</dt><dd>{book.isbn}</dd></>}
			</dl>
			{book.summary && book.summary.length > 0 && <section className="summary"><h3>요약 <small>AI가 서점의 책 소개를 읽고 썼습니다</small></h3><ul>{book.summary.map((s) => <li key={s}>{s}</li>)}</ul></section>}
			{others.length > 0 && <section className="others"><h3>이 책을 꽂은 다른 책장</h3><ul>{others.map((s) => <li key={s.handle}><Link href={`/@${s.handle}?book=${book.key}`}>{nameOf(s)}</Link>{s.rating && <span>{starText(s.rating)}</span>}{s.note && <q>{s.note}</q>}</li>)}</ul></section>}
			<div className="acts">
				<a className="main" href={addToObsidianUrl(book, owner?.name ?? "")}>옵시디언에 담기</a>
				{book.source && <a href={book.source} target="_blank" rel="noopener">서점 페이지</a>}
				{!main && <Link href={`/b/${book.key}`}>이 책의 주소</Link>}
			</div>
		</div>
	);
}
