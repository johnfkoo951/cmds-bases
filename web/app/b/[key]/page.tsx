import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Book3D } from "../../../components/Book3D.tsx";
import { BookFacts } from "../../../components/BookFacts.tsx";
import { Comments } from "../../../components/Comments.tsx";
import { rpc } from "../../../lib/server.ts";
import type { BookPage } from "../../../lib/types.ts";
import { whole } from "../../../lib/types.ts";
import { withShapes } from "../../../lib/spines.ts";

export const revalidate = 300;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ key: string }> };
const load = cache(async (key: string) => (/^(97[89]\d{10}|x-[a-z0-9]{4,20})$/.test(key) ? rpc<BookPage | null>("get_book", { p_key: key }) : null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const page = await load((await params).key);
	if (!page) return {};
	const book = whole(page.book);
	return { title: [book.title, book.authors[0]].filter(Boolean).join(", "), description: [book.subtitle, book.authors.join(", "), book.publisher].filter(Boolean).join(" | "), alternates: { canonical: `/b/${book.key}` } };
}

export default async function Page({ params }: Props) {
	const page = await load((await params).key);
	if (!page) notFound();
	const [book] = await withShapes([page.book]);
	if (!book) notFound();
	const data = { "@context": "https://schema.org", "@type": "Book", name: book.title, author: book.authors.map((name) => ({ "@type": "Person", name })), isbn: book.isbn, numberOfPages: book.pages, datePublished: book.published, publisher: book.publisher && { "@type": "Organization", name: book.publisher } };
	return (
		<main className="book-page">
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
			<div className="spread"><Book3D book={book} /><BookFacts book={book} page={page} main /></div>
			<Comments bookKey={book.key} />
		</main>
	);
}
