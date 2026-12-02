export function StorageWarning({ className = "" }: { className?: string }) {
  return (
    <p role="status" className={`rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm ${className}`}>
      Projects can't be saved in this browser mode — export to keep them.
    </p>
  )
}
