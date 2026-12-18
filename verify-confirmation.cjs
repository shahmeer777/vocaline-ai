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
const { reviewTurn, emptyReview } = require("./src/lib/confirmation.ts"),
  { businesses } = require("./src/lib/business.ts");
{
  const dental = businesses[0];
  const first = reviewTurn(
    emptyReview(),
    "Well, this is James, and I want you to book for a whitening treatment for my teeth.",
    dental,
    "",
  );
  assert.equal(first.review.details.name, "James");
  assert.equal(first.review.pending, "service");
  const follow = (text) => reviewTurn(first.review, text, dental, first.answer);
  const emphatic = "Yes, 100% what the fuck are you doing? Yes.";
  for (const text of [
    "We have 100%",
    "Yes, 100%",
    "one hundred percent",
    "I already said yes",
    emphatic,
  ]) {
    const result = follow(text);
    assert.equal(result.review.confirmed.service, "Whitening", text);
    assert.equal(result.review.pending, "name");
    assert.match(result.answer, /J, A, M, E, S/);
  }
  const second = follow("We have 100%");
  const third = reviewTurn(second.review, emphatic, dental, second.answer);
  assert.equal(third.review.confirmed.name, "James");
  assert.equal(third.review.asking, "date");
  assert.match(third.answer, /day and time/i);
  for (const text of [
    "I'm not 100% sure",
    "Yes, but no",
    "Do you charge 100% upfront?",
    "Yes, what are you doing, not whitening, yes",
  ]) {
    assert(!follow(text).review.confirmed.service, text);
  }
  assert.equal(
    follow("Yes, but I meant cleaning").review.details.service,
    "Teeth cleaning",
  );
}
{
  let state = emptyReview(),
    reply = "";
  const say = (s) => {
    const turn = reviewTurn(state, s, businesses[0], reply);
    state = turn.review;
    reply = turn.answer;
    return reply;
  };
  assert.match(say("Oh yes, I'm up for checkups."), /check-up/i);
  assert.match(
    say("Actually, I am also thinking about teeth cleaning as well."),
    /check-up and teeth cleaning/i,
  );
  for (const phrase of [
    "and check up and teeth cleaning both",
    "but teeth cleaning as well. So you have to, you know.",
    "No, it's not right. We talk about both of them.",
  ]) {
    assert.match(say(phrase), /check-up and teeth cleaning/i);
    assert.equal(state.details.name, "");
  }
  assert.match(
    say("two services, teeth cleaning and White Loon."),
    /other service/i,
  );
  assert.equal(state.missingService, true);
  assert.match(say("yes"), /other service/i);
  assert.match(say("Whitening"), /teeth cleaning and whitening/i);
  assert.match(say("yes"), /day and time/i);
  assert.equal(state.confirmed.service, "Teeth cleaning and Whitening");
  say("Tuesday at 10 am");
  say("yes");
  say("Alex Green");
  say("yes");
  say("202 555 0142");
  say("yes");
  assert(state.complete);
  assert.equal(state.details.service, "Teeth cleaning and Whitening");
  assert.match(say("Remove whitening"), /teeth cleaning/i);
  assert.equal(state.details.service, "Teeth cleaning");
  assert.equal(state.confirmed.name, "Alex Green");
  say("Just a checkup instead");
  assert.equal(state.details.service, "Check-up");
}
{
  const plumber = businesses[5];
  const start = reviewTurn(
    emptyReview(),
    "Well, I’m more interested in the drain cleaning service.",
    plumber,
    "",
  );
  assert.equal(start.review.pending, "service");
  const noise = reviewTurn(start.review, "Sorry?", plumber, start.answer);
  assert.equal(noise.review.pending, "service");
  for (const response of [
    "Oh, yeah.",
    "Well, yes!",
    "Uh, yep",
    "Oh yeah, that's right",
  ]) {
    const accepted = reviewTurn(noise.review, response, plumber, noise.answer);
    assert.equal(accepted.review.confirmed.service, "Drain cleaning");
    assert.equal(accepted.review.asking, "date");
    const days = reviewTurn(
      accepted.review,
      "So book an appointment for me. Tell me the days.",
      plumber,
      accepted.answer,
    );
    assert.match(days.answer, /Daily, 7 AM to 8 PM/);
    assert.equal(days.review.asking, "date");
    assert.equal(days.review.confirmed.service, "Drain cleaning");
    const date = reviewTurn(
      days.review,
      "Tuesday at 10 am",
      plumber,
      days.answer,
    );
    assert.equal(date.review.pending, "date");
  }
  assert(
    !reviewTurn(start.review, "Oh yeah, but no", plumber, start.answer).review
      .confirmed.service,
  );
}
let review = emptyReview(),
  last = "";
const guides = JSON.parse(
  require("node:child_process").execFileSync(process.execPath, [
    "starter-guides.cjs",
  ]),
);
for (const guide of guides) {
  for (const [question] of guide.faq) {
    const turn = reviewTurn(emptyReview(), question, businesses[guide.id], "");
    assert.equal(
      turn.answer,
      "",
      "FAQ intercepted by booking logic: " + question,
    );
  }
}
function turn(text, expected) {
  const item = reviewTurn(review, text, businesses[0], last);
  review = item.review;
  last = item.answer;
  console.log(text, "=>", last);
  if (expected) assert.match(last, expected);
}
turn(
  "My name is Alex Green, my phone number is 202 555 0142. I want to book a checkup Tuesday at 3pm.",
  /A, L, E, X/,
);
turn("No, it's Sam", /S, A, M/);
turn("Yes, it's good, it's good, it's good.", /2, 0, 2/);
turn("No, my number is (415) 555-0110", /4, 1, 5/);
turn("Correct", /check-up/);
turn("yes", /Tuesday at 3pm/i);
turn("Actually make it 4pm", /Tuesday at 4pm/i);
assert(!review.complete);
turn("yes", /practice request is saved/);
assert(review.complete);
turn("Actually my name is John", /J, O, H, N/);
assert(!review.complete);
turn("yes", /practice request is saved/);
review = emptyReview();
turn("Book an appointment", /service/);
turn("checkup", /right/);
turn("yes", /day and time/);
turn("Friday", /What time/);
turn("3pm", /Friday at 3pm/);
turn("yes", /name/);
turn("S H A H M E E R", /S, H, A, H/);
turn("yes", /number/);
turn("two zero two five five five zero one four two", /2, 0, 2/);
turn("no", /number/);
assert(!review.complete);

review = emptyReview();
turn(
  "Hello, I want to book an appointment for Tuesday at three in the afternoon.",
  /Tuesday at 3pm/,
);
review = emptyReview();
turn("How are you?", /doing well/);
review = emptyReview();
turn("My name is José", /J, O, S, É/);

review = emptyReview();
turn("Book whitening Monday at 10 am", /whitening/i);
turn("yes", /monday/i);
turn("yes", /name/i);
turn("Gustavo Fereng", /F, E, R, E, N, G/);
turn(
  "I don’t know. So Gustavo is right, but Firing should be F-I-R-I-N-G.",
  /Gustavo Firing/,
);
turn("Well, I said I-R-I-N-G, not E.", /F, I, R, I, N, G/);
assert.equal(review.details.name, "Gustavo Firing");
turn("Yes", /callback/);
for (const line of [
  "Same.",
  "Yeah, it’s the same. I’m saying it’s the same number.",
  "I was saying the same number which I told you for the phone number is the callback number. What the fuck are you saying, my friend?",
]) {
  turn(line, /caller ID|type a fictional number/);
  assert.equal(review.confirmed.name, "Gustavo Firing");
  assert.equal(review.details.name, "Gustavo Firing");
  assert(!review.complete);
}
turn("0081 229 421", /area code/);
turn("Yes, correct.");
assert(!review.complete);
turn("202 555 0142", /2, 0, 2/);
turn("Yeah, it’s the same. I’m saying it’s the same number.", /Gustavo Firing/);
assert(review.complete);
assert.deepEqual(review.confirmed, review.details);
assert.equal(review.details.phone, "(202) 555-0142");
review = emptyReview();
turn("My name is Gustavo Fereng");
turn("Well, I said I-R-I-N-G, not E.", /Gustavo Firing/);
assert(!review.complete);
turn("The last name should be S-M-I-T-H", /Gustavo Smith/);
turn("First name is J-A-N-E", /Jane Smith/);
turn("I'm saying it's the same number.");
assert.equal(review.details.name, "Jane Smith");
assert(!review.complete);

review = emptyReview();
turn("Is my company on book or not?", /no booking/);
turn("I want a check-up appointment Monday at 10 am", /check-up/);
turn("Am I booked?", /Not yet/);
turn("yes", /Monday/);
turn("yes", /name/);
turn("S-H-A-H-M-E-E-R", /Shahmeer/);
turn("My last name is spelled F-I-R-I-N-G.", /Shahmeer Firing/);
turn("I said S as in Sam, A as in Apple, M as in Mike.", /Sam Firing/);
turn("P-E-T-E-R", /first or last/);
turn("first name", /Peter Firing/);
turn("um", /didn’t catch/);
turn("Yes", /Peter Firing/);
assert(!review.confirmed.name);
turn("Yes", /callback/);
turn("what's my booking status?", /Not yet/);
turn("202 555 0199", /2, 0, 2/);
turn("yes", /saved/);
turn("Did you book my appointment?", /Monday at 10 am/);
assert(review.complete);
assert.equal(review.details.name, "Peter Firing");
review = emptyReview();
turn(
  "I want to book an appointment but tell me the times first",
  /8 AM to 6 PM/,
);
assert(!review.details.date);
turn("The second one", /2 PM/);
turn("Tuesday", /Tuesday at 2 PM/i);
turn("Do you accept insurance?", /^$/);
assert.equal(review.pending, "date");
turn("Yes", /service/);
turn("a cleaning", /teeth cleaning/i);
turn("yes", /name/i);
turn("What time did I pick?", /Tuesday at 2 PM/i);
assert.equal(review.asking, "name");
turn("Alex Green", /spelled/);
turn("yes", /number/);
turn("Do you remember my name?", /Alex Green/);
turn(
  "What have I told you so far?",
  /Alex Green.*teeth cleaning.*Tuesday at 2 PM/i,
);
assert.equal(review.asking, "phone");
review = emptyReview();
turn("What times can I book a checkup on Tuesday?", /8 AM to 6 PM/);
turn("around three", /check-up/i);
turn("yes", /Tuesday at 3 PM/i);
turn("yes", /name/i);
review = emptyReview();
turn("Are you open on Sunday?", /closed on Sundays/);
turn("Book an appointment", /8 AM to 6 PM/);
turn("Tuesday at 3", /Tuesday at 3 PM/i);
review = emptyReview();
turn("I want to schedule a checkup Tuesday at 3pm", /check-up/i);
turn("yes", /Tuesday at 3pm/i);
