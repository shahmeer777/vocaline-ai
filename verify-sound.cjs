const { chromium } = require("playwright-core");
(async () => {
  let b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ reducedMotion: "no-preference" });
    p.on("pageerror", (e) => console.log("error", e.message));
    await p.addInitScript(() => {
      window.peaks = [];
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...args) {
        if (dest === this.context.destination) {
          const a = this.context.createAnalyser();
          connect.call(this, a);
          const i = window.peaks.push(0) - 1,
            arr = new Float32Array(512);
          const t = setInterval(() => {
            a.getFloatTimeDomainData(arr);
            window.peaks[i] = Math.max(window.peaks[i], ...arr);
            if (this.context.state === "closed") clearInterval(t);
          }, 20);
        }
        return connect.call(this, dest, ...args);
      };
      navigator.mediaDevices.getUserMedia = async () => {
        throw new Error("denied");
      };
    });
    await p.goto("http://127.0.0.1:3210", { waitUntil: "networkidle" });
    await p.locator(".sample").click();
    await p.waitForFunction(
      () =>
        window.peaks[0] > 0.01 &&
        Number(
          document
            .querySelector(".voiceMark")
            .style.getPropertyValue("--energy"),
        ) > 0,
    );
    console.log("Reactive audio OK");
    await p.locator(".sample").click();
    const click = (s) => p.getByText(s, { exact: true }).first().click();
    await click("Start voice call");
    await p.getByText(/Microphone unavailable/).waitFor({ timeout: 18000 });
    await p.locator(".composer input").fill("Opening hours?");
    await p.locator(".composer button").click();
    await p.waitForFunction(() => window.peaks[4] > 0.01);
    await p.getByRole("button", { name: "End call" }).click();
    console.log(
      "Peaks: sample, ring x2, greeting, spoken reply",
      await p.evaluate(() => window.peaks),
    );
  } finally {
    await b.close();
  }
})();
