import { businesses } from "./src/lib/business.ts";
import { reply, extract } from "./src/lib/chat.ts";
import assert from "node:assert/strict";
const salon = businesses[6];
const messages = (...items) =>
  items.map((content) => ({ role: "user", content }));
const bad = "do you want to cook song";
console.log(reply(messages(bad), salon));
for (const b of businesses) {
  for (const junk of [
    bad,
    "I want a spaceship",
    "can you tell me a joke",
    "book a spaceship tomorrow",
    "do you want to fly",
  ]) {
    const m = messages(junk);
    assert.deepEqual(extract(m, b), {
      name: "",
      phone: "",
      service: "",
      date: "",
    });
    assert(!reply(m, b).includes(b.agent));
    assert.match(reply(m, b), /appointments at|catch that/);
  }
  for (const item of b.services) {
    const question = messages(
      "How much is " + item.split(/ (?:from )?(?:\$|\d)/)[0] + "?",
    );
    assert(reply(question, b).includes(item), item);
  }
}
for (const q of [
  "How much for a haircut?",
  "I need a trim tomorrow at 4pm",
  "Can I book a blowdry?",
  "do you do a dental check-up?",
]) {
  console.log(q, reply(messages(q), salon), extract(messages(q), salon));
}
const m = messages("I need a haircut tomorrow at 4pm");
assert.deepEqual(extract([...m, ...messages(bad)], salon), extract(m, salon));
assert(reply([...m, ...messages(bad)], salon).includes(salon.name));
