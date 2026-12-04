import { useEffect, useState, type ReactNode } from "react";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useWidthMode } from "@/hooks/use-width-mode";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./AppSidebar";
import { CommandMenu } from "./CommandMenu";
import { Breadcrumbs } from "./Breadcrumbs";
import { TopBar } from "./TopBar";

// The persistent app frame and mobile navigation drawer.
export function AppShell({ children }: { children: ReactNode }) {
  const [mobileNav, setMobileNav] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const { wide, toggle: toggleWidth } = useWidthMode();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCmdkOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-screen">
      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="w-60 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <AppSidebar onNavigate={() => setMobileNav(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-screen flex-col">
        <TopBar
          onMenu={() => setMobileNav(true)}
          onSearch={() => setCmdkOpen(true)}
          wide={wide}
          onToggleWidth={toggleWidth}
        />
        <main
          className={cn(
            "mx-auto w-full min-w-0 flex-1 px-4 py-4 md:px-6 md:py-6",
            wide ? "max-w-none" : "max-w-[1240px]",
          )}
        >
          <Breadcrumbs />
          {children}
        </main>
      </div>

      <CommandMenu open={cmdkOpen} onOpenChange={setCmdkOpen} />
    </div>
  );
}
