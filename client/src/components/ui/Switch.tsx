import { cn } from "../../utils/classes";

type SwitchProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "role" | "defaultChecked" | "checked"
> & { checked: boolean };

export default function Switch({ className, ...props }: SwitchProps) {
  return (
    <input
      {...props}
      type="checkbox"
      role="switch"
      aria-checked={props.checked}
      className={cn("dui-toggle dui-toggle-primary pulse-switch", className)}
    />
  );
}
