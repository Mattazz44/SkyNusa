import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("SkyNusa render error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex h-dvh w-screen items-center justify-center bg-[var(--sn-canvas-ocean)] p-6 text-[var(--sn-text-primary)]">
        <div className="sn-hud-glass flex max-w-[380px] flex-col items-start gap-3 rounded-2xl p-6">
          <h1 className="text-[18px] font-semibold">Terjadi Gangguan Tampilan</h1>
          <p className="text-[13px] leading-relaxed text-[var(--sn-text-muted)]">
            Antarmuka peta mengalami kendala tak terduga (misalnya memori grafis atau WebGL).
            Muat ulang halaman untuk memulihkan radar.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              backgroundColor: "var(--sn-accent-domestic-soft)",
              borderColor: "var(--sn-accent-domestic-ring)",
              color: "var(--sn-accent-domestic)"
            }}
            className="sn-pressable mt-1 min-h-[40px] rounded-[10px] border px-4 text-[13px] font-medium"
          >
            Muat Ulang Halaman
          </button>
        </div>
      </main>
    );
  }
}
