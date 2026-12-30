"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "../lib/client.ts";
import { GUIDE } from "../lib/site.ts";

export function Header() {
	const session = useSession();
	const path = usePathname();
	const at = (href: string) => (path === href ? "page" : undefined);
	return (
		<header className="top">
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<Link className="mark" href="/"><img src="/assets/cmds-logo-round.png" width={28} height={28} alt="" />CMDS Bookshelf</Link>
			<nav aria-label="사이트">
				<Link href="/" aria-current={at("/")}>책장</Link>
				<Link href="/shelves" aria-current={at("/shelves")}>모든 책장</Link>
				<a href={GUIDE}>만드는 법</a>
				{session === undefined ? <span className="wait" /> : session
					? <Link href="/me" aria-current={at("/me")}>내 페이지</Link>
					: <Link href={`/login?next=${encodeURIComponent(path)}`} aria-current={at("/login")}>로그인</Link>}
				<button type="button" className="theme" aria-label="밝은 화면과 어두운 화면 바꾸기" onClick={() => {
					const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
					document.documentElement.dataset.theme = next;
					localStorage.setItem("theme", next);
				}}><span className="sun">어둡게</span><span className="moon">밝게</span></button>
			</nav>
		</header>
	);
}
