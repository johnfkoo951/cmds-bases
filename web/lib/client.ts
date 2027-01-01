"use client";
import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "./site.ts";

export const supabase = createClient(SUPABASE_URL || "http://127.0.0.1", SUPABASE_KEY || "none", { auth: { flowType: "pkce", detectSessionInUrl: false } });

const SAYS: Record<string, string> = {
	login_required: "로그인이 필요합니다.",
	blocked: "이 계정은 글을 쓸 수 없습니다.",
	name_required: "의견을 쓰려면 내 페이지에서 이름을 먼저 정해 주세요.",
	bad_length: "의견은 1자에서 1,000자까지 쓸 수 있습니다.",
	too_fast: "잠시 뒤에 다시 써 주세요. 10분에 다섯 개까지 쓸 수 있습니다.",
	no_such_book: "책장에 없는 책입니다.",
	no_such_comment: "이미 지워진 의견입니다.",
	handle_taken: "이미 쓰고 있는 주소입니다.",
	bad_handle: "주소는 영문 소문자, 숫자, 하이픈으로 3자에서 24자까지입니다.",
	bad_name: "이름은 1자에서 40자까지입니다.",
	too_many_keys: "열쇠는 다섯 개까지 만들 수 있습니다. 안 쓰는 것을 지워 주세요.",
	not_allowed: "권한이 없습니다.",
	owner_cannot_leave: "운영자 계정은 여기서 탈퇴할 수 없습니다.",
	no_room: "지금은 새로 담을 자리가 없습니다. 운영자에게 알려 주세요.",
};

export async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
	const { data, error } = (await supabase.rpc(`bookshelf_${name}`, args)) as { data: T; error: { message: string } | null };
	if (!error) return data;
	const code = Object.keys(SAYS).find((k) => error.message === k);
	throw new Error(code ? SAYS[code] : "연결이 되지 않았습니다. 잠시 뒤에 다시 해 주세요.");
}

/** undefined while it is still being read. */
export function useSession(): Session | null | undefined {
	const [session, set] = useState<Session | null>();
	useEffect(() => {
		void supabase.auth.getSession().then(({ data }) => set(data.session));
		const { data } = supabase.auth.onAuthStateChange((_, s) => set(s));
		return () => data.subscription.unsubscribe();
	}, []);
	return session;
}

export const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const day = (at: string) => new Date(at).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Seoul" });
