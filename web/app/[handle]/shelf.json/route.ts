import { rpc } from "../../../lib/server.ts";
import type { Shelf } from "../../../lib/types.ts";

/** A shelf as a file anyone can read into another tool. */
export async function GET(_: Request, { params }: { params: Promise<{ handle: string }> }) {
	const handle = decodeURIComponent((await params).handle);
	const shelf = handle.startsWith("@") ? await rpc<Shelf | null>("get_shelf", { p_handle: handle.slice(1) }) : null;
	if (!shelf) return Response.json({ error: "no such shelf" }, { status: 404 });
	return Response.json({ format: "cmds-shelf", version: 1, books: shelf.books }, { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=300" } });
}
