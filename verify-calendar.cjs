const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3210";
const day = new Date(Date.now() + 40 * 86400000).toISOString().slice(0, 10);
const id = 5;
async function request(data) {
  const r = await fetch(base + "/api/appointments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, ...data }),
  });
  return { status: r.status, data: r.ok ? await r.json() : null };
}
async function test() {
  const get = async () =>
    (await request({ action: "availability", day })).data.slots;
  assert.equal((await request({ action: "list", day })).status, 401);
  const slots = await get();
  assert(slots.length >= 3);
  const [slot, other, target] = slots;
  const tokens = [
    crypto.randomUUID(),
    crypto.randomUUID(),
    crypto.randomUUID(),
  ];
  const name = "Test Calendar " + Date.now();
  const reserve = (token, slot) =>
    request({
      action: "book",
      token,
      name,
      phone: "2025550142",
      service: "Drain cleaning",
      slot,
    });
  let browser;
  try {
    const attempts = await Promise.all(
      tokens.slice(0, 2).map((t) => reserve(t, slot)),
    );
    assert.deepEqual(attempts.map((a) => a.status).sort(), [200, 409]);
    const token = tokens[attempts.findIndex((a) => a.status === 200)];
    assert.equal((await reserve(token, slot)).status, 200);
    assert.equal((await reserve(tokens[2], other)).status, 200);
    assert.equal(
      (await request({ action: "move", token, previous: slot, slot: other }))
        .status,
      409,
    );
    assert(!(await get()).includes(slot));
    console.log(
      "Access control, concurrent reservation, retry and move conflict passed",
    );
    browser = await chromium.launch({ channel: "chrome" });
    const p = await browser.newPage();
    await p.goto(base + "/calendar");
    await p.getByLabel("Training key").fill(process.env.TRAINING_SECRET);
    await p.getByText("Unlock calendar").click();
    await p.getByLabel("Go to date").fill(day);
    await p.getByLabel("Business").selectOption(String(id));
    const card = p.locator("article").filter({ hasText: name }).first();
    await card.getByText("Reschedule").click();
    await card.locator("select").selectOption(target);
    await card.getByText("Save time").click();
    await p.getByText(/Moved to/).waitFor();
    assert((await get()).includes(slot));
    assert(!(await get()).includes(target));
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    p.on("dialog", (d) => d.accept());
    await card.getByText("Cancel appointment").click();
    await p.getByText("Appointment cancelled.").waitFor();
    assert((await get()).includes(other));
    console.log("Calendar, reschedule, mobile layout and cancellation passed");
  } finally {
    if (browser) await browser.close();
    for (const token of tokens) {
      const { data } = await request({ action: "status", token });
      if (data && !data.cancelled)
        await request({ action: "cancel", previous: data.slot, token });
    }
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
