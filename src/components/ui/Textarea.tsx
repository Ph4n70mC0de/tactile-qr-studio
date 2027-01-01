import * as React from "react"
import { cn } from "@/src/lib/utils"

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-[108px] w-full rounded-xl px-4 py-3 text-base sm:text-sm placeholder:text-[#747ba0]",
          "cyber-input outline-none transition-all duration-200 resize-none",
          error && "border-rose-400/75 text-rose-200 focus:border-rose-400 focus:shadow-[0_0_0_2px_rgba(244,63,94,0.28),0_0_20px_rgba(244,63,94,0.28)]",
          "disabled:cursor-not-allowed disabled:opacity-45",
          className
        )}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
