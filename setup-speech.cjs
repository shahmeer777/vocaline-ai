const fs = require("node:fs"),
  path = require("node:path");
const model = "Xenova/whisper-base",
  rev = "64da57285918e20ea79ea5c88eed7197933abaa8";
const root = path.resolve(".private/models", model);
fs.mkdirSync(path.join(root, "onnx"), { recursive: true });
Promise.all(
  [
    "onnx/encoder_model_quantized.onnx",
    "onnx/decoder_model_merged_quantized.onnx",
    "config.json",
    "generation_config.json",
    "preprocessor_config.json",
    "tokenizer.json",
    "tokenizer_config.json",
  ].map(async (file) => {
    const dest = path.join(root, file);
    if (fs.existsSync(dest)) return;
    for (let i = 0; i < 3; i++)
      try {
        const r = await fetch(
          "https://huggingface.co/" + model + "/resolve/" + rev + "/" + file,
        );
        if (!r.ok) throw Error(String(r.status));
        const bytes = Buffer.from(await r.arrayBuffer());
        if (file.endsWith(".json")) JSON.parse(bytes.toString());
        else if (bytes.length < 10000000) throw Error("Incomplete model");
        fs.writeFileSync(dest, bytes);
        console.log(file, bytes.length);
        return;
      } catch (e) {
        console.error(file, e.message);
        if (i === 2) process.exitCode = 1;
      }
  }),
);
