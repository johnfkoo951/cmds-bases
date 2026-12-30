import esbuild from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { builtinModules } from "node:module";

// styles.css is made from the part shared with the website and the part only Obsidian needs.
writeFileSync("styles.css", ["core/spine.css", "src/plugin.css"].map((f) => readFileSync(f, "utf8")).join("\n"));

const prod = process.argv[2] === "production";
const context = await esbuild.context({
	entryPoints: ["src/main.ts"],
	bundle: true,
	external: ["obsidian", "electron", ...builtinModules],
	format: "cjs",
	target: "es2021",
	logLevel: "info",
	sourcemap: prod ? false : "inline",
	minify: prod,
	treeShaking: true,
	outfile: "main.js",
});
if (prod) {
	await context.rebuild();
	process.exit(0);
}
await context.watch();
