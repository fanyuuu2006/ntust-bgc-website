import { ListFilter } from "lucide-react";
import { AnchoredPopover } from "@/components/ui/AnchoredPopover";
import { cn } from "@/utils/className";

type QueryFilterDisclosureProps = React.HTMLAttributes<HTMLDivElement> & {
  children: React.ReactNode;
  label?: string;
  panelClassName?: string;
  preserveDraft?: boolean;
};

export function QueryFilterDisclosure({
  children,
  className,
  label = "篩選",
  panelClassName,
  preserveDraft = false,
  ...props
}: QueryFilterDisclosureProps) {
  return (
    <div className={cn("contents lg:block", className)} {...props}>
      <AnchoredPopover
        trigger={<><ListFilter aria-hidden="true" className="size-4 shrink-0" />{label}</>}
        triggerProps={{ className: "w-full shrink-0 whitespace-nowrap lg:w-auto" }}
        panelClassName={panelClassName}
        resetFormOnOpen={!preserveDraft}
      >
        {children}
      </AnchoredPopover>
    </div>
  );
}
