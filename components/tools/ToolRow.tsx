"use client";

import { ChevronDown, Clock, Minus, Plus, Send } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import type { ToolDTO } from "@/lib/client/tools";

/** One kind of tool: how many are in the godown and out, where they are, and what can be done with them. */
export function ToolRow({
  tool,
  categoryName,
  sites,
  onAction,
}: {
  tool: ToolDTO;
  categoryName: string;
  sites: { siteId: string; name: string }[];
  onAction: (action: "send" | "add" | "remove" | "history") => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const atSites = tool.assignments.reduce((sum, item) => sum + item.qty, 0);
  return (
    <Card as="article">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h3 className="text-lg font-medium leading-tight tracking-tight">{tool.name}</h3>
          <p className="mt-0.5 text-sm text-ink-muted">{categoryName}</p>
        </div>
        <Button
          size="sm"
          icon={Send}
          className="shrink-0"
          disabled={tool.free < 1}
          aria-label={`Send to site: ${tool.name}`}
          onClick={() => onAction("send")}
        >
          Send
        </Button>
      </div>
      <div className="mt-2 flex items-center gap-5.5 text-sm text-ink-muted">
        <span>
          <b className="num text-xl font-medium text-ink">{tool.free}</b> in godown
        </span>
        <span>
          <b className="num text-xl font-medium text-ink">{atSites}</b> at sites
        </span>
        <IconButton
          bare
          label={`Locations and stock for ${tool.name}`}
          icon={ChevronDown}
          aria-expanded={open}
          aria-controls={id}
          className={`-mr-2.5 ml-auto [&_svg]:transition-transform ${open ? "[&_svg]:rotate-180" : ""}`}
          onClick={() => setOpen(!open)}
        />
      </div>
      <div id={id} hidden={!open} className="mt-2 border-t border-line pt-3">
        {tool.assignments.length === 0 && <p className="text-sm text-ink-muted">All of them are in the godown</p>}
        <ul>
          {tool.assignments.map((item) => (
            <li key={item.siteId}>
              <Link
                href={`/app/sites/${encodeURIComponent(item.siteId)}/tools`}
                className="flex min-h-11 items-center justify-between gap-3 [overflow-wrap:anywhere]"
              >
                <span className="min-w-0">{sites.find((site) => site.siteId === item.siteId)?.name ?? "Site"}</span>
                <span className="num font-medium">{item.qty}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2.25">
          <Button size="sm" variant="raised" icon={Plus} onClick={() => onAction("add")}>
            Add stock
          </Button>
          <Button size="sm" variant="raised" icon={Minus} disabled={tool.free === 0} onClick={() => onAction("remove")}>
            Remove damaged or lost
          </Button>
          <Button size="sm" variant="raised" icon={Clock} onClick={() => onAction("history")}>
            History
          </Button>
        </div>
      </div>
    </Card>
  );
}
