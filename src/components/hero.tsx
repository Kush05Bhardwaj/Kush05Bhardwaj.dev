"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Download, Github, Linkedin } from "lucide-react"
import { useState, useEffect } from "react"
import { useScrollReveal } from "@/hooks/use-scroll-reveal"

const metrics = [
  { value: "10+",  label: "PROJECTS" },
  { value: "2+",   label: "YEARS BUILDING" },
  { value: "3+",   label: "ENGAGEMENTS" },
  { value: "AI/ML", label: "FOCUS" },
  { value: "OPEN SOURCE", label: "CONTRIBUTIONS" },
]

export default function Hero() {
  const [displayText, setDisplayText] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)
  const [loopNum, setLoopNum] = useState(0)
  const { ref: leftRef, isVisible: leftVisible } = useScrollReveal()
  const roles = ["AI/ML Engineer", "Software Engineer", "Systems Builder", "AI Experimenter"]

  useEffect(() => {
    const full = roles[loopNum % roles.length]
    const timer = setTimeout(() => {
      setDisplayText(current =>
        isDeleting ? full.substring(0, current.length - 1) : full.substring(0, current.length + 1)
      )
      if (!isDeleting && displayText === full) setTimeout(() => setIsDeleting(true), 1400)
      else if (isDeleting && !displayText) { setIsDeleting(false); setLoopNum(n => n + 1) }
    }, isDeleting ? 55 : 95)
    return () => clearTimeout(timer)
  }, [displayText, isDeleting, loopNum])

  return (
    <section id="home">
      {/* Technical metadata strip */}
      <p className="mb-6 font-mono text-[.65rem] font-medium tracking-[.18em] text-muted-foreground select-none">
        AI/ML · LLMs · SOFTWARE ENGINEERING · SYSTEMS · INDIA
      </p>

      {/* Hero body: name/content left, open space right for ASCII black hole */}
      <div className="grid grid-cols-1 md:grid-cols-[52fr_48fr] items-center gap-10 md:gap-8">
        <div ref={leftRef} className={`min-w-0 reveal-left ${leftVisible ? "is-revealed" : ""}`}>
          <h1 className="text-4xl font-semibold leading-[1.08] text-foreground sm:text-5xl lg:text-6xl">
            Kushagra<br/><span className="text-gradient">Bhardwaj</span>
          </h1>
          <div className="mt-5 min-h-7 font-mono text-sm text-[#ffd382] sm:text-base">
            {displayText}<span className="animate-cursor">_</span>
          </div>
          <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
            I build intelligent systems, experiment with AI, and occasionally make the computer do things it wasn&apos;t supposed to.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-amber-400"/>
            Open to AI/ML · Backend · Full-Stack opportunities
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-[#f5b864] text-[#050507] hover:bg-[#ffd382]">
              <Link href="#contact">Let&apos;s work together</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-border bg-card/50 text-foreground hover:bg-secondary">
              <Link href="/Kush_Bhardwaj_CV.pdf" target="_blank">
                <Download className="h-4 w-4"/>Resume
              </Link>
            </Button>
          </div>
          <div className="mt-6 flex gap-2">
            <a
              className="rounded-md border border-border bg-card/70 p-2.5 text-muted-foreground transition-colors hover:border-[#ffd382]/50 hover:text-[#ffd382]"
              href="https://www.linkedin.com/in/kush2012bhardwaj/" target="_blank" rel="noreferrer" aria-label="LinkedIn"
            >
              <Linkedin className="h-4 w-4"/>
            </a>
            <a
              className="rounded-md border border-border bg-card/70 p-2.5 text-muted-foreground transition-colors hover:border-[#ffd382]/50 hover:text-[#ffd382]"
              href="https://github.com/Kush05Bhardwaj" target="_blank" rel="noreferrer" aria-label="GitHub"
            >
              <Github className="h-4 w-4"/>
            </a>
          </div>
        </div>
      </div>

      {/* Editorial metrics strip */}
      <div className="hero-metrics" role="list" aria-label="Key metrics">
        {metrics.map((m, i) => (
          <div key={i} className="hero-metric-item" role="listitem">
            <span className="hero-metric-value">{m.value}</span>
            <span className="hero-metric-label">{m.label}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
