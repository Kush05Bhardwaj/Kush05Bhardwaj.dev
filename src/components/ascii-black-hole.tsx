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

interface DiskHit {
  hitR: number
  phi: number
  omega: number
  baseContrib: number
}

interface HitCell {
  c: number
  r: number
  px: number
  py: number
  hits: DiskHit[]
  photonBoost: number
}

export default function AsciiBlackHole({ className = "", opacity = 1.0 }: AsciiBlackHoleProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return

    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return
    const ctx = canvas.getContext("2d", { alpha: true })
    if (!ctx) return

    // Offscreen canvas for GPU-accelerated Tier 5-7 bloom (replaces expensive per-glyph shadowBlur)
    const glowCanvas = document.createElement("canvas")
    const glowCtx = glowCanvas.getContext("2d", { alpha: true })

    let animationFrameId = 0
    let isInView = true
    let width = 0
    let height = 0
    let dpr = 1

    // Mouse tracking for smooth GPU 3D parallax
    let mouseX = 0
    let mouseY = 0
    let targetMouseX = 0
    let targetMouseY = 0

    let fontSize = 9
    let charWidth = 5.4
    let charHeight = 10.4
    let cols = 0
    let rows = 0
    let centerPixelX = 0
    let centerPixelY = 0
    let viewRadiusPx = 200

    let stars: Star[] = []
    let hitCells: HitCell[] = []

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

    // Precompute 3D Schwarzschild geodesic ray-hits once on resize (exact 6141f98 math)
    const precomputeRaytrace = () => {
      hitCells = []

      const isMobile = width < 768
      const targetCenterX = isMobile ? width * 0.62 : width * 0.72
      const targetCenterY = isMobile ? height * 0.36 : height * 0.42

      centerPixelX = targetCenterX * dpr
      centerPixelY = targetCenterY * dpr
      viewRadiusPx = isMobile ? width * 0.36 * dpr : Math.min(width, height) * 0.35 * dpr

      const Rs = 1.0
      const diskIn = 2.35
      const diskOut = 9.2
      const camDist = 13.0
      const camElev = 0.14
      const cosE = Math.cos(camElev)
      const sinE = Math.sin(camElev)
      const rollTilt = 0.16
      const cosR = Math.cos(rollTilt)
      const sinR = Math.sin(rollTilt)

      const camStartY = camDist * sinE
      const camStartZ = -camDist * cosE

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

          const rx = screenX * cosR - screenY * sinR
          const ry = screenX * sinR + screenY * cosR

          let posX = 0
          let posY = camStartY
          let posZ = camStartZ

          let vx = rx * fov
          let vy = ry * fov
          let vz = 1.0

          const vyRot = vy * cosE - vz * sinE
          const vzRot = vy * sinE + vz * cosE
          vy = vyRot
          vz = vzRot

          const vLen = Math.hypot(vx, vy, vz)
          vx /= vLen
          vy /= vLen
          vz /= vLen

          const hx = posY * vz - posZ * vy
          const hy = posZ * vx - posX * vz
          const hz = posX * vy - posY * vx
          const h2 = hx * hx + hy * hy + hz * hz

          const hits: DiskHit[] = []
          let minR = 999

          for (let stepIdx = 0; stepIdx < maxSteps; stepIdx++) {
            const prevY = posY
            const r2 = posX * posX + posY * posY + posZ * posZ
            const dist = Math.sqrt(r2)
            if (dist < minR) minR = dist

            if (dist < Rs * 1.05) break
            if (dist > 17.5 && stepIdx > 14) break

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
                const approach = -hitX / hitR
                const beta = 0.50 * Math.sqrt(diskIn / hitR)
                const doppler = Math.pow(Math.sqrt(1 - beta * beta) / (1 - beta * approach), 2.35)

                hits.push({
                  hitR,
                  phi,
                  omega,
                  baseContrib: radial * doppler,
                })
              }
            }
          }

          if (hits.length > 0) {
            const photonBoost =
              minR > Rs * 1.05 && minR < 1.70
                ? Math.exp(-Math.pow((minR - 1.32) / 0.28, 2.0)) * 0.26
                : 0

            hitCells.push({ c, r, px, py, hits, photonBoost })
          }
        }
      }
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)

      fontSize = width < 640 ? 7 : width < 1024 ? 8 : 9

      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`

      glowCanvas.width = Math.max(1, Math.floor(canvas.width * 0.5))
      glowCanvas.height = Math.max(1, Math.floor(canvas.height * 0.5))

      ctx.font = `${fontSize * dpr}px "JetBrains Mono", "Courier New", monospace`
      const measured = ctx.measureText("M").width
      charWidth = measured > 0 ? measured : fontSize * 0.6 * dpr
      charHeight = fontSize * 1.15 * dpr

      cols = Math.ceil(canvas.width / charWidth)
      rows = Math.ceil(canvas.height / charHeight)

      initStars(Math.floor((cols * rows) / 160))
      precomputeRaytrace()
    }

    resize()
    window.addEventListener("resize", resize)

    const onMouseMove = (e: MouseEvent) => {
      targetMouseX = (e.clientX / width - 0.5) * 2
      targetMouseY = (e.clientY / height - 0.5) * 2
    }
    window.addEventListener("mousemove", onMouseMove, { passive: true })

    // Pause completely when scrolled past hero so the rest of the site has 0 overhead
    const observer = new IntersectionObserver(
      ([entry]) => {
        isInView = entry.isIntersecting
        if (isInView && !animationFrameId) {
          animationFrameId = requestAnimationFrame(render)
        }
      },
      { threshold: 0.01 }
    )
    observer.observe(container)

    const startTime = performance.now()
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const render = (now: number) => {
      if (!isInView) {
        animationFrameId = 0
        return
      }
      animationFrameId = requestAnimationFrame(render)

      const elapsed = (now - startTime) * 0.001
      const time = prefersReducedMotion ? elapsed * 0.12 : elapsed * 0.75

      // GPU-accelerated parallax & 3D tilt (zero re-raytracing)
      mouseX += (targetMouseX - mouseX) * 0.07
      mouseY += (targetMouseY - mouseY) * 0.07
      canvas.style.transform = `perspective(1200px) translate3d(${(mouseX * 14).toFixed(1)}px, ${(mouseY * 12).toFixed(1)}px, 0) rotateY(${(mouseX * 2.2).toFixed(2)}deg) rotateX(${(-mouseY * 1.8).toFixed(2)}deg)`

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.font = `${fontSize * dpr}px "JetBrains Mono", "Courier New", monospace`
      ctx.textBaseline = "top"

      // 1. Background twinkling stars
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i]
        const twinkle = Math.sin(star.twinklePhase + elapsed * star.twinkleSpeed) * 0.35 + 0.65
        const starAlpha = star.brightness * twinkle
        if (starAlpha > 0.15) {
          ctx.fillStyle = star.color
          ctx.globalAlpha = starAlpha * 0.65
          ctx.fillText(star.char, star.x * canvas.width, star.y * canvas.height)
        }
      }
      ctx.globalAlpha = 1.0

      // 2. Evaluate dynamic swirl ONLY on precomputed active hitCells
      const buckets: Array<Array<{ char: string; px: number; py: number }>> = Array.from(
        { length: COLOR_TIERS.length },
        () => []
      )

      const timeStep = Math.floor(time * 2.5)
      const timeStep2 = Math.floor(time * 2)

      for (let i = 0; i < hitCells.length; i++) {
        const cell = hitCells[i]
        let accumBrightness = 0

        for (let h = 0; h < cell.hits.length; h++) {
          const hit = cell.hits[h]
          const swirl =
            0.82 +
            0.18 * Math.sin(hit.phi * 3.0 - time * hit.omega + hit.hitR * 1.8) +
            0.10 * Math.cos(hit.phi * 6.0 - time * hit.omega * 1.5 - hit.hitR * 2.4)

          const contrib = hit.baseContrib * swirl * (1.0 - accumBrightness * 0.6)
          accumBrightness = Math.min(1.4, accumBrightness + contrib)
        }

        if (cell.photonBoost > 0 && accumBrightness > 0.02) {
          accumBrightness += cell.photonBoost
        }

        if (accumBrightness > 0.045) {
          let tier = 0
          let glyph = " "
          const flowIdx = Math.abs(cell.c + cell.r + timeStep)

          if (accumBrightness > 0.85) {
            tier = 7
            glyph = CHARS_CORE[flowIdx % CHARS_CORE.length]
          } else if (accumBrightness > 0.65) {
            tier = 6
            glyph = CHARS_BRIGHT[(cell.c * 2 + cell.r + timeStep2) % CHARS_BRIGHT.length]
          } else if (accumBrightness > 0.46) {
            tier = 5
            glyph = CHARS_BRIGHT[flowIdx % CHARS_BRIGHT.length]
          } else if (accumBrightness > 0.31) {
            tier = 4
            glyph = CHARS_MID[(cell.c + cell.r * 2) % CHARS_MID.length]
          } else if (accumBrightness > 0.19) {
            tier = 3
            glyph = CHARS_MID[flowIdx % CHARS_MID.length]
          } else if (accumBrightness > 0.11) {
            tier = 2
            glyph = CHARS_LOW[(cell.c * 3 + cell.r) % CHARS_LOW.length]
          } else if (accumBrightness > 0.065) {
            tier = 1
            glyph = CHARS_AURA[(cell.c + cell.r) % CHARS_AURA.length]
          } else {
            tier = 0
            glyph = CHARS_AURA[(cell.c * 2 + cell.r * 3) % CHARS_AURA.length]
          }

          buckets[tier].push({ char: glyph, px: cell.px, py: cell.py })
        }
      }

      // 3. Soft ambient accretion bloom behind the ASCII characters (keeps central shadow dark)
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

      // 4. GPU-accelerated 2-pass bloom on brightest tiers (5-7) -> identical glow at 60 FPS
      if (glowCtx) {
        glowCtx.clearRect(0, 0, glowCanvas.width, glowCanvas.height)
        glowCtx.font = `${fontSize * dpr * 0.5}px "JetBrains Mono", "Courier New", monospace`
        glowCtx.textBaseline = "top"
        for (let t = 5; t <= 7; t++) {
          const bucket = buckets[t]
          if (bucket.length === 0) continue
          glowCtx.fillStyle = COLOR_TIERS[t]
          for (let i = 0; i < bucket.length; i++) {
            glowCtx.fillText(bucket[i].char, bucket[i].px * 0.5, bucket[i].py * 0.5)
          }
        }
        ctx.save()
        ctx.globalCompositeOperation = "screen"
        ctx.globalAlpha = 0.85
        ctx.filter = `blur(${Math.round(9 * dpr)}px)`
        ctx.drawImage(glowCanvas, 0, 0, canvas.width, canvas.height)
        ctx.globalAlpha = 0.6
        ctx.filter = `blur(${Math.round(3 * dpr)}px)`
        ctx.drawImage(glowCanvas, 0, 0, canvas.width, canvas.height)
        ctx.restore()
      }

      // 5. Draw crisp ASCII characters (zero CPU shadowBlur overhead)
      for (let t = 0; t < COLOR_TIERS.length; t++) {
        const bucket = buckets[t]
        if (bucket.length === 0) continue

        ctx.fillStyle = COLOR_TIERS[t]
        for (let i = 0; i < bucket.length; i++) {
          ctx.fillText(bucket[i].char, bucket[i].px, bucket[i].py)
        }
      }
    }

    animationFrameId = requestAnimationFrame(render)

    return () => {
      observer.disconnect()
      window.removeEventListener("resize", resize)
      window.removeEventListener("mousemove", onMouseMove)
      if (animationFrameId) cancelAnimationFrame(animationFrameId)
    }
  }, [mounted])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`absolute inset-x-0 top-0 h-[105vh] min-h-[720px] pointer-events-none select-none overflow-hidden z-0 ${className}`}
      style={{ opacity }}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full will-change-transform"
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
