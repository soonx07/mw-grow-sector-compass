import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import { useEffect, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { sectors } from "@/lib/sectors";
import { cn } from "@/lib/utils";

import { Logo } from "./Logo";
import { PillLink } from "./primitives";

const navLink =
  "inline-flex items-center gap-2 rounded-full px-1 py-2 text-base font-medium tracking-[-0.02em] transition-colors hover:text-accent data-[status=active]:text-accent";

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled ? "bg-background/95 py-3 text-foreground shadow-soft backdrop-blur-md" : "py-6 text-cream md:py-8",
      )}
    >
      <div className="site-container flex items-center justify-between gap-6">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-9 lg:flex">
          <Link to="/" activeOptions={{ exact: true }} className={navLink}>
            Home
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(navLink, "outline-hidden focus-visible:text-accent")}>
              Sectors <ChevronDown className="size-4 text-accent" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={12} className="w-64 rounded-2xl p-2">
              <DropdownMenuItem asChild className="rounded-xl px-3 py-2.5 text-[15px] font-medium">
                <Link to="/sectors">All sectors</Link>
              </DropdownMenuItem>
              {sectors.map((s) => (
                <DropdownMenuItem key={s.slug} asChild className="rounded-xl px-3 py-2.5 text-[15px]">
                  <Link to="/sectors/$slug" params={{ slug: s.slug }}>
                    {s.name}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Link to="/about" className={navLink}>
            About
          </Link>
          <Link to="/contact" className={navLink}>
            Contact
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <PillLink to="/dashboard" className="hidden sm:inline-flex">
              Dashboard
            </PillLink>
          ) : (
            <>
              <Link to="/auth" className={cn(navLink, "hidden px-3 sm:inline-flex")}>
                Login
              </Link>
              <PillLink to="/register" className="hidden sm:inline-flex">
                Join Now
              </PillLink>
            </>
          )}
          <Sheet>
            <SheetTrigger
              aria-label="Open menu"
              className="grid size-12 place-items-center rounded-full border border-foreground/15 bg-background text-foreground lg:hidden"
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-[86vw] max-w-sm bg-primary p-8 text-primary-foreground">
              <SheetTitle className="text-sm font-medium tracking-[0.04em] text-cream/60 uppercase">Menu</SheetTitle>
              <nav aria-label="Mobile" className="mt-6 flex flex-col gap-1 text-xl">
                <SheetClose asChild>
                  <Link to="/" className="py-2">
                    Home
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/sectors" className="py-2">
                    Sectors
                  </Link>
                </SheetClose>
                {sectors.map((s) => (
                  <SheetClose asChild key={s.slug}>
                    <Link to="/sectors/$slug" params={{ slug: s.slug }} className="py-1.5 pl-4 text-base text-cream/75">
                      {s.name}
                    </Link>
                  </SheetClose>
                ))}
                <SheetClose asChild>
                  <Link to="/about" className="py-2">
                    About
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/contact" className="py-2">
                    Contact
                  </Link>
                </SheetClose>
                {user ? (
                  <SheetClose asChild>
                    <Link to="/dashboard" className="py-2 text-accent">
                      Dashboard
                    </Link>
                  </SheetClose>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-primary-foreground/15 pt-5 text-base font-semibold">
                    <SheetClose asChild>
                      <Link to="/auth" className="flex min-h-14 items-center justify-center rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-3 py-3 text-primary-foreground transition-colors hover:bg-primary-foreground/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                        Login
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link to="/register" className="flex min-h-14 items-center justify-center rounded-xl border border-accent bg-accent px-3 py-3 text-accent-foreground shadow-soft transition-colors hover:bg-gold-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                        Join Now
                      </Link>
                    </SheetClose>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
