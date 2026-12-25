import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/*
 * Buttons.
 *
 * `default` is the strongest action on a screen: solid ink, a full pill. It
 * inverts to white in dark mode, so it stays the thing the eye lands on.
 * `brand` is the blue accent, for actions that continue the brand colour
 * (a link that acts as a button, a highlighted step).
 * `outline` and `ghost` recede: hairline border, or nothing but colour.
 *
 * Every variant presses: a 0.97 scale for the 120ms the pointer is down, so
 * the control answers the hand. Only transform and colour are transitioned.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold outline-none transition-[transform,color,background-color,border-color,box-shadow] duration-150 ease-out select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-ink text-ink-foreground hover:bg-ink-hover",
        brand: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/50 dark:bg-destructive/70 dark:focus-visible:ring-destructive/50",
        /* A secondary action: the surface itself with a hairline around it, so
           it never competes with the solid default. Transparent in both
           themes; a translucent fill in dark mode would read as a light pill. */
        outline:
          "border border-border bg-transparent text-foreground hover:border-stone-400 hover:bg-accent hover:text-accent-foreground dark:hover:border-stone-500",
        secondary: "bg-secondary text-secondary-foreground hover:bg-muted",
        ghost: "text-foreground hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/60",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

/* Sizes. The two standard heights are 36px in dense tables and 40px in forms. */
const buttonSizes = cva(
  "",
  {
    variants: {
      size: {
        default: "h-10 px-5 text-sm has-[>svg]:px-4",
        xs: "h-6 gap-1 px-2.5 text-xs has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3.5 text-[13px] has-[>svg]:px-3",
        lg: "h-12 px-7 text-base has-[>svg]:px-6",
        /* Icon-only controls stay round: the pill, with equal width and height. */
        icon: "size-9",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> &
  VariantProps<typeof buttonSizes> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant }), buttonSizes({ size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants, buttonSizes }
