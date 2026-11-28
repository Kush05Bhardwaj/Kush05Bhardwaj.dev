"use client"

import React, { useEffect, useRef, useState } from "react"

interface AsciiBlackHoleProps {
  className?: string
  opacity?: number
}

// Muted, cinematic Interstellar color palette matching the reference image:
// Silver-white core -> warm cream -> dusty peach/copper -> terracotta -> faint rust
const COLOR_TIERS = [
  "#3d1710", // Tier 0: Faintest outer rust dots
  "#63271c", // Tier 1: Dark dusty ember
  "#8f3d2b", // Tier 2: Muted terracotta
  "#bd5c3e", // Tier 3: Dusty copper
  "#de885e", // Tier 4: Warm peach / amber
  "#ebba94", // Tier 5: Pale champagne / cream
  "#ede7de", // Tier 6: Warm silver-white
  "#ffffff", // Tier 7: Pure white-hot core
]

const CHARS_CORE = ["@", "e", "@", "#", "e"]
const CHARS_BRIGHT = ["e", "#", "@", "e", "#"]
const CHARS_MID = ["#", "*", "+", "#", "*"]
const CHARS_LOW = ["+", "*", "+", "-", ":"]
const CHARS_AURA = [".", ":", ".", "+", ","]

interface Star {
  x: number
  y: number
  char: string
  brightness: number
  twinkleSpeed: number
  twinklePhase: number
  color: string
}

export default function AsciiBlackHole({ className = "", opacity = 1.0 }: AsciiBlackHoleProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d", { alpha: true })
    if (!ctx) return

    let animationFrameId: number
    let width = 0
    let height = 0
    let dpr = 1

    // Mouse tracking for subtle 3D camera parallax
    let mouseX = 0
    let mouseY = 0
    let targetMouseX = 0
    let targetMouseY = 0

    // Crisp, high-resolution ASCII grid metrics
    let fontSize = 8
    let charWidth = 4.8
    let charHeight = 9.2
    let cols = 0
    let rows = 0

    let stars: Star[] = []

    const initStars = (starCount = 110) => {
      stars = []
      const starGlyphs = ["*", "+", ".", ":", "#", "'"]
      for (let i = 0; i < starCount; i++) {
        const x = Math.random()
        const y = Math.random()
        const glyph = starGlyphs[Math.floor(Math.random() * starGlyphs.length)]
        const isWarm = Math.random() > 0.65
        stars.push({
          x,
          y,
          char: glyph,
          brightness: 0.18 + Math.random() * 0.5,
          twinkleSpeed: 0.8 + Math.random() * 2.0,
          twinklePhase: Math.random() * Math.PI * 2,
          color: isWarm ? "#f0dfd1" : "#dce8f2",
        })
      }

      // Subtle curved star cluster in bottom right (as seen in reference)
      const clusterChars = ["@", "e", "#", "+", "*", "'"]
      for (let i = 0; i < 10; i++) {
        const cx = 0.70 + i * 0.008 + (Math.random() - 0.5) * 0.03
        const cy = 0.72 + Math.sin(i * 0.5) * 0.03 + i * 0.008
        stars.push({
          x: Math.min(0.95, Math.max(0.55, cx)),
          y: Math.min(0.95, Math.max(0.60, cy)),
          char: clusterChars[i % clusterChars.length],
          brightness: 0.28 + Math.random() * 0.35,
          twinkleSpeed: 1.0 + Math.random() * 1.4,
          twinklePhase: Math.random() * Math.PI * 2,
          color: "#e6dcd1",
        })
      }
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)

      if (width < 640) {
        fontSize = 7
      } else if (width < 1024) {
        fontSize = 8
      } else {
        fontSize = 9
      }

      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`

      ctx.font = `${fontSize * dpr}px "JetBrains Mono", "Courier New", monospace`
      const measured = ctx.measureText("M").width
      charWidth = measured > 0 ? measured : fontSize * 0.6 * dpr
      charHeight = fontSize * 1.15 * dpr

      cols = Math.ceil(canvas.width / charWidth)
      rows = Math.ceil(canvas.height / charHeight)

      initStars(Math.floor((cols * rows) / 160))
    }

    resize()
    window.addEventListener("resize", resize)

    const onMouseMove = (e: MouseEvent) => {
      targetMouseX = (e.clientX / width - 0.5) * 2
      targetMouseY = (e.clientY / height - 0.5) * 2
    }

    window.addEventListener("mousemove", onMouseMove, { passive: true })

    let startTime = performance.now()
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    // Schwarzschild 3D black hole constants
    const Rs = 1.0
    const diskIn = 2.35
    const diskOut = 9.2
    const camDist = 13.0

    const render = (now: number) => {
      const elapsed = (now - startTime) * 0.001
      const time = prefersReducedMotion ? elapsed * 0.12 : elapsed * 0.75

      mouseX += (targetMouseX - mouseX) * 0.05
      mouseY += (targetMouseY - mouseY) * 0.05

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.font = `${fontSize * dpr}px "JetBrains Mono", "Courier New", monospace`
      ctx.textBaseline = "top"

      // POSITION: Center on the right half of the screen, leaving the left text column clean
      const isMobile = width < 768
      const targetCenterX = isMobile ? width * 0.62 : width * 0.72
      const targetCenterY = isMobile ? height * 0.36 : height * 0.42

      const centerPixelX = (targetCenterX + mouseX * 14) * dpr
      const centerPixelY = (targetCenterY + mouseY * 12) * dpr

      // SIZE: Large enough to fill the right half of the hero cleanly
      const viewRadiusPx = isMobile ? width * 0.36 * dpr : Math.min(width, height) * 0.35 * dpr

      // Camera elevation & opposite diagonal roll tilt (+0.16 rad)
      const camElev = 0.14 + mouseY * 0.03
      const cosE = Math.cos(camElev)
      const sinE = Math.sin(camElev)

      const rollTilt = 0.16 + mouseX * 0.03
      const cosR = Math.cos(rollTilt)
      const sinR = Math.sin(rollTilt)

      const camStartY = camDist * sinE
      const camStartZ = -camDist * cosE

      const buckets: Array<Array<{ char: string; px: number; py: number }>> = Array.from(
        { length: COLOR_TIERS.length },
        () => []
      )

      // 1. Background twinkling stars
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i]
        const sx = star.x * canvas.width
        const sy = star.y * canvas.height
        const twinkle = Math.sin(star.twinklePhase + elapsed * star.twinkleSpeed) * 0.35 + 0.65
        const starAlpha = star.brightness * twinkle
        if (starAlpha > 0.15) {
          ctx.fillStyle = star.color
          ctx.globalAlpha = starAlpha * 0.65
          ctx.fillText(star.char, sx, sy)
        }
      }
      ctx.globalAlpha = 1.0

      // 2. Raytrace Black Hole ASCII Grid within generous bounding box (no edge clipping)
      const boundX = viewRadiusPx * 2.4
      const boundY = viewRadiusPx * 1.6
      const minCol = Math.max(0, Math.floor((centerPixelX - boundX) / charWidth))
      const maxCol = Math.min(cols, Math.ceil((centerPixelX + boundX) / charWidth))
      const minRow = Math.max(0, Math.floor((centerPixelY - boundY) / charHeight))
      const maxRow = Math.min(rows, Math.ceil((centerPixelY + boundY) / charHeight))

      const fov = 0.56
      const dtMax = 0.56
      const maxSteps = 48

      for (let r = minRow; r < maxRow; r++) {
        const py = r * charHeight
        const screenY = -(py - centerPixelY) / viewRadiusPx

        for (let c = minCol; c < maxCol; c++) {
          const px = c * charWidth
          const screenX = (px - centerPixelX) / viewRadiusPx

          // Apply roll tilt
          const rx = screenX * cosR - screenY * sinR
          const ry = screenX * sinR + screenY * cosR

          let posX = 0
          let posY = camStartY
          let posZ = camStartZ

          let vx = rx * fov
          let vy = ry * fov
          let vz = 1.0

          // Rotate ray direction by camera elevation
          const vyRot = vy * cosE - vz * sinE
          const vzRot = vy * sinE + vz * cosE
          vy = vyRot
          vz = vzRot

          const vLen = Math.hypot(vx, vy, vz)
          vx /= vLen
          vy /= vLen
          vz /= vLen

          // Specific angular momentum squared h^2 = |r x v|^2
          const hx = posY * vz - posZ * vy
          const hy = posZ * vx - posX * vz
          const hz = posX * vy - posY * vx
          const h2 = hx * hx + hy * hy + hz * hz

          let accumBrightness = 0
          let minR = 999

          for (let stepIdx = 0; stepIdx < maxSteps; stepIdx++) {
            const prevY = posY
            const r2 = posX * posX + posY * posY + posZ * posZ
            const dist = Math.sqrt(r2)
            if (dist < minR) minR = dist

            if (dist < Rs * 1.05) {
              break
            }
            if (dist > 17.5 && stepIdx > 14) {
              break
            }

            const r5 = r2 * r2 * dist
            const accelFactor = (-1.5 * Rs * h2) / r5
            const step = Math.min(dtMax, Math.max(0.11, (dist - Rs) * 0.23))

            vx += posX * accelFactor * step
            vy += posY * accelFactor * step
            vz += posZ * accelFactor * step

            const nLen = Math.hypot(vx, vy, vz)
            vx /= nLen
            vy /= nLen
            vz /= nLen

            posX += vx * step
            posY += vy * step
            posZ += vz * step

            // Equatorial disk plane crossing (y = 0)
            if ((prevY > 0 && posY <= 0) || (prevY < 0 && posY >= 0)) {
              const tCross = Math.abs(prevY) / (Math.abs(prevY) + Math.abs(posY) + 1e-6)
              const hitX = posX - vx * step * (1 - tCross)
              const hitZ = posZ - vz * step * (1 - tCross)
              const hitR = Math.hypot(hitX, hitZ)

              if (hitR >= diskIn && hitR <= diskOut) {
                const normR = (hitR - diskIn) / (diskOut - diskIn)
                const radial = Math.pow(1.0 - normR, 1.25) * Math.min(1.0, (hitR - diskIn) * 2.2)

                const phi = Math.atan2(hitZ, hitX)
                const omega = 2.0 / Math.pow(hitR, 1.2)
                const swirl =
                  0.82 +
                  0.18 * Math.sin(phi * 3.0 - time * omega + hitR * 1.8) +
                  0.10 * Math.cos(phi * 6.0 - time * omega * 1.5 - hitR * 2.4)

                // Relativistic Doppler beaming: left (hitX < 0) approaches camera
                const approach = -hitX / hitR
                const beta = 0.50 * Math.sqrt(diskIn / hitR)
                const doppler = Math.pow(Math.sqrt(1 - beta * beta) / (1 - beta * approach), 2.35)

                const contrib = radial * swirl * doppler * (1.0 - accumBrightness * 0.6)
                accumBrightness = Math.min(1.4, accumBrightness + contrib)
              }
            }
          }

          // Subtle photon ring glow near critical impact parameter
          if (minR > Rs * 1.05 && minR < 1.70 && accumBrightness > 0.02) {
            accumBrightness += Math.exp(-Math.pow((minR - 1.32) / 0.28, 2.0)) * 0.26
          }

          if (accumBrightness > 0.045) {
            let tier = 0
            let glyph = " "
            const flowIdx = Math.abs(c + r + Math.floor(time * 2.5))

            if (accumBrightness > 0.85) {
              tier = 7
              glyph = CHARS_CORE[flowIdx % CHARS_CORE.length]
            } else if (accumBrightness > 0.65) {
              tier = 6
              glyph = CHARS_BRIGHT[(c * 2 + r + Math.floor(time * 2)) % CHARS_BRIGHT.length]
            } else if (accumBrightness > 0.46) {
              tier = 5
              glyph = CHARS_BRIGHT[flowIdx % CHARS_BRIGHT.length]
            } else if (accumBrightness > 0.31) {
              tier = 4
              glyph = CHARS_MID[(c + r * 2) % CHARS_MID.length]
            } else if (accumBrightness > 0.19) {
              tier = 3
              glyph = CHARS_MID[flowIdx % CHARS_MID.length]
            } else if (accumBrightness > 0.11) {
              tier = 2
              glyph = CHARS_LOW[(c * 3 + r) % CHARS_LOW.length]
            } else if (accumBrightness > 0.065) {
              tier = 1
              glyph = CHARS_AURA[(c + r) % CHARS_AURA.length]
            } else {
              tier = 0
              glyph = CHARS_AURA[(c * 2 + r * 3) % CHARS_AURA.length]
            }

            buckets[tier].push({ char: glyph, px, py })
          }
        }
      }

      // Soft ambient accretion bloom behind the ASCII characters (keeps central shadow dark)
      const glowRadius = viewRadiusPx * 1.35
      const ringGlow = ctx.createRadialGradient(
        centerPixelX - viewRadiusPx * 0.08,
        centerPixelY,
        viewRadiusPx * 0.24,
        centerPixelX - viewRadiusPx * 0.08,
        centerPixelY,
        glowRadius
      )
      ringGlow.addColorStop(0.0, "rgba(0, 0, 0, 0)")
      ringGlow.addColorStop(0.28, "rgba(255, 130, 50, 0.09)")
      ringGlow.addColorStop(0.50, "rgba(220, 90, 35, 0.06)")
      ringGlow.addColorStop(0.78, "rgba(140, 45, 18, 0.02)")
      ringGlow.addColorStop(1.0, "rgba(0, 0, 0, 0)")
      ctx.fillStyle = ringGlow
      ctx.beginPath()
      ctx.arc(centerPixelX - viewRadiusPx * 0.08, centerPixelY, glowRadius, 0, Math.PI * 2)
      ctx.fill()

      // Luminous bloom settings per color tier (Tiers 4-7 glow brightly)
      const TIER_GLOW: Array<{ color: string; blur: number } | null> = [
        null,
        null,
        null,
        null,
        { color: "rgba(222, 110, 52, 0.45)", blur: 5 * dpr },
        { color: "rgba(255, 165, 85, 0.65)", blur: 8 * dpr },
        { color: "rgba(255, 210, 150, 0.80)", blur: 12 * dpr },
        { color: "rgba(255, 245, 230, 0.95)", blur: 16 * dpr },
      ]

      for (let t = 0; t < COLOR_TIERS.length; t++) {
        const bucket = buckets[t]
        if (bucket.length === 0) continue

        const glow = TIER_GLOW[t]
        if (glow) {
          ctx.shadowColor = glow.color
          ctx.shadowBlur = glow.blur
        } else {
          ctx.shadowBlur = 0
        }

        ctx.fillStyle = COLOR_TIERS[t]
        for (let i = 0; i < bucket.length; i++) {
          ctx.fillText(bucket[i].char, bucket[i].px, bucket[i].py)
        }
      }
      ctx.shadowBlur = 0

      animationFrameId = requestAnimationFrame(render)
    }

    animationFrameId = requestAnimationFrame(render)

    return () => {
      window.removeEventListener("resize", resize)
      window.removeEventListener("mousemove", onMouseMove)
      cancelAnimationFrame(animationFrameId)
    }
  }, [mounted])

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-x-0 top-0 h-[105vh] min-h-[720px] pointer-events-none select-none overflow-hidden z-0 ${className}`}
      style={{ opacity }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        style={{
          background: "transparent",
          imageRendering: "pixelated",
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 95% 85% at 50% 45%, transparent 60%, rgba(2, 2, 4, 0.4) 85%, rgba(2, 2, 4, 0.85) 100%), linear-gradient(to bottom, transparent 78%, #020204 100%)",
        }}
      />
    </div>
  )
}
