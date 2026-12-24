import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { profilePayload } from "./profilePayload";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

describe("profilePayload", () => {
  it("sends the stored values back when a prefilled form is saved unchanged", () => {
    const stored = { fullName: "Anita Nair", phone: "+91 555 0142", assignedRegion: "Kochi", designation: "Project manager" };
    expect(profilePayload(form(stored))).toEqual(stored);
  });

  it("leaves out fields that were never filled", () => {
    expect(profilePayload(form({ fullName: "Anita Nair", phone: "", assignedRegion: "  ", designation: "" }))).toEqual({
      fullName: "Anita Nair",
    });
  });

  it("the form starts from the loaded profile in every field it sends", () => {
    const source = readFileSync(path.join(__dirname, "ProfileDetailsForm.tsx"), "utf8");
    for (const field of ["fullName", "phone", "assignedRegion", "designation"]) {
      expect(source).toContain(`profile?.${field} ?? ''`);
    }
  });
});
