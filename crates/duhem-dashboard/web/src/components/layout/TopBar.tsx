import { Maximize2, Menu, Minimize2, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { BrandMark } from "./BrandMark";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";
import { ThemeToggle } from "./ThemeToggle";

export function TopBar({
  onMenu,
  onSearch,
  wide,
  onToggleWidth,
}: {
  onMenu: () => void;
  onSearch: () => void;
  wide: boolean;
  onToggleWidth: () => void;
}) {
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-2 px-4 md:px-6">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onMenu}
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </Button>
        <BrandMark asHeading />
        <nav aria-label="Primary navigation" className="ml-3 hidden gap-1 md:flex">
          {NAV.map(({ to, label, match }) => (
            <Link
              key={to}
              to={to}
              aria-current={match(pathname) ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-md px-3 text-[0.9375rem] hover:bg-accent",
                match(pathname) ? "bg-secondary font-semibold" : "text-muted-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onSearch}
            aria-label="Search"
            className="gap-2 text-muted-foreground"
          >
            <Search className="size-4" />
            <span className="hidden sm:inline">Search…</span>
            <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] leading-5 sm:inline">
              ⌘K
            </kbd>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            onClick={onToggleWidth}
            aria-pressed={wide}
            aria-label={wide ? "Use centered width" : "Use full width"}
            title={wide ? "Centered width" : "Full width"}
          >
            {wide ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
