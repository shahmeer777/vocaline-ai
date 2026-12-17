// Collect mono PCM in 64 ms frames. The output stays silent.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Float32Array(1024);
    this.index = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.frame[this.index++] = sample;
      if (this.index === this.frame.length) {
        this.port.postMessage(this.frame);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor("voice-capture", Capture);
