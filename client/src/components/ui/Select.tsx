import { forwardRef, type SelectHTMLAttributes } from "react";
import { cn } from "../../utils/classes";

const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    {...props}
    ref={ref}
    className={cn("dui-select dui-select-bordered pulse-select", className)}
  />
));
Select.displayName = "Select";

export { Select };
