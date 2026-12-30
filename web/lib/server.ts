import "server-only";
import { SUPABASE_KEY, SUPABASE_URL } from "./site.ts";

/** Call a database function from the server as a visitor. */
export async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
	const answer = await fetch(`${SUPABASE_URL}/rest/v1/rpc/bookshelf_${name}`, {
		method: "POST",
		// The build stamp keeps a new deployment from starting with answers cached by the one before.
		headers: { apikey: SUPABASE_KEY, "content-type": "application/json", "x-build": process.env.BUILD_STAMP ?? "" },
		body: JSON.stringify(args),
	});
	const body = (await answer.json().catch(() => null)) as { message?: string } | null;
	if (!answer.ok) throw new Error(body?.message ?? `HTTP ${answer.status}`);
	return body as T;
}
