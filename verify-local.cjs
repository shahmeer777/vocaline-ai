const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const sample = await fetch("http://127.0.0.1:3210/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "I would like to book a dental checkup tomorrow at three P M.",
      }),
    });
    assert.equal(sample.status, 200);
    const speech = Buffer.from(await sample.arrayBuffer()).toString("base64");
    const yes = await fetch("http://127.0.0.1:3210/api/voice", {
      method: "POST",
      body: JSON.stringify({ text: "Yes, it's good, it's good." }),
    });
    const confirm = Buffer.from(await yes.arrayBuffer()).toString("base64");
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 140));
    });
    await p.addInitScript(() => {
      window.played = 0;
      window.cut = 0;
      const originalStart = AudioBufferSourceNode.prototype.start,
        originalStop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.played++;
        return originalStart.apply(this, args);
      };
      AudioBufferSourceNode.prototype.stop = function (...args) {
        window.cut++;
        return originalStop.apply(this, args);
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext(),
          dest = ctx.createMediaStreamDestination();
        window.clickNoise = () => {
          const o = ctx.createOscillator();
          o.connect(dest);
          o.start();
          o.stop(ctx.currentTime + 0.05);
        };
        window.playSpeech = async (encoded) => {
          const source = ctx.createBufferSource();
          source.buffer = await ctx.decodeAudioData(
            Uint8Array.from(atob(encoded), (x) => x.charCodeAt(0)).buffer,
          );
          source.connect(dest);
          source.start();
        };
        return dest.stream;
      };
    });
    await p.goto("http://127.0.0.1:3210/", { waitUntil: "networkidle" });
    for (const id of ["faq", "demo"]) {
      await p.locator('nav a[href="#' + id + '"]').click();
      await p.waitForTimeout(1800);
      const y = (await p.locator("#" + id).boundingBox()).y;
      console.log(id, y, await p.locator("html").getAttribute("class"));
      assert(y > 65 && y < 220);
    }
    await p.getByText("Home Cleaning", { exact: true }).first().click();
    await p.getByText("Start voice call", { exact: true }).click();
    await p.waitForFunction(() => window.played === 1);
    await p.evaluate(async () => {
      window.clickNoise();
    });
    await p.getByText("Listening…", { exact: true }).waitFor();
    assert.equal(await p.evaluate(() => window.cut), 0);
    assert.match(await p.locator(".assistant").innerText(), /Nora.*FreshNest/);
    const question = await fetch("http://127.0.0.1:3210/api/voice", {
      method: "POST",
      body: JSON.stringify({ text: "How are you?" }),
    });
    await p.evaluate(
      (data) => window.playSpeech(data),
      Buffer.from(await question.arrayBuffer()).toString("base64"),
    );
    await p.locator(".assistant").filter({ hasText: "doing well" }).waitFor();
    console.log(await p.locator(".messages").innerText());
    await p.getByRole("button", { name: "End call" }).click();
    await p.evaluate(() => {
      window.played = window.cut = 0;
    });
    await p.getByText("Dental Clinic", { exact: true }).first().click();
    await p.getByText("Start voice call", { exact: true }).first().click();
    await p.waitForFunction(() => window.played === 1);
    await p.evaluate((data) => window.playSpeech(data), speech);
    await p.waitForFunction(() => window.cut === 1, null, { timeout: 3000 });
    await p.waitForFunction(() => window.played === 3);
    console.log(await p.locator(".messages").innerText());
    await p.evaluate((data) => window.playSpeech(data), confirm);
    await p.waitForFunction(() => window.cut === 2, null, { timeout: 3000 });
    await p
      .locator(".assistant")
      .filter({ hasText: /time you want/i })
      .waitFor();
    console.log(await p.locator(".messages").innerText());
    await p.getByRole("button", { name: "End call" }).click();
  } finally {
    await b.close();
  }
})();
