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
              className="pointer-events-none absolute -top-[3px] inset-x-4 h-[7px] overflow-hidden"
            >
              <span className="cyber-beam-x block mx-auto mt-[2px] w-[58%] h-[1px] bg-gradient-to-r from-transparent via-violet-200 to-transparent" />
              <span className="cyber-beam-x block mx-auto -mt-[3px] w-[38%] h-[5px] bg-gradient-to-r from-transparent via-purple-500/80 to-transparent blur-[4px]" />
            </div>

            {/* Bottom traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[3px] inset-x-4 h-[7px] overflow-hidden"
            >
              <span
                className="cyber-beam-x block mx-auto mt-[2px] w-[52%] h-[1px] bg-gradient-to-r from-transparent via-fuchsia-300/95 to-transparent"
                style={{ animationDelay: "1.8s", animationDirection: "reverse" }}
              />
              <span
                className="cyber-beam-x block mx-auto -mt-[3px] w-[34%] h-[5px] bg-gradient-to-r from-transparent via-violet-500/75 to-transparent blur-[4px]"
                style={{ animationDelay: "1.8s", animationDirection: "reverse" }}
              />
            </div>

            {/* Left traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[3px] inset-y-4 w-[7px] overflow-hidden"
            >
              <span
                className="cyber-beam-y block my-auto ml-[2px] h-[44%] w-[1px] bg-gradient-to-b from-transparent via-purple-300/90 to-transparent relative top-[28%]"
                style={{ animationDelay: "0.9s" }}
              />
              <span
                className="cyber-beam-y block my-auto -mt-[34%] h-[28%] w-[5px] bg-gradient-to-b from-transparent via-purple-500/65 to-transparent blur-[4px] relative top-[28%]"
                style={{ animationDelay: "0.9s" }}
              />
            </div>

            {/* Right traveling neon beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-[3px] inset-y-4 w-[7px] overflow-hidden"
            >
              <span
                className="cyber-beam-y block my-auto ml-[3px] h-[46%] w-[1px] bg-gradient-to-b from-transparent via-violet-200/90 to-transparent relative top-[27%]"
                style={{ animationDelay: "2.4s", animationDirection: "reverse" }}
              />
              <span
                className="cyber-beam-y block my-auto -mt-[34%] h-[30%] w-[5px] bg-gradient-to-b from-transparent via-fuchsia-500/60 to-transparent blur-[4px] relative top-[27%]"
                style={{ animationDelay: "2.4s", animationDirection: "reverse" }}
              />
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
