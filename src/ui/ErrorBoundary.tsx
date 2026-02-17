import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ConfigError } from '../config/loader'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: unknown
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(_error: unknown, _errorInfo: ErrorInfo): void {}

  render() {
    if (this.state.error !== null) {
      const code =
        this.state.error instanceof ConfigError
          ? this.state.error.code
          : 'APP_ERROR'

      return <div>{code}</div>
    }

    return this.props.children
  }
}
