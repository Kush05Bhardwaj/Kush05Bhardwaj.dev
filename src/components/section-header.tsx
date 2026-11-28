"use client"

import { ReactNode, useEffect, useRef, useState } from "react"

const ASCII_DIGITS: Record<string, string[]> = {
  "0": [
    " .d88b. ",
    "d8P  Y8b",
    "88    88",
    "Y8b  d8P",
    " 'Y88P' ",
  ],
  "1": [
    "  .d88  ",
    " d8888  ",
    "   888  ",
    "   888  ",
    " d8888b ",
  ],
  "2": [
    " .d88b. ",
    "d8P  Y8b",
    "   .d8P ",
    " .d8P'  ",
    "d888888P",
  ],
  "3": [
    " .d88b. ",
    "d8P  Y8b",
    "  .d88b ",
    "d8P  Y8b",
    " 'Y88P' ",
  ],
  "4": [
    "   .d88 ",
    "  d8P88 ",
    " d8P 88 ",
    "d888888b",
    "     88 ",
  ],
  "5": [
    "d888888 ",
    "88'     ",
    "Y8888b. ",
    "     88 ",
    "Y8888P' ",
  ],
  "6": [
    " .d88b. ",
    "d8P'    ",
    "88888b. ",
    "88   88 ",
    " 'Y88P' ",
  ],
  "7": [
    "d888888P",
    "    d8P ",
    "   d8P  ",
    "  d8P   ",
    " d8P    ",
  ],
  "8": [
    " .d88b. ",
    "Y8b  d8P",
    " .d88b. ",
    "d8P  Y8b",
    " 'Y88P' ",
  ],
  "9": [
    " .d88b. ",
    "d8P  Y8b",
    " 'Y8888 ",
    "    d8P ",
    " .d88P' ",
  ],
}

const SCRAMBLE_CHARS = ["#", "@", "8", "*", "+", "d", "P", "b", "Y"]

function toAsciiRows(num: string): string[] {
  const digits = num.split("").map((ch) => ASCII_DIGITS[ch] ?? ASCII_DIGITS["0"])
  return [0, 1, 2, 3, 4].map((row) => digits.map((d) => d[row]).join("  "))
}

export default function SectionHeader({
  number,
  label,
  title,
  description,
  aside,
}: {
  number: string
  label?: string
  title: ReactNode
  description?: string
  aside?: string
}) {
  const targetRows = toAsciiRows(number)
  const targetArt = targetRows.join("\n")
  const [renderedArt, setRenderedArt] = useState(targetArt)
  const preRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    const el = preRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (prefersReducedMotion) {
      setRenderedArt(targetArt)
      return
    }

    let decodeTimer: ReturnType<typeof setInterval> | null = null
    let hasDecoded = false
    const chars = targetArt.split("")

    const runDecode = () => {
      hasDecoded = true
      let frame = 0
      if (decodeTimer) clearInterval(decodeTimer)

      decodeTimer = setInterval(() => {
        frame++
        const progress = frame / 12
        if (progress >= 1) {
          setRenderedArt(targetArt)
          if (decodeTimer) {
            clearInterval(decodeTimer)
            decodeTimer = null
          }
          return
        }

        const out = chars.map((ch) => {
          if (ch === " " || ch === "\n") return ch
          return Math.random() < progress
            ? ch
            : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]
        })
        setRenderedArt(out.join(""))
      }, 40)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasDecoded) {
          runDecode()
        }
      },
      { threshold: 0.15 }
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
      if (decodeTimer) clearInterval(decodeTimer)
    }
  }, [targetArt])

  const rows = renderedArt.split("\n")

  return (
    <header className="editorial-header" aria-label={label ? `${number} ${label}` : number}>
      <div className="editorial-meta">
        <pre ref={preRef} className="ascii-section-num" aria-hidden="true">
          {rows.map((row, rIdx) => (
            <span key={rIdx} className="block">
              {row.split("").map((ch, cIdx) =>
                ch === " " ? (
                  " "
                ) : (
                  <span
                    key={cIdx}
                    className="ascii-glyph-wave"
                    style={{ animationDelay: `${(cIdx * 55 + rIdx * 35) % 1600}ms` }}
                  >
                    {ch}
                  </span>
                )
              )}
            </span>
          ))}
        </pre>
        {aside && <span className="pb-0.5">{aside}</span>}
      </div>
      <div className="editorial-rule" />
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </header>
  )
}
