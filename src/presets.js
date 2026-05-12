export const PRESETS = {
  desktop: { width: 1200, fps: 10, quality: 90 },
  mobile:  { width: 600,  fps: 10, quality: 90 },
}

export function resolvePreset(name) {
  const preset = PRESETS[name]
  if (!preset) throw new Error(`Unknown preset "${name}". Use one of: ${Object.keys(PRESETS).join(', ')}`)
  return preset
}
