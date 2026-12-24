import { CloudOff } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card, IconTile } from "@/components/ui/Surface";

/** Takes the place of a form whose save was kept on the phone. */
export function SavedOnPhone({ siteId, onAnother }: { siteId?: string; onAnother: () => void }) {
  return (
    <Card className="mx-auto w-full max-w-md px-5! py-8! text-center">
      <div role="status" className="grid justify-items-center gap-1.5">
        <IconTile icon={CloudOff} />
        <h2 className="mt-3 text-xl font-medium tracking-tight">Saved on this phone</h2>
        <p className="text-ink-muted">It sends by itself when you have signal.</p>
      </div>
      <div className="mt-6 grid gap-3">
        <Button onClick={onAnother}>Add another</Button>
        <ButtonLink variant="raised" href={siteId ? `/app/sites/${siteId}` : "/app/dashboard"}>
          {siteId ? "Back to site" : "Back to Home"}
        </ButtonLink>
      </div>
    </Card>
  );
}
