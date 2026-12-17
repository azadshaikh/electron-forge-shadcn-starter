import { cn } from "cn"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-5 w-fit min-w-5 shrink-0 items-center justify-center gap-1 rounded-[0.32rem] border border-border bg-background px-1 font-sans text-[0.72rem] leading-none font-medium whitespace-nowrap text-muted-foreground shadow-[0_1px_0_var(--input)] select-none [&_svg:not([class*='size-'])]:size-3",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex flex-wrap items-center gap-[0.2rem]", className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
