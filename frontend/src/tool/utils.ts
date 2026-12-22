export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

export function getScoreColor(score: number): string {
  if (score >= 80) return '#4b6b2f'
  if (score >= 60) return '#8a6116'
  if (score >= 40) return '#b04a00'
  return '#8f1f1f'
}

export function getScoreBadgeClass(score: number): string {
  if (score >= 80) return 'bg-good/15 text-good border-good/30'
  if (score >= 60) return 'bg-gold/15 text-gold border-gold/30'
  if (score >= 40) return 'bg-warn/15 text-warn border-warn/30'
  return 'bg-bad/15 text-bad border-bad/30'
}

export function getScoreLabel(score: number): string {
  if (score >= 82) return 'Strong Match'
  if (score >= 65) return 'Competitive'
  if (score >= 48) return 'Needs Tailoring'
  return 'Low Match'
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}
