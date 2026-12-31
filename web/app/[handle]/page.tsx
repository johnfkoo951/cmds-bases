import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ShelfApp } from "../../components/ShelfApp.tsx";
import { rpc } from "../../lib/server.ts";
import type { Shelf } from "../../lib/types.ts";
import { nameOf } from "../../lib/types.ts";
import { withShapes } from "../../lib/spines.ts";
import { OWNER } from "../../lib/site.ts";

export const revalidate = 300;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ handle: string }> };

const load = cache(async (raw: string) => {
	const handle = decodeURIComponent(raw);
	return handle.startsWith("@") ? rpc<Shelf | null>("get_shelf", { p_handle: handle.slice(1) }) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const shelf = await load((await params).handle);
	if (!shelf) return {};
	return { title: `${nameOf(shelf.owner)}의 책장`, description: shelf.owner.bio || `책 ${shelf.books.length}권이 꽂힌 책장입니다.`, alternates: { canonical: shelf.owner.handle === OWNER ? "/" : `/@${shelf.owner.handle}` } };
}

export default async function Page({ params }: Props) {
	const shelf = await load((await params).handle);
	if (!shelf) notFound();
	return <ShelfApp owner={shelf.owner} books={await withShapes(shelf.books)} />;
}
