import { requestUrl } from "obsidian";
import { dominantColor } from "../core/color.ts";
import { pictureShape, sizedImage } from "../core/geometry.ts";

export type Box = [number, number, number, number];
export interface PictureFacts { colors: Record<string, string>; boxes: Record<string, Box>; ratios: Record<string, number> }

/**
 * Facts that need the picture itself: a cover's colour, the proportions of a spine photo, and where
 * the spine sits in a picture with margins. Each picture is read once and the answer is remembered.
 */
export class Pictures {
	private waiting = new Map<string, Promise<void>>();
	private running = 0;
	private queue: (() => void)[] = [];

	constructor(private facts: PictureFacts, private onChange: () => void) {}

	color(url?: string): string | undefined { return url ? this.facts.colors[url] : undefined; }
	box(url?: string): Box | undefined { return url ? this.facts.boxes[url] : undefined; }

	ratio(url?: string): number | undefined { return url ? this.facts.ratios[url] : undefined; }

	async learnRatio(url: string): Promise<void> {
		if (this.facts.ratios[url]) return;
		await this.once("r:" + url, async () => {
			const shape = pictureShape(new Uint8Array((await requestUrl({ url: sizedImage(url, "M")! })).arrayBuffer));
			if (shape) this.facts.ratios[url] = Math.round((shape.width / shape.height) * 1e4) / 1e4;
		});
	}

	async learnColor(url: string): Promise<void> {
		if (this.facts.colors[url]) return;
		await this.once("c:" + url, async () => {
			const { data } = await pixels(sizedImage(url, "M")!, 60);
			this.facts.colors[url] = dominantColor(data);
		});
	}

	async learnBox(url: string): Promise<void> {
		if (this.facts.boxes[url]) return;
		await this.once("b:" + url, async () => {
			this.facts.boxes[url] = findInk(await pixels(url, 400));
		});
	}

	private once(id: string, work: () => Promise<void>): Promise<void> {
		const known = this.waiting.get(id);
		if (known) return known;
		const job = this.slot().then(work).then(() => this.onChange(), () => undefined).finally(() => {
			this.running--;
			this.queue.shift()?.();
		});
		this.waiting.set(id, job);
		return job;
	}

	/** Eight at a time, so a big shelf does not flood the bookstore. */
	private slot(): Promise<void> {
		return new Promise((resolve) => {
			const start = () => { this.running++; resolve(); };
			if (this.running < 8) start(); else this.queue.push(start);
		});
	}
}

async function pixels(url: string, max: number): Promise<ImageData> {
	const answer = await requestUrl({ url });
	const bitmap = await createImageBitmap(new Blob([answer.arrayBuffer]));
	const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
	const w = Math.max(1, Math.round(bitmap.width * k)), h = Math.max(1, Math.round(bitmap.height * k));
	const canvas = new OffscreenCanvas(w, h);
	const context = canvas.getContext("2d")!;
	context.fillStyle = "#ffffff";
	context.fillRect(0, 0, w, h);
	context.drawImage(bitmap, 0, 0, w, h);
	bitmap.close();
	return context.getImageData(0, 0, w, h);
}

/** The part of a picture that is not white margin. */
export function findInk({ data, width, height }: { data: ArrayLike<number>; width: number; height: number }): Box {
	let left = width, right = -1, top = height, bottom = -1;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const i = (y * width + x) * 4;
			if (data[i]! > 244 && data[i + 1]! > 244 && data[i + 2]! > 244) continue;
			if (x < left) left = x;
			if (x > right) right = x;
			if (y < top) top = y;
			if (y > bottom) bottom = y;
		}
	}
	if (right < 0) return [0, 0, 1, 1];
	const round = (n: number) => Math.round(n * 1000) / 1000;
	return [round(left / width), round(top / height), round((right - left + 1) / width), round((bottom - top + 1) / height)];
}
