"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call, day, useSession, why } from "../lib/client.ts";
import { composing } from "../lib/ime.ts";
import type { Comment, Profile } from "../lib/types.ts";
import { nameOf } from "../lib/types.ts";
import { starText } from "./BookFacts.tsx";

export function Comments({ bookKey }: { bookKey: string }) {
	const session = useSession();
	const [list, setList] = useState<Comment[] | null>(null);
	const [me, setMe] = useState<Profile | null>(null);
	const [error, setError] = useState("");
	const [replyTo, setReplyTo] = useState<number | null>(null);
	const load = useCallback(() => call<Comment[]>("get_comments", { p_key: bookKey }).then(setList, (e) => { setList([]); setError(why(e)); }), [bookKey]);
	useEffect(() => { if (session !== undefined) void load(); }, [load, session]);
	useEffect(() => { if (session) void call<Profile>("my_profile").then(setMe, () => undefined); else setMe(null); }, [session]);
	const act = (job: Promise<unknown>) => { setError(""); void job.then(load, (e) => setError(why(e))); };

	const one = (c: Comment) => (
		<article key={c.id} className={c.hidden ? "comment is-hidden" : "comment"}>
			<header><Link href={`/@${c.handle}`}>{nameOf(c)}</Link>{c.stars && <span aria-label={`별 ${c.stars}개`}>{starText(c.stars)}</span>}<time dateTime={c.at}>{day(c.at)}</time>{c.hidden && <em>신고로 가려짐</em>}</header>
			<p>{c.body}</p>
			{session && <footer>
				{!c.parent && !c.hidden && <button type="button" className="plain" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>답글</button>}
				{(c.mine || me?.isAdmin) && <Sure ask="지우기" sure="정말 지우기" go={() => act(call("delete_comment", { p_id: c.id }))} />}
				{!c.mine && <Sure ask="신고" sure="신고하기" done="신고했습니다" go={() => act(call("report_comment", { p_id: c.id }))} />}
				{me?.isAdmin && c.hidden && <button type="button" className="plain" onClick={() => act(call("review_comment", { p_id: c.id, p_hidden: false }))}>다시 보이기</button>}
			</footer>}
		</article>
	);
	const tops = list?.filter((c) => !c.parent) ?? [];
	return (
		<section className="comments" aria-label="의견">
			<h3>의견{tops.length > 0 && <span>{list!.length}</span>}</h3>
			{session === null && <p className="invite"><Link href={`/login?next=${encodeURIComponent(`/b/${bookKey}`)}`}>로그인</Link>하면 이 책에 대한 생각을 남길 수 있습니다.</p>}
			{session && me && !me.name && <p className="invite">의견을 쓰려면 <Link href="/me">내 페이지</Link>에서 이름을 먼저 정해 주세요.</p>}
			{session && me?.name && <Write bookKey={bookKey} onDone={load} />}
			{error && <p className="error" role="alert">{error}</p>}
			{list && !tops.length && <p className="quiet">아직 의견이 없습니다.</p>}
			{tops.map((c) => (
				<div key={c.id} className="thread">
					{one(c)}
					{list!.filter((r) => r.parent === c.id).map(one)}
					{replyTo === c.id && me?.name && <Write bookKey={bookKey} parent={c.id} onDone={() => { setReplyTo(null); return load(); }} />}
				</div>
			))}
		</section>
	);
}

function Write({ bookKey, parent, onDone }: { bookKey: string; parent?: number; onDone: () => Promise<unknown> }) {
	const [body, setBody] = useState("");
	const [stars, setStars] = useState(0);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const send = async () => {
		if (!body.trim() || busy) return;
		setBusy(true); setError("");
		try {
			await call("add_comment", { p_key: bookKey, p_body: body, p_stars: stars || null, p_parent: parent ?? null });
			setBody(""); setStars(0);
			await onDone();
		} catch (e) { setError(why(e)); }
		setBusy(false);
	};
	return (
		<form className="write" onSubmit={(e) => { e.preventDefault(); void send(); }}>
			<textarea value={body} maxLength={1000} rows={parent ? 2 : 3} autoFocus={!!parent} aria-label={parent ? "답글" : "의견"} placeholder={parent ? "답글을 적어 주세요" : "이 책을 읽고 든 생각을 적어 주세요"}
				onChange={(e) => setBody(e.target.value)}
				onKeyDown={(e) => { if (!composing(e.nativeEvent) && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }} />
			<div>
				{!parent && <fieldset className="stars"><legend className="hide">별점 (주지 않아도 됩니다)</legend>
					{[1, 2, 3, 4, 5].map((n) => <label key={n} className={n <= stars ? "on" : ""}><input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} onClick={() => { if (stars === n) setStars(0); }} /><span className="hide">별 {n}개</span><span aria-hidden>★</span></label>)}
				</fieldset>}
				<small>{body.length > 800 ? `${1000 - body.length}자 남음` : ""}</small>
				<button className="main" disabled={busy || !body.trim()}>{busy ? "올리는 중" : parent ? "답글 쓰기" : "의견 쓰기"}</button>
			</div>
			{error && <p className="error" role="alert">{error}</p>}
		</form>
	);
}

/** A second press on the same spot confirms, so nothing is lost to a slip. */
export function Sure({ ask, sure, done, go }: { ask: string; sure: string; done?: string; go: () => void }) {
	const [step, setStep] = useState(0);
	useEffect(() => { if (step !== 1) return; const id = window.setTimeout(() => setStep(0), 4000); return () => window.clearTimeout(id); }, [step]);
	if (step === 2 && done) return <span className="quiet">{done}</span>;
	return <button type="button" className={step ? "plain danger" : "plain"} onClick={() => { if (!step) setStep(1); else { setStep(done ? 2 : 0); go(); } }}>{step ? sure : ask}</button>;
}
