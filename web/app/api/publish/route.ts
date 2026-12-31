import { revalidatePath } from "next/cache";
import { rpc } from "../../../lib/server.ts";
import { OWNER } from "../../../lib/site.ts";

const SAYS: Record<string, [number, string]> = {
	bad_key: [401, "올리기 열쇠가 맞지 않습니다. 웹사이트의 내 페이지에서 새로 만들어 주세요."],
	blocked: [403, "이 계정은 책장을 올릴 수 없습니다."],
	bad_shelf: [400, "책장 파일의 모양이 맞지 않습니다."],
	no_room: [507, "지금은 새로 담을 자리가 없습니다. 운영자에게 알려 주세요."],
	shelf_full: [413, "책장에는 3,000권까지 올릴 수 있습니다."],
};

export async function POST(request: Request) {
	const token = /^Bearer (cbs_[0-9a-f]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1];
	if (!token) return Response.json({ error: SAYS.bad_key?.[1] }, { status: 401 });
	const body = (await request.json().catch(() => null)) as { format?: string; version?: number; books?: unknown; keep?: unknown } | null;
	if (body?.format !== "cmds-shelf" || body.version !== 1 || !Array.isArray(body.books)) return Response.json({ error: SAYS.bad_shelf?.[1] }, { status: 400 });
	try {
		const answer = await rpc<{ saved: number; total: number; handle: string }>("publish_books", { p_token: token, p_books: body.books, p_keep: Array.isArray(body.keep) ? body.keep : null });
		revalidatePath(`/@${answer.handle}`);
		revalidatePath("/shelves");
		revalidatePath("/b/[key]", "page");
		if (answer.handle === OWNER) revalidatePath("/");
		return Response.json(answer);
	} catch (e) {
		const [status, error] = SAYS[e instanceof Error ? e.message : ""] ?? [502, "서버에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요."];
		return Response.json({ error }, { status });
	}
}
