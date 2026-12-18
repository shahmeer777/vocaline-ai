const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  try {
    const p = await browser.newPage({ reducedMotion: "reduce" }),
      sent = [];
    p.on("pageerror", (e) => console.log(e.message));
    p.on("request", (r) => {
      if (r.url().endsWith("/api/chat"))
        sent.push(r.postDataJSON().messages.at(-1).content);
    });
    await p.route("**/api/transcribe", (route) =>
      route.fulfill({ json: { available: false } }),
    );
    await p.addInitScript(() => {
      window.SpeechRecognition = class {
        start() {
          window.mock = this;
        }
        abort() {
          this.onend();
        }
      };
    });
    await p.goto("http://127.0.0.1:3210", { waitUntil: "networkidle" });
    const click = (s) => p.getByText(s, { exact: true }).first().click();
    await click("Start voice call");
    await p.getByText("Speaking…", { exact: true }).waitFor();
    assert.equal(
      await p.evaluate(() => Boolean(window.mock)),
      false,
      "Greeting must finish before recognition starts",
    );
    await p.waitForFunction(() => window.mock?.continuous);
    const emit = (parts) =>
      p.evaluate(
        (a) =>
          mock.onresult({
            results: a.map(([transcript, isFinal]) =>
              Object.assign([{ transcript }], { isFinal }),
            ),
          }),
        parts,
      );
    await emit([["I want", false]]);
    await emit([["I want to book", true]]);
    await p.waitForTimeout(1450);
    assert.equal(sent.length, 0);
    await emit([
      ["I want to book", true],
      ["a check-up Tuesday at 3pm", true],
    ]);
    await p.waitForTimeout(2700);
    assert.equal(
      await p.locator(".messages .user").first().innerText(),
      "I want to book a check-up Tuesday at 3pm",
    );
    await p.getByText("Listening…").waitFor();
    await p.locator(".voiceDraft input").check();
    await emit([["My name is Alex Green", true]]);
    await p.waitForTimeout(2800);
    assert.equal(await p.locator(".messages .user").count(), 1);
    await emit([
      ["My name is Alex Green", true],
      ["my phone number is (202) 555-0142", true],
    ]);
    await click("Send");
    await p.getByText(/spelled A, L, E, X/).waitFor();
    for (let i = 0; i < 4; i++) {
      await p.getByText("Appointment history (0)").waitFor();
      const count = await p.locator(".messages .assistant").count();
      await emit([["Yes, it's good, it's good", true]]);
      await click("Send");
      await p
        .locator(".messages .assistant")
        .nth(count)
        .waitFor({ timeout: 15000 });
      console.log(await p.locator(".messages .assistant").last().innerText());
    }
    await p.getByText("Appointment history (1)").waitFor({ timeout: 5000 });
    await p.getByRole("button", { name: "End call" }).click();
    await p.reload({ waitUntil: "networkidle" });
    await click("Appointment history (1)");
    console.log(sent, await p.locator(".bookings article").innerText());
    p.on("dialog", (d) => d.accept());
    await click("Cancel appointment");
    await p
      .locator(".bookings article")
      .getByText(/Cancelled/)
      .waitFor();
    await click("Clear demo history");
    assert.equal(await p.locator(".bookings article").count(), 0);
  } finally {
    await browser.close();
  }
})();
