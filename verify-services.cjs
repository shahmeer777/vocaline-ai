const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
async function test() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    await page.goto("http://127.0.0.1:3210/#demo");
    await page.getByText("Try text chat", { exact: true }).click();
    const input = page.getByLabel("Message", { exact: true });
    async function say(text, expected) {
      await input.fill(text);
      await input.press("Enter");
      const reply = page.locator(".messages > div").last();
      await page.waitForFunction(
        (t) =>
          document.querySelector(".messages > div:last-child")
            ?.previousElementSibling?.textContent === t,
        text,
        { timeout: 15000 },
      );
      const answer = await reply.innerText();
      console.log(answer);
      assert.match(answer, expected);
    }
    await say("Oh yes, I'm up for checkups.", /check-up/i);
    await say(
      "Actually I am also thinking about teeth cleaning as well.",
      /check-up and teeth cleaning/i,
    );
    await say("yes both", /day and time/i);
    await say("What times are available on Tuesday?", /I can offer/i);
    await say("Tuesday at 1 am", /outside our hours/i);
    await say("1 pm", /Tuesday.*at 1 pm/i);
    await say("What time did I pick?", /Tuesday at 1 pm/i);
    await say("yes", /name/i);
    await say("Alex Green", /spelled/i);
    await say("yes", /number/i);
    await say("012-555-0124.", /0, 1, 2, 5, 5, 5, 0, 1, 2, 4|area code/i);
    await say("012-555-01234.", /0, 1, 2, 5, 5, 5, 0, 1, 2, 3, 4/);
    await say("012-555-01204.", /0, 1, 2, 5, 5, 5, 0, 1, 2, 0, 4/);
    await say("yes", /confirmed on our demo calendar/i);
    await page
      .getByText("Check-up and Teeth cleaning", { exact: true })
      .waitFor({ timeout: 3000 });
    await page.getByText("Appointment history (1)", { exact: true }).click();
    const row = await page.locator(".bookings article").innerText();
    assert.match(row, /Check-up and Teeth cleaning/i);
    assert.match(row, /01255501204/);
    console.log(row);
    page.on("dialog", (d) => d.accept());
    await page.getByText("Cancel appointment", { exact: true }).click();
    await page
      .locator(".bookings article")
      .getByText(/Cancelled/)
      .waitFor();
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
