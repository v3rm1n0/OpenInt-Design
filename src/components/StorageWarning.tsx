import { TriangleAlert } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { cn } from "@/lib/utils"

export function StorageWarning({ className }: { className?: string }) {
  return (
    <Alert variant="warning" role="status" className={cn("w-auto", className)}>
      <TriangleAlert />
      <AlertDescription>Projects can't be saved in this browser mode — export to keep them.</AlertDescription>
    </Alert>
  )
}
