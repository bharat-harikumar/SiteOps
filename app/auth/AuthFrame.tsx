import type { ReactNode } from "react";

/**
 * Signed-out screens: what this is, then one card. Side by side on larger screens.
 * On a phone the top stays put, half of sign-in above the middle: centred, the
 * fields would jump away from the thumb when an error appears.
 */
export function AuthFrame({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh content-start gap-7 px-6 pb-8 pt-[max(2rem,calc(50svh-13.25rem))] lg:grid-cols-2 lg:content-stretch lg:gap-0 lg:p-0">
      <div className="px-6 text-center lg:grid lg:content-center lg:bg-linear-150 lg:from-tile lg:to-tile-edge lg:p-20 lg:text-left lg:text-on-tile">
        <h1 className="text-[2.75rem] font-medium leading-[1.08] tracking-tight lg:text-6xl">{title}</h1>
        <div className="mx-auto mt-2.5 max-w-sm text-lg leading-snug opacity-90 lg:mx-0">{intro}</div>
      </div>
      <div className="mx-auto grid w-full max-w-md lg:content-center lg:p-8">{children}</div>
    </div>
  );
}
