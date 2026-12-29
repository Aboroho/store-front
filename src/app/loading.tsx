export default function RootLoading() {
  return (
    <div className="container-page py-10 md:py-16" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="animate-pulse">
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="mt-4 h-8 w-64 max-w-full rounded bg-muted" />
        <div className="mt-3 h-4 w-80 max-w-full rounded bg-muted" />
        <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index}>
              <div className="aspect-[3/4] rounded-[3px] bg-muted" />
              <div className="mt-3 h-3.5 w-3/4 rounded bg-muted" />
              <div className="mt-2 h-3 w-1/3 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
