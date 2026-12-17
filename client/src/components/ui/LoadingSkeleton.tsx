import { cn } from "../../utils/classes";

interface LoadingSkeletonProps {
  className?: string;
  variant?: "text" | "circular" | "rectangular";
  width?: string | number;
  height?: string | number;
}

export default function LoadingSkeleton({
  className,
  variant = "text",
  width,
  height,
}: LoadingSkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-surface-variant/50 relative overflow-hidden",
        variant === "circular" && "rounded-full",
        variant === "text" && "rounded",
        variant === "rectangular" && "rounded-md",
        className,
      )}
      style={{
        width,
        height: height || (variant === "text" ? "1em" : undefined),
      }}
    >
      {/* Shimmer effect overlay */}
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
    </div>
  );
}
