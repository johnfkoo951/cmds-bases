import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Header } from "../components/Header.tsx";
import { SITE } from "../lib/site.ts";
import "../../core/spine.css";
import "./globals.css";

const description = "옵시디언의 책 노트를 실제 책등과 실제 크기로 꽂은 책장입니다. 주제, 키워드, 추천인, 별점으로 찾고 의견을 나눕니다.";

export const metadata: Metadata = {
	metadataBase: new URL(SITE),
	title: { default: "구요한의 책장 | CMDS Bookshelf", template: "%s | CMDS Bookshelf" },
	description,
	openGraph: { type: "website", siteName: "CMDS Bookshelf", locale: "ko_KR", images: [{ url: "/assets/og.png", width: 1200, height: 630, alt: "책등이 꽂힌 책장" }] },
	twitter: { card: "summary_large_image", images: ["/assets/og.png"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfbfa" }, { media: "(prefers-color-scheme: dark)", color: "#0b0f0d" }] };

const THEME = `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="ko" suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: THEME }} />
				<link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
				<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
			</head>
			<body>
				<Header />
				{children}
				<footer className="bottom"><a href="https://cmdspace.work">CMDSPACE</a><a href="https://jisan.cmdspace.work">지산 블로그</a><Link href="/privacy">개인정보 안내</Link></footer>
			</body>
		</html>
	);
}
