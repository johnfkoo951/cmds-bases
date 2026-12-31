import { ShelfApp } from "../components/ShelfApp.tsx";
import { rpc } from "../lib/server.ts";
import { OWNER } from "../lib/site.ts";
import type { Shelf } from "../lib/types.ts";
import { withShapes } from "../lib/spines.ts";

export const revalidate = 300;
export const metadata = { alternates: { canonical: "/" } };

export default async function Page() {
	const shelf = await rpc<Shelf | null>("get_shelf", { p_handle: OWNER });
	return <ShelfApp owner={shelf?.owner ?? { handle: OWNER, name: "", bio: "", updatedAt: null }} books={await withShapes(shelf?.books ?? [])} />;
}
