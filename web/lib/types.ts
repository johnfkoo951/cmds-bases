import type { Book } from "../../core/types.ts";

export interface Owner { handle: string; name: string; bio: string; updatedAt: string | null }
export interface Shelf { owner: Owner; books: Book[] }
export interface ShelfCard extends Owner { count: number; sample: Book[] }
export interface Holder { handle: string; name: string; rating?: number; status?: Book["status"]; note?: string; recommendedBy?: string[] }
export interface BookPage { book: Book; shelves: Holder[]; stars: { average: number | null; count: number } }
export interface Comment { id: number; parent: number | null; body: string; stars: number | null; at: string; hidden: boolean; handle: string; name: string; mine: boolean }
export interface Profile { handle: string; name: string; bio: string; isAdmin: boolean; blocked: boolean; updatedAt: string | null; count: number; keys: { id: number; name: string; createdAt: string; lastUsedAt: string | null }[] }
export interface Report { id: number; key: string; body: string; hidden: boolean; name: string; handle: string; count: number; reasons: string[] | null }

/** Lists the database leaves out when empty. */
export function whole(book: Book): Book {
	return { ...book, authors: book.authors ?? [], topics: book.topics ?? [], keywords: book.keywords ?? [], tags: book.tags ?? [], recommendedBy: book.recommendedBy ?? [] };
}
export const nameOf = (who: { name: string; handle: string }) => who.name || `@${who.handle}`;
