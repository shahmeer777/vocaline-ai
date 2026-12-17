const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = "http://127.0.0.1:3210";
async function check() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const q = "Is there parking in lot " + Date.now() + "?";
    const answer = "There's free parking near the west entrance.";
    page.on("dialog", (d) => d.accept());
    page.setDefaultTimeout(15000);
    await page.goto(url + "/training");
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const entry = btn(q);
    if (process.env.TRAINING_SECRET) {
      await page.locator('input[name="key"]').fill(process.env.TRAINING_SECRET);
      await btn("Unlock").click();
    }
    await page.locator("textarea").waitFor();
    console.log(await page.locator("small").innerText());
    await btn("Business profile & PDF").click();
    const original = await page.locator("textarea").inputValue();
    await page.locator("input[type=file]").setInputFiles("public/guides/0.pdf");
    await page.getByText(/Text added to the draft/).waitFor();
    assert(
      (await page.locator("textarea").inputValue())
        .slice(original.length)
        .includes("BrightSmile Dental"),
    );
    await btn("FAQs").click();
    const denied = await page.request.post(url + "/api/training", {
      data: { action: "list", id: 0 },
    });
    assert.equal(denied.status(), 401);
    await page.locator(".trainDesk input").fill(q);
    await page.locator("textarea").fill("Park by the front door.");
    await btn("Publish answer").click();
    await entry.click();
    await page.locator("textarea").fill(answer);
    await btn("Update answer").click();
    await btn("Publish answer").waitFor();
    await page.reload();
    if (process.env.TRAINING_SECRET) {
      await page.locator('input[name="key"]').fill(process.env.TRAINING_SECRET);
      await btn("Unlock").click();
    }
    await entry.waitFor();
    await page.locator("select").selectOption("1");
    await page.locator("textarea").waitFor();
    assert.equal(await entry.count(), 0);
    const demo = await browser.newPage();
    await demo.goto(url + "/#demo");
    await demo.getByText("Try text chat", { exact: true }).click();
    await demo.locator("#demo form input").fill(q);
    await demo.locator("#demo form input").press("Enter");
    await demo.getByText(answer, { exact: true }).waitFor();
    await page.locator("select").selectOption("0");
    await entry.click();
    await btn("Remove").click();
    await entry.waitFor({ state: "detached" });
    await page.setViewportSize({ width: 390, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(
      "Training, persistence, business separation, demo chat, removal and mobile width passed.",
    );
  } finally {
    await browser.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
