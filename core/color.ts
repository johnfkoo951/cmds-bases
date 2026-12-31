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

/** Colour names in the order they stand on the shelf: round the rainbow, then earth, then paper to ink. */
export const COLOR_FAMILIES = ["빨강", "주황", "노랑", "초록", "청록", "파랑", "보라", "분홍", "갈색", "베이지", "흰색", "회색", "검정"] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

/** OKLCH: lightness 0 to 1, chroma, and hue in degrees. Equal steps look equal, which HSL does not give. */
export function oklch(color: string): { l: number; c: number; h: number } {
	const [r, g, b] = [1, 3, 5].map((at) => {
		const v = parseInt(color.slice(at, at + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const A = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
	const B = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
	return { l: 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}

/** The name a person would give the colour. Greys and browns are settled first: a hue means little without chroma. */
export function colorFamily(color: string): ColorFamily {
	const { l, c, h } = oklch(color);
	const warm = h >= 20 && h < 115, red = h < 35 || h >= 335;
	if (l < 0.2 || (l < 0.23 && c < 0.09) || (l < 0.3 && c < 0.05)) return "검정";
	if (l > 0.95 && c < (warm ? 0.018 : 0.03)) return "흰색";
	if (c < (l > 0.9 ? 0.018 : 0.025)) return l > 0.9 ? "흰색" : l < 0.35 ? "검정" : "회색";
	if (red && l > 0.75 && c >= 0.035) return "분홍";
	if (warm && l > 0.72 && c < (h < 100 ? 0.075 : 0.05)) return "베이지";
	if (h >= 35 && h < 100 && l < 0.68 && c < 0.13) return "갈색";
	if (red && l < 0.68 && c < (h >= 20 && h < 35 ? 0.1 : 0.06)) return "갈색";
	if (h >= 335) return l < 0.5 ? "보라" : "분홍";
	if (h < 12) return "분홍";
	if (h < 38) return "빨강";
	if (h < 75) return "주황";
	if (h < 112 && l > 0.68) return "노랑";
	if (h < 175) return "초록";
	if (h < 220) return "청록";
	if (h < 280) return "파랑";
	return "보라";
}
