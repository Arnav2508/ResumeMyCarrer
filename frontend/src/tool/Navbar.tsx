import { ArrowLeft, ShieldCheck } from 'lucide-react'

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-sheet">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <a href="#" className="flex items-center gap-2.5 text-ink no-underline transition-opacity hover:opacity-85">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gold text-sheet">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <h1 className="font-display text-lg text-ink">ResumeYourCareer</h1>
        </a>
        <span className="hidden rounded-full border border-line bg-paper/60 px-2.5 py-1 text-2xs text-soft md:inline">
          Nothing you enter is saved on our server
        </span>
        <a href="#" className="btn-secondary shrink-0 whitespace-nowrap text-xs">
          <ArrowLeft className="h-4 w-4" />
          Front page
        </a>
      </div>
    </header>
  )
}
