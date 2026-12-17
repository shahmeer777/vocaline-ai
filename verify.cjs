const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  sharp = require("sharp");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  try {
    for (const width of [1440, 390]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await p.goto("http://127.0.0.1:3210", { waitUntil: "networkidle" });
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(1200);
      const snap = async (name) =>
        sharp(await p.screenshot({ caret: "initial" }))
          .resize(Math.min(width, 970))
          .toFile(".next/" + name + width + ".jpg");
      await snap("home");
      console.log(
        width,
        errors.slice(0, 2),
        await p.evaluate(() => [
          document.body.scrollWidth,
          document.querySelector("h1")?.offsetWidth,
        ]),
      );
      p.setDefaultTimeout(5000);
      const click = (s) => p.getByText(s, { exact: true }).first().click();
      await click("Try Live Demo");
      await snap("studio");
      const names = [
        "BrightSmile Dental",
        "Oakwood Family Care",
        "FreshNest Cleaning",
        "Precision Auto Spa",
        "Comfort Air Solutions",
        "Summit Plumbing",
        "Studio Belle",
        "Westbrook Realty",
      ];
      assert.equal(await p.locator(".industryList button").count(), 8);
      for (const i of [1, 2, 3, 4, 5, 6, 7, 0]) {
        if (width === 390)
          await p.locator(".industryPicker select").selectOption(String(i));
        else await p.locator(".industryList button").nth(i).click();
        assert.equal(await p.locator(".agentTitle span").innerText(), names[i]);
      }
      await click("Try text chat");
      await p.route("**/api/chat", (r) => r.fulfill({ body: "Check-up $95" }));
      await click("How much is a check-up?");
      await p.locator(".assistant").filter({ hasText: "$95" }).waitFor();
      await p.locator(".prompts").waitFor();
      await p
        .locator(".composer input")
        .fill(
          "My name is Sarah Jones, (202) 555-0142. I need a check-up tomorrow at 3pm.",
        );
      await p.locator(".composer button").click();
      await p.locator(".prompts").waitFor();
      console.log(await p.locator("dd").allInnerTexts());
      assert.deepEqual(
        await (await p.locator("dd").allInnerTexts()).slice(0, 4),
        ["Sarah Jones", "(202) 555-0142", "Check-up", "tomorrow at 3pm"],
      );
      await p
        .locator(".studio")
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
      await snap("demo");
      await click("Start over");
      await click("Start voice call");
      await p.waitForTimeout(450);
      await click("Mute");
      await click("Unmute");
      await p.getByRole("button", { name: "End call" }).click();
      await click("Try text chat");
      await click("Book an appointment");
      await click("Check-up");
      const confirm = () =>
        p.locator(".prompts").getByText("Yes, that’s right").click();
      await confirm();
      await click("Tomorrow at 3pm");
      await confirm();
      await click("My name is Alex Green");
      await confirm();
      await click("(202) 555-0142");
      await confirm();
      await p
        .locator(".assistant")
        .filter({ hasText: "practice request is saved" })
        .waitFor();
      assert.deepEqual(
        await (await p.locator("dd").allInnerTexts()).slice(0, 4),
        ["Alex Green", "(202) 555-0142", "Check-up", "Tomorrow at 3pm"],
      );
      await p.locator("summary").first().click();
      await p.route("**/api/consultation", (r) =>
        r.fulfill({ json: { ok: true } }),
      );
      await p.locator("header .btn").click();
      await p.locator("dialog form button").click();
      assert((await p.locator("dialog input:invalid").count()) > 0);
      for (const [n, v] of Object.entries({
        name: "Test Visitor",
        email: "demo@example.com",
        business: "Browser test",
        time: "Tuesday morning",
      }))
        await p.locator("input[name=" + n + "]").fill(v);
      await p.locator("dialog form button").click();
      await p.getByText("Request received.").waitFor();
      console.log(width, "complete", errors);
      assert.equal(errors.length, 0);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
