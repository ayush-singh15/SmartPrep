// Procedural Zero-Download WebAudio Focus Soundscape Generator
// Synthesizes warm Brown Noise, Soft Rain, or Binaural Focus Drone locally in 0 KB of audio assets.

export type AmbientPreset = 'off' | 'brown' | 'rain' | 'drone'

class FocusAudioEngine {
  private ctx: AudioContext | null = null
  private activeNodes: AudioNode[] = []
  private currentPreset: AmbientPreset = 'off'

  start(preset: AmbientPreset): void {
    this.stop()
    this.currentPreset = preset
    if (preset === 'off' || typeof window === 'undefined') return

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!this.ctx) this.ctx = new AudioCtx()
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }

    const ctx = this.ctx
    const master = ctx.createGain()
    master.gain.value = preset === 'drone' ? 0.045 : 0.075
    master.connect(ctx.destination)
    this.activeNodes.push(master)

    if (preset === 'drone') {
      const osc1 = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      osc1.type = 'sine'
      osc2.type = 'sine'
      osc1.frequency.value = 110
      osc2.frequency.value = 114 // gentle 4Hz theta focus beat
      osc1.connect(master)
      osc2.connect(master)
      osc1.start()
      osc2.start()
      this.activeNodes.push(osc1, osc2)
      return
    }

    // Generate 2-second seamless noise buffer
    const bufferSize = ctx.sampleRate * 2
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const out = buffer.getChannelData(0)
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      if (preset === 'brown') {
        out[i] = (lastOut + 0.02 * white) / 1.02
        lastOut = out[i]
        out[i] *= 3.2
      } else {
        // Soft rain pink-ish filtered texture
        out[i] = white * 0.5
      }
    }

    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = preset === 'brown' ? 'lowpass' : 'bandpass'
    filter.frequency.value = preset === 'brown' ? 420 : 1100
    filter.Q.value = preset === 'brown' ? 0.7 : 0.55

    src.connect(filter)
    filter.connect(master)
    src.start()
    this.activeNodes.push(src, filter)
  }

  stop(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          ;(node as AudioScheduledSourceNode).stop()
        }
        node.disconnect()
      } catch {
        // Ignore cleanup errors
      }
    }
    this.activeNodes = []
    this.currentPreset = 'off'
  }

  getPreset(): AmbientPreset {
    return this.currentPreset
  }
}

export const focusAudio = new FocusAudioEngine()
