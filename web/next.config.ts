import type { NextConfig } from "next";

/** The repository: the website reads ../core. */
const ROOT = import.meta.dirname.replace(/[\\/][^\\/]+$/, "");
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54399";
const dev = process.env.NODE_ENV !== "production";
const pictures = ["image.yes24.com", "contents.kyobobook.co.kr", "image.aladin.co.kr", "shopping-phinf.pstatic.net", "bookthumb-phinf.pstatic.net", "covers.openlibrary.org", "books.google.com"].map((h) => `https://${h}`).join(" ");

const csp = [
	"default-src 'self'",
	`script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
	"style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
	"font-src 'self' https://cdn.jsdelivr.net",
	`img-src 'self' data: ${pictures}`,
	`connect-src 'self' ${supabase}${dev ? " ws:" : ""}`,
	"frame-ancestors 'none'",
	"base-uri 'self'",
	"form-action 'self'",
].join("; ");

const config: NextConfig = {
	turbopack: { root: ROOT },
	outputFileTracingRoot: ROOT,
	poweredByHeader: false,
	env: { BUILD_STAMP: new Date().toISOString() },
	async headers() {
		return [{
			source: "/(.*)",
			headers: [
				{ key: "Content-Security-Policy", value: csp },
				{ key: "X-Content-Type-Options", value: "nosniff" },
				{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
				{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
			],
		}];
	},
};
export default config;
