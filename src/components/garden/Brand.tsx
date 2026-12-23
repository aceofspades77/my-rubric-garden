/** The Rubric Garden mark: a small flower on a stem. Same drawing as the favicon. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <path d="M32 58V30" className="stroke-primary" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M32 42c-10 0-16-6-16-15 10 0 16 6 16 15z" className="fill-primary" />
      <path d="M32 36c10 0 16-6 16-15-10 0-16 6-16 15z" className="fill-primary/70" />
      <circle cx="32" cy="14" r="8" className="fill-own" />
      <circle cx="32" cy="14" r="3" className="fill-background" />
    </svg>
  );
}
