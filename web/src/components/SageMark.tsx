/** A sage leaf whose veins are a small reporting tree. */
export default function SageMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 text-accent ${className}`}
    >
      <path d="M4 20C3 10 9 3 20 4c1 11-6 17-16 16Z" />
      <path d="M4 20 14.2 9.8M8.3 15.7V10.8M11.6 12.4H16" />
      <g fill="currentColor" stroke="none">
        <circle cx="14.6" cy="9.4" r="1.5" />
        <circle cx="8.3" cy="10.2" r="1.3" />
        <circle cx="16.5" cy="12.4" r="1.3" />
      </g>
    </svg>
  );
}
