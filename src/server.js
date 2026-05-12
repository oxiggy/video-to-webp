import express from 'express'
import multer from 'multer'
import archiver from 'archiver'
import axios from 'axios'
import { v4 as uuidv4 } from 'uuid'
import fs from 'fs/promises'
import fsSync from 'fs'
import path from 'path'
import os from 'os'
import { extractFrames } from './extract.js'
import { PRESETS, resolvePreset } from './presets.js'

const app    = express()
const upload = multer({ dest: os.tmpdir() })
const ROOT   = path.join(os.tmpdir(), 'video-to-webp')

async function downloadToTmp(url, jobId) {
  const dest = path.join(os.tmpdir(), `${jobId}.mp4`)
  const response = await axios({ url, responseType: 'stream' })
  await new Promise((resolve, reject) => {
    const writer = fsSync.createWriteStream(dest)
    response.data.pipe(writer)
    writer.on('finish', resolve)
    writer.on('error', reject)
  })
  return dest
}

// POST /extract?preset=desktop|mobile  (multipart "video" OR ?url=...)
// Optional overrides: ?width=...&fps=...&quality=...
app.post('/extract', upload.single('video'), async (req, res, next) => {
  try {
    const presetName = String(req.query.preset || 'desktop')
    const base       = resolvePreset(presetName)
    const width      = Number(req.query.width)   || base.width
    const fps        = Number(req.query.fps)     || base.fps
    const quality    = Number(req.query.quality) || base.quality

    const jobId  = uuidv4()
    const outDir = path.join(ROOT, jobId)

    let inputPath = req.file?.path
    if (!inputPath && req.query.url) inputPath = await downloadToTmp(String(req.query.url), jobId)
    if (!inputPath) return res.status(400).json({ error: 'Provide multipart "video" field or ?url=...' })

    const frames = await extractFrames({ inputPath, outDir, width, fps, quality })

    setTimeout(() => fs.rm(outDir, { recursive: true, force: true }), 10 * 60 * 1000)
    if (inputPath) await fs.rm(inputPath, { force: true })

    res.json({
      jobId,
      preset: presetName,
      width,
      fps,
      quality,
      frameCount:  frames.length,
      downloadUrl: `/download/${jobId}`,
      framesUrl:   `/frames/${jobId}`,
    })
  } catch (err) {
    next(err)
  }
})

app.get('/download/:jobId', async (req, res, next) => {
  try {
    const outDir = path.join(ROOT, req.params.jobId)
    await fs.access(outDir)
    res.setHeader('Content-Type', 'application/zip')
    res.setHeader('Content-Disposition', `attachment; filename="frames-${req.params.jobId}.zip"`)
    const archive = archiver('zip', { zlib: { level: 6 } })
    archive.pipe(res)
    archive.directory(outDir, false)
    await archive.finalize()
  } catch (err) {
    next(err)
  }
})

app.get('/frames/:jobId', async (req, res, next) => {
  try {
    const outDir = path.join(ROOT, req.params.jobId)
    const files = (await fs.readdir(outDir)).filter(f => f.endsWith('.webp')).sort()
    res.json({
      count: files.length,
      frames: files.map(f => `/frames/${req.params.jobId}/${f}`),
    })
  } catch (err) {
    next(err)
  }
})

app.use('/frames', express.static(ROOT))

app.get('/presets', (_req, res) => res.json(PRESETS))

app.use((err, _req, res, _next) => {
  console.error(err)
  res.status(500).json({ error: err.message })
})

const PORT = Number(process.env.PORT) || 3000
app.listen(PORT, () => console.log(`http://localhost:${PORT}`))
