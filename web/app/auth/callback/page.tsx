"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { safeNext } from "../../../components/Login.tsx";
import { call, supabase } from "../../../lib/client.ts";
import type { Profile } from "../../../lib/types.ts";

export default function Page() {
	const [failed, setFailed] = useState(false);
	const once = useRef(false);
	useEffect(() => {
		if (once.current) return;
		once.current = true;
		const params = new URLSearchParams(location.search);
		const next = safeNext(params.get("next"));
		void (async () => {
			const { error } = await supabase.auth.exchangeCodeForSession(params.get("code") ?? "");
			if (error) { setFailed(true); return; }
			const me = await call<Profile>("my_profile").catch(() => null);
			location.replace(me && !me.name ? "/me" : next);
		})();
	}, []);
	return <main className="narrow"><h1>로그인</h1>{failed ? <p>로그인 링크가 오래되었거나 다른 브라우저에서 열렸습니다. <Link href="/login">다시 로그인</Link></p> : <p className="quiet">확인하는 중</p>}</main>;
}
