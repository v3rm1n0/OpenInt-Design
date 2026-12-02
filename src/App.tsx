import { NotFound, ProjectPlaceholder } from "@/pages/ProjectPlaceholder"
import { Home } from "@/pages/Home"
import { useRoute } from "@/router"

export default function App() {
  const route = useRoute()
  switch (route.name) {
    case "home":
      return <Home />
    case "edit":
      return <ProjectPlaceholder key={route.id} id={route.id} label="Editor" />
    case "present":
      return <ProjectPlaceholder key={route.id} id={route.id} label="Presenter" />
    default:
      return <NotFound />
  }
}
