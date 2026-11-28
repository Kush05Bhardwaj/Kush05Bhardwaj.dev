"use client"

import React, { useEffect, useRef, useState } from "react"

const ASCII_CHARS = ["0", "1", "*", "+", "#", "~", ":", ";", "/", "<", ">", "@"]

interface FloatingChar {
  x: number // 0..1 viewport width
  y: number // 0..1 viewport height
  vx: number
  vy: number
  ch: string
  alpha: number
  phase: number
  speed: number
  size: number
  color: string
}

export default function AsciiField() {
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

    let animId = 0
    let width = 0
    let height = 0
    let dpr = 1
    let scrollY = window.scrollY || 0
    let particles: FloatingChar[] = []

    const initParticles = () => {
      const count = width < 640 ? 55 : 95
      particles = []
      for (let i = 0; i < count; i++) {
        const r = Math.random()
        particles.push({
          x: Math.random(),
          y: Math.random(),
          vx: (Math.random() - 0.5) * 0.00018,
          vy: -0.00016 - Math.random() * 0.00024,
          ch: ASCII_CHARS[Math.floor(Math.random() * ASCII_CHARS.length)],
          alpha: 0.32 + Math.random() * 0.38,
          phase: Math.random() * Math.PI * 2,
          speed: 0.6 + Math.random() * 1.4,
          size: r > 0.7 ? 13 : 11,
          color: r > 0.55 ? "#ffd382" : r > 0.25 ? "#de885e" : "#ede7de",
        })
      }
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      initParticles()
    }

    resize()
    window.addEventListener("resize", resize)

    const onScroll = () => {
      scrollY = window.scrollY || window.pageYOffset
    }
    window.addEventListener("scroll", onScroll, { passive: true })

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let lastDraw = 0
    const frameInterval = prefersReducedMotion ? 120 : 33 // ~30fps is silky-smooth & near-zero CPU

    const render = (now: number) => {
      animId = requestAnimationFrame(render)
      if (now - lastDraw < frameInterval) return
      lastDraw = now

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.textBaseline = "top"

      const t = now * 0.001
      const isMobile = width < 768

      // Black hole document-space center & exclusion radius (so fewer chars float near it)
      const bhCenterX = (isMobile ? width * 0.62 : width * 0.72) * dpr
      const bhCenterY = (isMobile ? height * 0.36 : height * 0.42) * dpr - scrollY * dpr
      const bhRadius = (isMobile ? width * 0.36 : Math.min(width, height) * 0.35) * dpr * 1.18

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        if (!prefersReducedMotion) {
          p.x += p.vx
          p.y += p.vy
          if (p.y < -0.02) {
            p.y = 1.02
            p.x = Math.random()
          }
          if (p.x < -0.02) p.x = 1.02
          if (p.x > 1.02) p.x = -0.02
        }

        const px = p.x * canvas.width
        const py = p.y * canvas.height

        // Reduce density/opacity around the black hole in the hero section
        let bhDamp = 1.0
        if (bhCenterY > -bhRadius && bhCenterY < canvas.height + bhRadius) {
          const dx = (px - bhCenterX) * 0.78
          const dy = py - bhCenterY
          const dist = Math.hypot(dx, dy)
          if (dist < bhRadius) {
            // Leave only very sparse, faint outer chars near the black hole
            bhDamp = dist < bhRadius * 0.65 ? 0.0 : (dist - bhRadius * 0.65) / (bhRadius * 0.35) * 0.35
          }
        }

        if (bhDamp <= 0.02) continue

        const pulse = 0.65 + 0.35 * Math.sin(p.phase + t * p.speed)
        ctx.font = `${p.size * dpr}px "JetBrains Mono", "Courier New", monospace`
        ctx.fillStyle = p.color
        ctx.globalAlpha = p.alpha * pulse * bhDamp
        ctx.fillText(p.ch, px, py)
      }
      ctx.globalAlpha = 1.0
    }

    animId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener("resize", resize)
      window.removeEventListener("scroll", onScroll)
    }
  }, [mounted])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-0"
      style={{ background: "transparent" }}
    />
  )
}
