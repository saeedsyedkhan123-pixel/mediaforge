import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-medium transition-all duration-200 cursor-pointer select-none disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_svg]:pointer-events-none [&_svg]:shrink-0 min-h-[44px] px-4",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-accent-foreground hover:brightness-110 active:scale-[0.98] font-semibold",
        outline:
          "border border-border-strong bg-transparent text-foreground hover:border-accent/60 hover:text-accent",
        ghost: "text-foreground hover:bg-white/5",
        secondary:
          "bg-surface-2 text-foreground hover:bg-white/10 border border-border",
        destructive:
          "bg-transparent text-danger border border-danger/40 hover:bg-danger/10",
      },
      size: {
        default: "h-11",
        sm: "h-9 rounded-xl min-h-[40px] px-3 text-sm",
        lg: "h-12 px-6 text-base rounded-2xl",
        icon: "size-11 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };