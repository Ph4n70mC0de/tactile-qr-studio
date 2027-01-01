import * as React from "react"
import { cn } from "@/src/lib/utils"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "icon" | "accent";
  size?: "default" | "sm" | "lg" | "icon";
  active?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", active = false, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center rounded-xl text-sm font-medium transition-[transform,border-color,box-shadow,background-color,color] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#151728] disabled:opacity-45 disabled:pointer-events-none select-none cursor-pointer touch-manipulation",
          active
            ? "cyber-pill-active font-semibold"
            : "cyber-button",
          variant === "accent" && !active && "text-neu-accent-bright font-semibold border-violet-400/35",
          variant === "icon" && !active && "text-neu-text hover:text-neu-accent-bright",
          size === "default" && "h-11 px-6 py-2",
          size === "sm" && "min-h-[40px] sm:min-h-[36px] px-4",
          size === "lg" && "h-14 px-8 text-base",
          size === "icon" && "h-11 w-11",
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }
