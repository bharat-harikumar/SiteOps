import { NotFound } from "@/components/ui/NotFound";

// Outside the app's own frame there is no menu, so this fills the screen.
export default function RootNotFound() {
  return (
    <main className="safe-area-top safe-area-bottom grid min-h-dvh items-center px-5">
      <NotFound />
    </main>
  );
}
