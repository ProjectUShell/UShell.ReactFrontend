import React, { Suspense, useMemo } from "react";
import { loadRemoteModule } from "../ModuleLoader";

class RemoteWidgetErrorBoundary extends React.Component<
  { url: string; children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`Remote widget ${this.props.url} failed`, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="p-4 text-red-500">
          <h2>The widget could not be loaded.</h2>
          <p className="text-sm">{this.state.error.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Renders a widget exposed by a module federation remote. The lazy component is created once per
 * remote module: creating it on every render would remount the widget (and lose its state).
 */
function FederatedComponentProxy(props: {
  module: string;
  url: string;
  scope: string;
  inputData: any;
}) {
  const { module, url, scope } = props;
  const Component = useMemo(
    () =>
      module && url && scope
        ? React.lazy(() => loadRemoteModule(url, scope, module))
        : null,
    [module, url, scope],
  );

  if (!Component) {
    return <h2>No remote module specified</h2>;
  }

  return (
    <RemoteWidgetErrorBoundary key={`${scope}@${url}/${module}`} url={url}>
      <Suspense fallback={<div className="p-4">Loading...</div>}>
        <Component inputData={props.inputData} />
      </Suspense>
    </RemoteWidgetErrorBoundary>
  );
}

export default FederatedComponentProxy;
