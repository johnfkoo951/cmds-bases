/** One book as the shelf knows it. Everything a shelf shows or publishes is in here. */
export interface Book {
	/** ISBN-13 when there is one, otherwise "x-" and a hash of title and author. */
	key: string;
	isbn?: string;
	title: string;
	subtitle?: string;
	authors: string[];
	publisher?: string;
	/** YYYY-MM-DD, YYYY-MM or YYYY. */
	published?: string;
	cover?: string;
	spine?: string;
	/** Where the spine sits in its picture, as fractions [x, y, width, height]. Only for pictures with margins. */
	spineBox?: [number, number, number, number];
	/** Width over height of the spine picture. Read from the picture wherever the book is drawn, never published. */
	pictureRatio?: number;
	source?: string;
	/** Millimetres. Missing means unknown, never zero. */
	width?: number;
	height?: number;
	thickness?: number;
	/** Grams. */
	weight?: number;
	pages?: number;
	binding?: string;
	/** Bookstore category path without the store root: ["종교", "기독교(개신교)", "신앙생활"]. */
	topics: string[];
	keywords: string[];
	tags: string[];
	recommendedBy: string[];
	status?: ReadingStatus;
	/** 1 to 5. */
	rating?: number;
	/** The owner's own words about the book. */
	note?: string;
	/** Summary lines written by an AI model when the page was clipped. */
	summary?: string[];
	/** Spine colour taken from the cover, for books without a spine photo. */
	color?: string;
	added?: string;
	completed?: string;
}

export type ReadingStatus = "unread" | "reading" | "completed";

export const STATUS_LABEL: Record<ReadingStatus, string> = {
	unread: "읽을 책",
	reading: "읽는 중",
	completed: "읽은 책",
};

/** The file a shelf is exported to, and the body of a publish request. */
export interface ShelfFile {
	format: "cmds-shelf";
	version: 1;
	books: Book[];
}
