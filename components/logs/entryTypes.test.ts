import { expect, test } from "vitest";

import { entryTypeFromName } from "./entryTypes";

test.each([
  ["Labour", "labour"],
  ["MACHINERY/EQUIPMENT", "machinery"],
  ["Materials", "material"],
  ["Expenses", "expense"],
  ["Incident", "incident"],
  ["Scaffolding", null],
])("%s is %s", (name, type) => expect(entryTypeFromName(name)).toBe(type));
