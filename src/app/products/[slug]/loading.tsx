/**
 * Product skeleton that mirrors the real layout — same grid, same 4:5 media ratio — so
 * the page does not jump when the content arrives.
 */
export default function ProductLoading() {
  return (
    <div className="container-page pt-4 md:pt-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading product</span>
      <div className="grid animate-pulse gap-6 md:grid-cols-2 md:gap-10 lg:gap-14">
        <div className="aspect-[4/5] w-full bg-muted" />
        <div className="pb-24 md:pb-0">
          <div className="h-3 w-20 bg-muted" />
          <div className="mt-3 h-8 w-3/4 bg-muted" />
          <div className="mt-3 h-4 w-1/2 bg-muted" />
          <div className="mt-5 h-6 w-28 bg-muted" />
          <div className="mt-8 flex gap-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="h-11 w-12 bg-muted" />
            ))}
          </div>
          <div className="mt-8 h-12 w-full bg-muted" />
        </div>
      </div>
    </div>
  );
}
