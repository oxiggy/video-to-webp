import ffmpeg from 'fluent-ffmpeg'
import ffmpegStatic from 'ffmpeg-static'
import fs from 'fs/promises'
import path from 'path'

if (ffmpegStatic) ffmpeg.setFfmpegPath(ffmpegStatic)

export async function extractFrames({ inputPath, outDir, width, fps = 24, quality = 80 }) {
  await fs.mkdir(outDir, { recursive: true })

  await new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .videoFilter(`fps=${fps},scale=${width}:-2:flags=lanczos`)
      .outputOptions([
        '-c:v libwebp',
        `-quality ${quality}`,
        '-lossless 0',
        '-loop 0',
        '-an',
        '-vsync 0',
      ])
      .output(path.join(outDir, 'frame-%05d.webp'))
      .on('end', resolve)
      .on('error', reject)
      .run()
  })

  const files = await fs.readdir(outDir)
  return files.filter(f => f.endsWith('.webp')).sort()
}
