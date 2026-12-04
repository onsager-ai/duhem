import { ChevronRight } from "lucide-react";
import type { ReactElement } from "react";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function RecordedTooltip({ text, children }: { text: string; children: ReactElement }) {
  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent className="max-w-[min(28rem,calc(100vw-2rem))] whitespace-pre-wrap break-words text-start text-sm">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// A list description is independent of its row's navigation link. On touch,
// the native disclosure opens in place without following that link.
export function RecordedLine({ text }: { text: string }) {
  return (
    <details className="recorded-line min-w-0 text-sm font-normal text-muted-foreground">
      <RecordedTooltip text={text}>
        <summary className="flex min-w-0 cursor-pointer items-center gap-1 rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
          <span className="min-w-0 flex-1 truncate">{text}</span>
          <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
        </summary>
      </RecordedTooltip>
      <p className="whitespace-pre-wrap break-words py-1">{text}</p>
    </details>
  );
}
