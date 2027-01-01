import * as React from "react"
import { cn } from "@/src/lib/utils"

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  pressed?: boolean;
  glow?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, pressed, glow = false, children, onPointerMove, onPointerLeave, ...props }, ref) => {
    const localRef = React.useRef<HTMLDivElement | null>(null);

    const setMergedRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        localRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
        }
      },
      [ref]
    );

    const handlePointerMove = React.useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType !== "mouse") return;
        const el = localRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          el.style.setProperty("--pointer-x", `${x}px`);
          el.style.setProperty("--pointer-y", `${y}px`);
        }
        onPointerMove?.(e);
      },
      [onPointerMove]
    );

    const handlePointerLeave = React.useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const el = localRef.current;
        if (el) {
          el.style.removeProperty("--pointer-x");
          el.style.removeProperty("--pointer-y");
        }
        onPointerLeave?.(e);
      },
      [onPointerLeave]
    );

    return (
      <div
        ref={setMergedRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={cn(
          "group/card relative rounded-2xl p-6 transition-all duration-300",
          pressed
            ? "bg-neu-recessed shadow-neu-pressed neu-border"
            : "cyber-card",
          className
        )}
        {...props}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl cyber-spotlight opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
        />

        {glow && (
          <>
            {/* Top traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-3.5 inset-x-6 h-7 flex items-center justify-center"
            >
              <div className="cyber-beam-x relative w-[64%] h-full">
                <span className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1px] bg-gradient-to-r from-transparent via-violet-200 to-transparent" />
                <span className="absolute left-[14%] right-[14%] top-1/2 -translate-y-1/2 h-[8px] rounded-full bg-gradient-to-r from-transparent via-purple-500/80 to-transparent blur-[6px]" />
              </div>
            </div>

            {/* Bottom traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-3.5 inset-x-6 h-7 flex items-center justify-center"
            >
              <div
                className="cyber-beam-x relative w-[58%] h-full"
                style={{ animationDelay: "1.8s", animationDirection: "reverse" }}
              >
                <span className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1px] bg-gradient-to-r from-transparent via-fuchsia-300/95 to-transparent" />
                <span className="absolute left-[16%] right-[16%] top-1/2 -translate-y-1/2 h-[8px] rounded-full bg-gradient-to-r from-transparent via-violet-500/75 to-transparent blur-[6px]" />
              </div>
            </div>

            {/* Left traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-3.5 inset-y-6 w-7 flex items-center justify-center"
            >
              <div
                className="cyber-beam-y relative h-[52%] w-full"
                style={{ animationDelay: "0.9s" }}
              >
                <span className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1px] bg-gradient-to-b from-transparent via-purple-300/90 to-transparent" />
                <span className="absolute top-[16%] bottom-[16%] left-1/2 -translate-x-1/2 w-[8px] rounded-full bg-gradient-to-b from-transparent via-purple-500/70 to-transparent blur-[6px]" />
              </div>
            </div>

            {/* Right traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-3.5 inset-y-6 w-7 flex items-center justify-center"
            >
              <div
                className="cyber-beam-y relative h-[54%] w-full"
                style={{ animationDelay: "2.4s", animationDirection: "reverse" }}
              >
                <span className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1px] bg-gradient-to-b from-transparent via-violet-200/90 to-transparent" />
                <span className="absolute top-[14%] bottom-[14%] left-1/2 -translate-x-1/2 w-[8px] rounded-full bg-gradient-to-b from-transparent via-fuchsia-500/65 to-transparent blur-[6px]" />
              </div>
            </div>
          </>
        )}
        {children}
      </div>
    )
  }
)
Card.displayName = "Card"

export { Card }
