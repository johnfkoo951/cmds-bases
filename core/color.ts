/** A spine colour from cover pixels (RGBA): the most common strong colour, paper white and type black counted low. */
export function dominantColor(data: ArrayLike<number>): string {
	const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
	for (let i = 0; i + 3 < data.length; i += 4) {
		const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
		if (data[i + 3]! < 128) continue;
		const max = Math.max(r, g, b), min = Math.min(r, g, b);
		const strength = max === 0 ? 0 : (max - min) / max;
		let weight = 0.25 + strength;
		if (min > 232) weight = 0.05;
		else if (max < 28) weight = 0.15;
		const id = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
		const bucket = buckets.get(id) ?? { n: 0, r: 0, g: 0, b: 0 };
		bucket.n += weight; bucket.r += r * weight; bucket.g += g * weight; bucket.b += b * weight;
		buckets.set(id, bucket);
	}
	let best: { n: number; r: number; g: number; b: number } | undefined;
	for (const bucket of buckets.values()) if (!best || bucket.n > best.n) best = bucket;
	if (!best || best.n === 0) return "#5a6660";
	return hex(best.r / best.n, best.g / best.n, best.b / best.n);
}

function hex(r: number, g: number, b: number): string {
	return "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
}

export function luminance(color: string): number {
	const channel = (at: number) => {
		const c = parseInt(color.slice(at, at + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Whichever of the two inks stands out more against the colour. */
export function inkFor(color: string): "#ffffff" | "#1b1b1b" {
	const l = luminance(color);
	return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance("#1b1b1b") + 0.05) ? "#ffffff" : "#1b1b1b";
}

const CLOTH = ["#134538", "#7e2c4d", "#38433e", "#2f5d7a", "#75604f", "#5a4a78", "#8a4b2d", "#46603a"];

export function isColor(value: unknown): value is string {
	return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

/** A steady cloth colour for a book with no picture at all. */
export function clothColor(key: string): string {
	let h = 0;
	for (const ch of key) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
	return CLOTH[h % CLOTH.length]!;
}
