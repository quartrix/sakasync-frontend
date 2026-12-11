import { EmptyState } from "../../components/PageStates";

export default function AdminPlaceholderPage() {
  return (
    <div className="mx-auto flex min-h-[60dvh] w-full max-w-6xl flex-col px-5 py-6 md:px-8">
      <EmptyState
        title="Coming soon"
        text="This admin page has not been built yet."
      />
    </div>
  );
}
