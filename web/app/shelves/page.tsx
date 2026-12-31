import Link from "next/link";
import type { CSSProperties } from "react";
import { Rest, SpineFace } from "../../components/Spine.tsx";
import { measures } from "../../lib/measures.ts";
import { rpc } from "../../lib/server.ts";
import type { ShelfCard } from "../../lib/types.ts";
import { nameOf } from "../../lib/types.ts";
import { withShapes } from "../../lib/spines.ts";
import { GUIDE } from "../../lib/site.ts";

export const revalidate = 300;
export const metadata = { title: "모든 책장", description: "옵시디언에서 올린 책장들을 한자리에서 봅니다.", alternates: { canonical: "/shelves" } };

export default async function Page() {
	const shelves = await Promise.all((await rpc<ShelfCard[]>("list_shelves")).map(async (s) => ({ ...s, sample: await withShapes(s.sample) })));
	return (
		<main className="shelves">
			<h1>모든 책장</h1>
			<p>옵시디언에서 책장을 올린 사람들입니다. <a href={GUIDE}>내 책장 만드는 법</a></p>
			<ul>{shelves.map((s) => (
				<li key={s.handle}><Link href={`/@${s.handle}`}>
					<span className="who"><b>{nameOf(s)}</b><span>{s.count.toLocaleString("ko-KR")}권</span></span>
					<span className="cbs-shelf" style={{ "--s": 0.62 } as CSSProperties} aria-hidden>{s.sample.map((b) => <span key={b.key} className="cbs-slot" style={measures(b)}><span className="cbs-spine"><SpineFace book={b} /></span><span className="cbs-board" /></span>)}<Rest /></span>
					{s.bio && <span className="bio">{s.bio}</span>}
				</Link></li>
			))}</ul>
			{shelves.length === 0 && <p className="none">아직 올라온 책장이 없습니다.</p>}
		</main>
	);
}
