import { ErrorBoundary } from "@/components/ErrorBoundary"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Editor } from "@/editor/Editor"
import { NotFound } from "@/pages/ProjectPlaceholder"
import { Presenter } from "@/pages/Presenter"
import { Home } from "@/pages/Home"
import { useRoute } from "@/router"
import { ThemeProvider } from "@/theme/ThemeProvider"

function Routes() {
  const route = useRoute()
  switch (route.name) {
    case "home":
      return <Home />
    case "edit":
      return <Editor key={route.id} id={route.id} />
    case "present":
      return <Presenter key={route.id} id={route.id} />
    default:
      return <NotFound />
  }
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider delay={400}>
        <ErrorBoundary>
          <Routes />
          <Toaster />
        </ErrorBoundary>
      </TooltipProvider>
    </ThemeProvider>
  )
}
