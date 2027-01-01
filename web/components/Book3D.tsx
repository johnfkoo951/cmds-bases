"use client";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Book } from "../../core/types.ts";
import { sizedImage, spineSize, thicknessByPhoto } from "../../core/geometry.ts";
import { measures } from "../lib/measures.ts";
import { SpineFace, useShape } from "./Spine.tsx";

const STEPS = new Map([["ArrowLeft", { turn: -20, tilt: 0 }], ["ArrowRight", { turn: 20, tilt: 0 }], ["ArrowUp", { turn: 0, tilt: 10 }], ["ArrowDown", { turn: 0, tilt: -10 }]]);

/** One book in true proportion. It arrives spine first, turns to its cover, and can be dragged or turned with the arrow keys. */
export function Book3D({ book: given, maxHeight = 400, maxWidth = 280 }: { book: Book; maxHeight?: number; maxWidth?: number }) {
	const [book, onShape] = useShape(given);
	const [pose, setPose] = useState({ turn: 90, tilt: 0 });
	const [held, setHeld] = useState(false);
	const [noCover, setNoCover] = useState(!book.cover);
	const from = useRef<{ x: number; y: number; turn: number; tilt: number } | null>(null);
	useEffect(() => { const id = window.setTimeout(() => setPose({ turn: 34, tilt: 0 }), 80); return () => window.clearTimeout(id); }, []);
	const size = spineSize(book);
	const scale = Math.min(1.9, maxHeight / size.height, maxWidth / size.width);
	return (
		<div className="cbs-stage" style={{ "--s": scale } as CSSProperties}>
			<div
				className={held ? "cbs-book is-held" : "cbs-book"}
				style={{ ...measures(book), "--turn": `${pose.turn}deg`, "--tilt": `${pose.tilt}deg` } as CSSProperties}
				role="img"
				aria-label={`${book.title} 표지와 책등. 끌거나 화살표로 돌릴 수 있습니다.`}
				tabIndex={0}
				onKeyDown={(e) => {
					const step = STEPS.get(e.key);
					if (!step) return;
					e.preventDefault(); e.stopPropagation();
					setPose((p) => ({ turn: p.turn + step.turn, tilt: Math.max(-35, Math.min(35, p.tilt + step.tilt)) }));
				}}
				onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, ...pose }; e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); }}
				onPointerMove={(e) => {
					const f = from.current;
					if (f) setPose({ turn: f.turn + (e.clientX - f.x) * 0.5, tilt: Math.max(-35, Math.min(35, f.tilt - (e.clientY - f.y) * 0.3)) });
				}}
				onPointerUp={() => { from.current = null; setHeld(false); }}
				onPointerCancel={() => { from.current = null; setHeld(false); }}
			>
				<div className="cbs-face cbs-front">
					{noCover
						? <div className="cbs-cover-text"><b>{book.title}</b><span>{book.authors.join(", ")}</span></div>
						: <img src={sizedImage(book.cover, "XL")} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setNoCover(true)} />}
				</div>
				<div className="cbs-face cbs-left"><SpineFace book={book} big onShape={onShape} /></div>
				<div className="cbs-face cbs-back" /><div className="cbs-face cbs-right" /><div className="cbs-face cbs-top" /><div className="cbs-face cbs-bottom" />
				{book.width && <div className="cbs-dim cbs-dim-w">{book.width}</div>}
				{book.height && <div className="cbs-dim cbs-dim-h">{book.height}</div>}
				{book.thickness && <div className="cbs-dim cbs-dim-t">{thicknessByPhoto(book) ?? book.thickness}</div>}
			</div>
		</div>
	);
}
