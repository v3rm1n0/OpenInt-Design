import { Toaster } from "@/components/ui/sonner"
import { Editor } from "@/editor/Editor"
import { NotFound, ProjectPlaceholder } from "@/pages/ProjectPlaceholder"
import { Home } from "@/pages/Home"
import { useRoute } from "@/router"

function Routes() {
  const route = useRoute()
  switch (route.name) {
    case "home":
      return <Home />
    case "edit":
      return <Editor key={route.id} id={route.id} />
    case "present":
      return <ProjectPlaceholder key={route.id} id={route.id} label="Presenter" />
    default:
      return <NotFound />
  }
}

export default function App() {
  return (
    <>
      <Routes />
      <Toaster />
    </>
  )
}
