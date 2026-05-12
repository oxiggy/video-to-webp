import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { extractFrames } from './extract.js'
import { PRESETS, resolvePreset } from './presets.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT      = path.resolve(__dirname, '..')
const INPUT_DIR = path.join(ROOT, 'input')
const OUT_DIR   = path.join(ROOT, 'output')

const DEFAULT_JOBS = [
  { file: 'desktop.mp4', preset: 'desktop' },
  { file: 'mobile.mp4',  preset: 'mobile'  },
]

function parseArgs(argv) {
  const jobs = []
  for (let i = 0; i < argv.length; i++) {
    const [file, preset] = argv[i].split(':')
    if (!file || !preset) throw new Error(`Bad arg "${argv[i]}". Expected "file.mp4:desktop|mobile"`)
    resolvePreset(preset)
    jobs.push({ file, preset })
  }
  return jobs
}

async function run() {
  const args = process.argv.slice(2)
  const jobs = args.length ? parseArgs(args) : DEFAULT_JOBS

  await fs.mkdir(INPUT_DIR, { recursive: true })
  await fs.mkdir(OUT_DIR,   { recursive: true })

  for (const { file, preset } of jobs) {
    const inputPath = path.isAbsolute(file) ? file : path.join(INPUT_DIR, file)

    try {
      await fs.access(inputPath)
    } catch {
      console.warn(`[skip] ${inputPath} — file not found`)
      continue
    }

    const { width, fps, quality } = PRESETS[preset]
    const baseName = path.basename(file, path.extname(file))
    const outDir   = path.join(OUT_DIR, `${baseName}-${preset}-${width}w`)

    await fs.rm(outDir, { recursive: true, force: true })

    console.log(`[start] ${file} → ${preset} (${width}px, fps=${fps}, q=${quality})`)
    const t0 = Date.now()
    const frames = await extractFrames({ inputPath, outDir, width, fps, quality })
    const seconds = ((Date.now() - t0) / 1000).toFixed(1)

    console.log(`[done]  ${frames.length} frames → ${path.relative(ROOT, outDir)} (${seconds}s)`)
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
