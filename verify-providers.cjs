const ts = require("typescript"),
  fs = require("fs"),
  assert = require("node:assert/strict");
require.extensions[".ts"] = (mod, path) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    path,
  );
const { POST } = require("./src/app/api/chat/route.ts");
(async () => {
  process.env.GEMINI_API_KEY = "google-test";
  process.env.GROQ_API_KEY = "groq-test";
  process.env.OPENAI_API_KEY = "never";
  const calls = [];
  let limited = false;
  global.fetch = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push({ url, body, headers: opts.headers });
    if (limited) return new Response(null, { status: 429 });
    return url.includes("googleapis")
      ? Response.json({
          candidates: [
            { finishReason: "STOP", content: { parts: [{ text: "Google" }] } },
          ],
        })
      : Response.json({
          choices: [{ finish_reason: "stop", message: { content: "Groq" } }],
        });
  };
  const messages = [
    { role: "assistant", content: "Hi" },
    { role: "user", content: "A checkup please" },
    { role: "assistant", content: "What day?" },
    { role: "user", content: "What are your hours?" },
  ];
  async function run() {
    return (
      await POST(
        new Request("http://localhost/api/chat", {
          method: "POST",
          body: JSON.stringify({ id: 0, messages }),
        }),
      )
    ).text();
  }
  assert.equal(await run(), "Google");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers["x-goog-api-key"], "google-test");
  assert.deepEqual(
    calls[0].body.contents.map((m) => m.role),
    ["user", "model", "user"],
  );
  const mock = global.fetch;
  global.fetch = async () =>
    Response.json({
      candidates: [
        {
          finishReason: "STOP",
          content: {
            parts: [
              {
                text: "Hi! I’m Amelia at BrightSmile Dental. We open at eight.",
              },
            ],
          },
        },
      ],
    });
  assert.equal(await run(), "We open at eight.");
  global.fetch = (url, opts) =>
    url.includes("googleapis")
      ? Promise.resolve(new Response(null, { status: 429 }))
      : mock(url, opts);
  assert.equal(await run(), "Groq");
  assert.equal(calls[1].body.model, "openai/gpt-oss-20b");
  assert.equal(calls[1].headers.Authorization, "Bearer groq-test");
  global.fetch = mock;
  limited = true;
  assert.match(await run(), /open/i);
  assert.equal(calls.length, 4);
  assert(!calls.some((c) => c.url.includes("api.openai.com")));
  delete process.env.OPENAI_API_KEY;
  delete process.env.GROQ_API_KEY;
  delete process.env.GEMINI_API_KEY;
  assert.match(await run(), /open/i);
  assert.equal(calls.length, 4);
  console.log("Offline provider routing checks passed");
})();
