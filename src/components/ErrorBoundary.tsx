import { Component, type ErrorInfo, type ReactNode } from "react"
import { Button, buttonVariants } from "@/components/ui/button"

interface State {
  error: Error | null
  copied: boolean
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, copied: false }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  private copy = async () => {
    const { error } = this.state
    if (!error) return
    try {
      await navigator.clipboard.writeText(`${error.name}: ${error.message}\n${error.stack ?? ""}`)
      this.setState({ copied: true })
    } catch {
      // clipboard unavailable: the details are still in the console
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main role="alert" className="mx-auto flex max-w-md flex-col gap-3 p-6">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">
          The app hit an unexpected error. Your projects are saved on this device, so nothing is lost.
        </p>
        <a
          href="#/"
          onClick={() => setTimeout(() => this.setState({ error: null, copied: false }), 0)}
          className={buttonVariants({ size: "touch" })}
        >
          Back to projects
        </a>
        <Button variant="outline" size="touch" onClick={this.copy}>
          {this.state.copied ? "Copied" : "Copy error"}
        </Button>
      </main>
    )
  }
}
