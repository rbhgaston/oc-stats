// Build the TUI entry that OpenCode loads from node_modules.
//
// OpenCode's native JS host imports a package's `./tui` with Bun's JSX transform, not
// babel-preset-solid, so props and children would be eager values and Solid signals would
// never update. Compile the TSX with the Solid preset and bundle the result; keep the
// runtime packages external because OpenCode provides them.
import { readFile, rm } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import * as babel from "@babel/core"
import solid from "babel-preset-solid"
import * as esbuild from "esbuild"

const root = path.dirname(fileURLToPath(import.meta.url))
const outdir = path.join(root, "dist")

const solidPlugin = {
  name: "solid",
  setup(build) {
    build.onLoad({ filter: /\.tsx$/ }, async (args) => {
      const source = await readFile(args.path, "utf8")
      const result = await babel.transformAsync(source, {
        filename: args.path,
        presets: [
          [solid, { moduleName: "@opentui/solid", generate: "universal" }],
          ["@babel/preset-typescript"],
        ],
        babelrc: false,
        configFile: false,
      })
      if (!result?.code) throw new Error(`Babel produced no code for ${args.path}`)
      return { contents: result.code, loader: "js" }
    })
  },
}

await rm(outdir, { recursive: true, force: true })
await esbuild.build({
  entryPoints: [path.join(root, "tui.tsx")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  outfile: path.join(outdir, "tui.js"),
  external: [
    "solid-js",
    "solid-js/*",
    "@opentui/core",
    "@opentui/solid",
    "@opentui/solid/*",
    "@opencode/plugin",
    "@opencode/plugin/*",
  ],
  plugins: [solidPlugin],
  logLevel: "info",
})
