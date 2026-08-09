import { cn } from "@/lib/utils";

export function ScoreStars({
  score,
  className,
}: {
  score: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(5, Math.round(score)));
  return (
    <div
      className={cn("flex items-center gap-0.5 text-amber-300", className)}
      aria-label={`${clamped} out of 5 stars`}
      title={`${clamped}/5`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < clamped ? "opacity-100" : "opacity-25"}>
          ★
        </span>
      ))}
    </div>
  );
}
