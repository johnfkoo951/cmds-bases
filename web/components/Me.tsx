"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call, day, supabase, useSession, why } from "../lib/client.ts";
import type { Profile, Report } from "../lib/types.ts";
import { Sure } from "./Comments.tsx";

export function Me() {
	const session = useSession();
	const [me, setMe] = useState<Profile | null>(null);
	const [form, setForm] = useState({ handle: "", name: "", bio: "" });
	const [says, setSays] = useState<{ ok: boolean; text: string } | null>(null);
	const [key, setKey] = useState("");
	const [copied, setCopied] = useState(false);
	const [reports, setReports] = useState<Report[]>([]);
	const load = useCallback(async () => {
		const p = await call<Profile>("my_profile");
		setMe(p);
		if (p.isAdmin) setReports(await call<Report[]>("list_reports"));
		return p;
	}, []);
	useEffect(() => {
		if (session) void load().then((p) => setForm({ handle: p.handle, name: p.name, bio: p.bio }), (e) => setSays({ ok: false, text: why(e) }));
	}, [session, load]);
	const act = (job: () => Promise<unknown>, text: string) => void job().then(load).then(() => setSays({ ok: true, text }), (e) => setSays({ ok: false, text: why(e) }));

	if (session === null) return <main className="narrow"><h1>내 페이지</h1><p><Link href="/login?next=/me">로그인</Link>이 필요합니다.</p></main>;
	if (!me) return <main className="narrow"><h1>내 페이지</h1><p className="quiet">{says?.text ?? "불러오는 중"}</p></main>;
	return (
		<main className="narrow">
			<h1>내 페이지</h1>
			{says && <p className={says.ok ? "invite" : "error"} role="status">{says.text}</p>}
			<section>
				<h2>보이는 이름</h2>
				<form className="stack" onSubmit={(e) => { e.preventDefault(); act(() => call("save_profile", { p_handle: form.handle, p_name: form.name, p_bio: form.bio }), "저장했습니다."); }}>
					<label>이름<input required maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
					<label>책장 주소<span className="at">@<input required minLength={3} maxLength={24} pattern="[a-z0-9][a-z0-9\-]{2,23}" autoCapitalize="none" spellCheck={false} value={form.handle} onChange={(e) => setForm({ ...form, handle: e.target.value.toLowerCase() })} /></span></label>
					<label>책장 소개<input maxLength={200} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></label>
					<button className="main">저장</button>
				</form>
			</section>
			<section>
				<h2>내 책장</h2>
				{me.count > 0
					? <p><Link href={`/@${me.handle}`}>책 {me.count.toLocaleString("ko-KR")}권</Link>이 꽂혀 있습니다.{me.updatedAt && ` ${day(me.updatedAt)}에 올렸습니다.`} <Sure ask="책장 비우기" sure="정말 비우기" go={() => act(() => call("clear_shelf"), "책장을 비웠습니다.")} /></p>
					: <p>아직 비어 있습니다. 옵시디언의 CMDS Bookshelf 플러그인에서 올립니다.</p>}
			</section>
			<section>
				<h2>올리기 열쇠</h2>
				<p>옵시디언에서 책장을 올릴 때 쓰는 열쇠입니다. 열쇠를 가진 사람은 이 책장을 바꿀 수 있으니 다른 사람에게 주지 마세요.</p>
				{key && <div className="key"><p>지금 한 번만 보입니다. 플러그인 설정에 붙여 넣어 주세요.</p><pre>{key}</pre><button type="button" onClick={() => void navigator.clipboard.writeText(key).then(() => setCopied(true))}>{copied ? "복사했습니다" : "복사"}</button></div>}
				<ul className="keys">{me.keys.map((k) => <li key={k.id}><b>{k.name}</b><span>{k.lastUsedAt ? `${day(k.lastUsedAt)}에 마지막으로 씀` : "아직 쓰지 않음"}</span><Sure ask="지우기" sure="정말 지우기" go={() => act(() => call("revoke_publish_key", { p_id: k.id }), "열쇠를 지웠습니다.")} /></li>)}</ul>
				<button type="button" onClick={() => { setCopied(false); act(async () => setKey(await call<string>("create_publish_key", { p_name: `옵시디언 ${me.keys.length + 1}` })), "열쇠를 만들었습니다."); }}>새 열쇠 만들기</button>
			</section>
			{me.isAdmin && <section>
				<h2>신고된 의견</h2>
				{reports.length === 0 ? <p className="quiet">없습니다.</p> : <ul className="keys">{reports.map((r) => <li key={r.id}><b>{r.name}</b><span>{r.body}</span><span>신고 {r.count}건{r.hidden && ", 가려짐"}</span><Link href={`/b/${r.key}`}>책 보기</Link>
					<button type="button" className="plain" onClick={() => act(() => call("review_comment", { p_id: r.id, p_hidden: false }), "그대로 두었습니다.")}>그대로 두기</button>
					<Sure ask="지우기" sure="정말 지우기" go={() => act(() => call("delete_comment", { p_id: r.id }), "지웠습니다.")} /></li>)}</ul>}
			</section>}
			<section>
				<h2>계정</h2>
				<p><button type="button" onClick={() => void supabase.auth.signOut().then(() => { location.href = "/"; })}>로그아웃</button></p>
				<p className="quiet">탈퇴하면 책장, 의견, 열쇠, 이메일이 모두 지워지고 되돌릴 수 없습니다. <Sure ask="탈퇴" sure="모두 지우고 탈퇴하기" go={() => void call("delete_account").then(() => supabase.auth.signOut()).then(() => { location.href = "/"; }, (e) => setSays({ ok: false, text: why(e) }))} /></p>
			</section>
		</main>
	);
}
