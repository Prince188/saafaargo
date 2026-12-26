import React from "react";
import { captureException } from "../utils/crashReporter";

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMessage: "" };
    }

    static getDerivedStateFromError(error) {
        return {
            hasError: true,
            errorMessage: error?.message || "An unexpected error occurred.",
        };
    }

    componentDidCatch(error, errorInfo) {
        captureException(error, { componentStack: errorInfo?.componentStack || "" });
    }

    handleReload = () => {
        this.setState({ hasError: false, errorMessage: "" });
        if (typeof window !== "undefined") {
            window.location.reload();
        }
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center p-6 text-center">
                    <div className="max-w-md w-full bg-white rounded-3xl border border-black/[0.06] shadow-lg p-8">
                        <h1 className="text-2xl font-bold text-[#1A3A2E] mb-2">Something went wrong</h1>
                        <p className="text-sm text-[#5C6660] mb-6">
                            We hit an unexpected snag while rendering this page. Your session is safe.
                        </p>
                        <div className="flex items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={this.handleReload}
                                className="px-5 py-2.5 rounded-full bg-[#1A3A2E] text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
                            >
                                Reload page
                            </button>
                            <a
                                href="/"
                                className="px-5 py-2.5 rounded-full border border-[#1A3A2E]/20 text-[#1A3A2E] text-sm font-semibold no-underline"
                            >
                                Go home
                            </a>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
