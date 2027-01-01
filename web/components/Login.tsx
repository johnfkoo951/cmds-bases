"use client";
import Link from "next/link";
import { useState } from "react";
import { supabase } from "../lib/client.ts";
import { LOGIN } from "../lib/site.ts";

/** Only paths on this site: "//elsewhere" and "https:" are not ours. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : "/");

export function Login() {
	const [email, setEmail] = useState("");
	const [state, setState] = useState<"" | "busy" | "sent" | "failed">("");
	const back = () => `${location.origin}/auth/callback?next=${encodeURIComponent(safeNext(new URLSearchParams(location.search).get("next")))}`;
	const mail = async () => {
		setState("busy");
		const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
		setState(error ? "failed" : "sent");
	};
	return (
		<main className="narrow">
			<h1>로그인</h1>
			<p>책에 의견을 남기고, 내 책장을 올릴 수 있습니다. 구경하는 데는 로그인이 필요 없습니다.</p>
			{LOGIN.includes("google") && <button type="button" className="main wide" onClick={() => void supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } })}>Google로 계속하기</button>}
			{LOGIN.includes("email") && (state === "sent"
				? <p className="invite" role="status">{email}로 로그인 링크를 보냈습니다. 이 브라우저에서 열어 주세요.</p>
				: <form className="mail" onSubmit={(e) => { e.preventDefault(); void mail(); }}>
					<label>이메일<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
					<button disabled={state === "busy"}>로그인 링크 받기</button>
					{state === "failed" && <p className="error" role="alert">메일을 보내지 못했습니다. 주소를 확인하고 다시 해 주세요.</p>}
				</form>)}
			<p className="quiet">이름과 이메일은 다른 사람에게 보이지 않습니다. 보이는 이름은 로그인한 뒤 직접 정합니다. <Link href="/privacy">개인정보 안내</Link></p>
		</main>
	);
}
