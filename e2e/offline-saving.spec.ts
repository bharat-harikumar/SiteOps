import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures/tools";

// The real service worker, with the server answered from here. Driven from a
// page without app code, so nothing else talks to the worker.
const KEYS = { first: "11111111-1111-4111-8111-111111111111", second: "22222222-2222-4222-8222-222222222222" };

async function startWorker(page: Page) {
  await page.goto("/manifest.json");
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
}

/** A pretend server: who is signed in, whether there is signal, and what arrived. */
async function pretendServer(context: BrowserContext) {
  const server = { online: false, user: "anil" as string | null, status: 201, received: [] as string[] };
  await context.route("**/api/users/me", (route) =>
    server.online && server.user
      ? route.fulfill({ json: { success: true, data: { user: { id: server.user } } } })
      : server.online
        ? route.fulfill({ status: 401, json: { success: false } })
        : route.abort("internetdisconnected"),
  );
  await context.route("**/api/entries/labour", (route) => {
    if (!server.online) return route.abort("internetdisconnected");
    server.received.push(route.request().headers()["idempotency-key"]);
    return route.fulfill({
      status: server.status,
      json: server.status < 300 ? { success: true, data: {} } : { success: false, error: { message: "Work stage is not in the list" } },
    });
  });
  return server;
}

const signedInAs = (page: Page, userId: string | null) => ask(page, { type: "AUTH_CHANGED", userId });

/** Posts to the worker and waits for what it then tells every page. */
const ask = (page: Page, message: object) =>
  page.evaluate(
    (sent) =>
      new Promise<{ waiting: number; sent: number; notices: { id: string; message: string }[] }>((resolve) => {
        navigator.serviceWorker.addEventListener("message", (event) => resolve(event.data), { once: true });
        navigator.serviceWorker.startMessages();
        navigator.serviceWorker.controller!.postMessage(sent);
      }),
    message,
  );

const save = (page: Page, key: string | null) =>
  page.evaluate(async (id) => {
    try {
      const response = await fetch("/api/entries/labour", {
        method: "POST",
        headers: { "content-type": "application/json", ...(id ? { "Idempotency-Key": id } : {}) },
        body: JSON.stringify({ date: "2026-12-24" }),
      });
      return { status: response.status, body: await response.json() };
    } catch {
      return "no answer";
    }
  }, key);

test.describe("saving without signal", () => {
  test("is kept, survives an app update, and is sent once when signal is back", async ({ page, context }) => {
    const server = await pretendServer(context);
    await startWorker(page);
    await signedInAs(page, "anil");
    expect(await save(page, KEYS.first)).toEqual({ status: 202, body: { success: true, data: { queued: true } } });
    await save(page, KEYS.first); // Tapped twice.
    expect(await ask(page, { type: "OUTBOX_SEND" })).toMatchObject({ waiting: 1, sent: 0 });

    // An update: this worker goes, a new one takes over.
    await page.evaluate(async () => (await navigator.serviceWorker.ready).unregister());
    await startWorker(page);

    server.online = true;
    expect(await ask(page, { type: "OUTBOX_SEND" })).toMatchObject({ waiting: 0, sent: 1 });
    expect(server.received).toEqual([KEYS.first]);
    await ask(page, { type: "OUTBOX_SEND" });
    expect(server.received).toHaveLength(1);
  });

  test("never goes out as somebody else, and goes when its author is back", async ({ page, context }) => {
    const server = await pretendServer(context);
    await startWorker(page);
    await signedInAs(page, "anil");
    await save(page, KEYS.first);

    server.online = true;
    server.user = "ravi";
    expect(await signedInAs(page, "ravi")).toMatchObject({ waiting: 0, sent: 0 });
    expect(server.received).toEqual([]);

    server.user = "anil";
    expect(await signedInAs(page, "anil")).toMatchObject({ waiting: 0, sent: 1 });
    expect(server.received).toEqual([KEYS.first]);
  });

  test("a refused entry is reported until dismissed, also after closing the app", async ({ page, context }) => {
    const server = await pretendServer(context);
    await startWorker(page);
    await signedInAs(page, "anil");
    await save(page, KEYS.second);
    Object.assign(server, { online: true, status: 400 });
    await ask(page, { type: "OUTBOX_SEND" });

    await page.reload();
    const { notices } = await ask(page, { type: "OUTBOX_SEND" });
    expect(notices).toEqual([{ id: KEYS.second, message: expect.stringContaining("Work stage is not in the list") }]);
    await page.evaluate((id) => navigator.serviceWorker.controller!.postMessage({ type: "OUTBOX_DISMISS", id }), KEYS.second);
    await expect.poll(async () => (await ask(page, { type: "OUTBOX_SEND" })).notices).toEqual([]);
  });

  test("keeps a finished stage too, and says when it was tapped", async ({ page, context }) => {
    const server = await pretendServer(context);
    const keptAt: number[] = [];
    await context.route("**/api/sites/s1/stage-finished", (route) => {
      if (!server.online) return route.abort("internetdisconnected");
      keptAt.push(Number(route.request().headers()["x-kept-at"]));
      return route.fulfill({ json: { success: true, data: { saved: true } } });
    });
    await startWorker(page);
    await signedInAs(page, "anil");
    const before = Date.now();
    const status = await page.evaluate(async (key) => {
      const response = await fetch("/api/sites/s1/stage-finished", {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ stage: "Plastering", finishedOn: "2026-12-03" }),
      });
      return response.status;
    }, KEYS.first);
    expect(status).toBe(202);
    const after = Date.now();
    server.online = true;
    expect(await ask(page, { type: "OUTBOX_SEND" })).toMatchObject({ waiting: 0, sent: 1 });
    expect(keptAt).toHaveLength(1);
    expect(keptAt[0]).toBeGreaterThanOrEqual(before);
    expect(keptAt[0]).toBeLessThanOrEqual(after);
  });

  test("is not kept without a key, or when nobody is known to be signed in", async ({ page, context }) => {
    await pretendServer(context);
    await startWorker(page);
    await signedInAs(page, null);
    expect(await save(page, KEYS.first)).toBe("no answer");
    await signedInAs(page, "anil");
    expect(await save(page, null)).toBe("no answer");
  });
});

test.describe("what the person sees", () => {
  test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });

  test("a kept entry says so, instead of pretending it was saved", async ({ page, context, tools }) => {
    await context.route("**/_vercel/**", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
    await context.route("**/api/transfers", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 202, json: { success: true, data: { queued: true } } }) : route.continue(),
    );
    await context.route("**/api/entries/incidents", (route) =>
      route.fulfill({ status: 202, json: { success: true, data: { queued: true } } }),
    );
    await context.route(`**/api/forms/categories/*`, (route) =>
      route.fulfill({ json: { success: true, data: { subcategories: [{ subcategoryId: "s1", categoryId: "c", name: "Delay" }] } } }),
    );
    await context.route(`**/api/forms/categories`, (route) =>
      route.fulfill({ json: { success: true, data: [{ categoryId: "c", name: "Incident Type" }, { categoryId: "d", name: "Incident Severity" }] } }),
    );
    await page.goto(`/app/logs/new/${tools.categories.incident}?siteId=${tools.source}`);
    await page.getByRole("combobox", { name: "Incident type" }).click();
    await page.getByRole("option", { name: "Delay" }).click();
    await page.getByLabel("Description").fill("Rain stopped the pour");
    await page.getByRole("button", { name: "Save entry" }).click();
    await expect(page.getByRole("heading", { name: "Saved on this phone" })).toBeVisible();
    await expect(page.getByText("Entry saved")).toHaveCount(0);
    await page.getByRole("button", { name: "Add another" }).click();
    await expect(page.getByLabel("Description")).toHaveValue("");
  });
});
