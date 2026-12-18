import ScrollMotion from "../components/ScrollMotion";
import Image from "next/image";
import {
  AudioLines,
  CalendarCheck,
  BookOpen,
  PhoneForwarded,
  ClipboardList,
  MessagesSquare,
  Users,
  Moon,
  PhoneMissed,
  Check,
  X,
  Plus,
} from "lucide-react";
import Demo from "../components/Demo";
import {
  Header,
  HeroActions,
  Sample,
  Book,
  Consultation,
  Calculator,
  Logo,
} from "../components/Shell";
export const dynamic = "force-dynamic";
const problems = [
  [
    Users,
    "Busy front desk",
    "When the team is with a customer, a ringing phone makes both people wait.",
  ],
  [
    Moon,
    "After hours",
    "Customers call on their own schedule. A voicemail often sends them elsewhere.",
  ],
  [
    PhoneMissed,
    "Lost bookings",
    "A scribbled number or forgotten callback can cost you the whole job.",
  ],
] as const;
const features = [
  [
    AudioLines,
    "Natural voice",
    "Choose a voice and greeting that sound at home in your business.",
  ],
  [
    CalendarCheck,
    "Live calendar booking",
    "Offer free slots, book visits and handle changes against your connected calendar.",
  ],
  [
    BookOpen,
    "Custom knowledge base",
    "Answer questions from your price list, service area and policies.",
  ],
  [
    PhoneForwarded,
    "Urgent call transfer",
    "Route priority calls straight to the right person using your escalation rules.",
  ],
  [
    ClipboardList,
    "Instant call summaries",
    "Send the name, reason for calling and agreed next step to your inbox or CRM.",
  ],
  [
    MessagesSquare,
    "Web chat & WhatsApp",
    "Keep answers consistent across your phone, website and messaging channels.",
  ],
] as const;
const faq = [
  [
    "Can I keep my existing phone number?",
    "Yes. You can forward calls from your existing number when the line is busy, after hours or all day.",
  ],
  [
    "Will callers know they’re speaking to AI?",
    "Yes. The opening greeting introduces your AI receptionist and explains how it can help.",
  ],
  [
    "What happens if it doesn’t know the answer?",
    "It can offer a transfer or collect details for a callback, following the rules you approve.",
  ],
  [
    "Can it work with my booking system?",
    "We check your calendar or booking software on the consultation call. If direct booking isn’t supported, it can take preferred times for your team to confirm.",
  ],
  [
    "How much does it cost?",
    "Your quote depends on monthly call volume, channels and integrations. The initial consultation is free.",
  ],
  [
    "Does this demo make real bookings?",
    "Each business is fictional. Confirmed reservations occupy a 30-minute slot on the VocaLine demo calendar only. You can reschedule or cancel from Appointment history in the same tab.",
  ],
];
function Steps({ items }: { items: string[][] }) {
  return (
    <ol className="steps grid sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([title, copy], i) => (
        <li key={title}>
          <small>0{i + 1}</small>
          <h3>{title}</h3>
          <p>{copy}</p>
        </li>
      ))}
    </ol>
  );
}
export default function Home() {
  const env = process.env,
    key =
      env.VAPI_ASSISTANT_ID &&
      (!env.VOICE_PROVIDER || env.VOICE_PROVIDER === "auto")
        ? env.VAPI_PUBLIC_KEY
        : "";
  return (
    <div id="top">
      <Header />
      <ScrollMotion />
      <div id="scroll-frame">
        <div id="scroll-page">
          <main>
            <div className="hero" data-enter="">
              <div className="hero__bg">
                <div className="hand human">
                  <Image
                    src="/human.webp"
                    width={1086}
                    height={520}
                    alt=""
                    priority
                    unoptimized
                  />
                </div>
                <div className="hand robot">
                  <Image
                    src="/robot.webp"
                    width={1086}
                    height={520}
                    alt=""
                    priority
                    unoptimized
                  />
                </div>
                <Sample />
              </div>
              <div className="intro">
                <h1>
                  <span>Your AI receptionist,</span>{" "}
                  <span>always on call.</span>
                </h1>
                <p>
                  VocaLine answers your calls, books appointments and takes
                  messages in a natural voice, even after you close.
                </p>
                <HeroActions />
              </div>
            </div>
            <Demo
              config={{
                key: key || "",
                assistant: key ? env.VAPI_ASSISTANT_ID! : "",
                realtime:
                  !!env.OPENAI_API_KEY && env.VOICE_PROVIDER === "realtime",
              }}
            />
            <section className="wrap" id="solutions">
              <h2>Why calls go unanswered</h2>
              <div className="grid gap-4 md:grid-cols-3 cards">
                {problems.map(([Icon, title, p]) => (
                  <article key={title}>
                    <Icon />
                    <h3>{title}</h3>
                    <p>{p}</p>
                  </article>
                ))}
              </div>
              <h2 className="mt-24" id="how">
                How VocaLine handles a call
              </h2>
              <Steps
                items={[
                  [
                    "Answer",
                    "A caller gets a clear greeting, even at midnight.",
                  ],
                  [
                    "Help",
                    "Your receptionist checks the details you’ve supplied.",
                  ],
                  ["Book", "The caller picks an available time in your diary."],
                  [
                    "Hand over",
                    "Your team gets a summary or takes the call directly.",
                  ],
                ]}
              />
            </section>
            <section className="dark">
              <div className="wrap">
                <h2>What your receptionist can do</h2>
                <div className="bento cards">
                  {features.map(([Icon, title, p]) => (
                    <article key={title}>
                      <Icon />
                      <h3>{title}</h3>
                      <p>{p}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
            <section className="wrap">
              <h2>Is VocaLine a good fit?</h2>
              <div className="split fit">
                {[
                  [
                    "Good fit",
                    "You miss calls while serving clients",
                    "Your team answers repeat questions",
                    "Customers book by phone",
                  ],
                  [
                    "Not right for you",
                    "Every call needs specialist judgement",
                    "You need emergency dispatch",
                    "Your customers rarely use the phone",
                  ],
                ].map(([title, ...items], i) => (
                  <article key={title}>
                    <h3>{title}</h3>
                    {items.map((s) => (
                      <p className="flex gap-3 items-center" key={s}>
                        {i ? <X /> : <Check />}
                        {s}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
            </section>
            <Calculator />
            <section className="wrap">
              <h2>Compare your options</h2>
              <table>
                <thead>
                  <tr>
                    {[
                      "",
                      "DIY AI Tool",
                      "Generic Call Software",
                      "VocaLine AI",
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Setup", "Your team", "Templates", "Managed setup"],
                    [
                      "Knowledge",
                      "Write prompts",
                      "Call scripts",
                      "Trained on your business",
                    ],
                    [
                      "Booking",
                      "Build a connector",
                      "Varies by plan",
                      "Calendar integration",
                    ],
                    ["Updates", "Manual", "Self-service", "Monthly review"],
                  ].map((row) => (
                    <tr key={row[0]}>
                      {row.map((s) => (
                        <td key={s}>{s}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="sand">
              <div className="wrap">
                <h2>Getting started with VocaLine</h2>
                <Steps
                  items={[
                    [
                      "Free call",
                      "Walk us through a typical inquiry and your goals.",
                    ],
                    [
                      "Train & test",
                      "We build the script. You try real scenarios and refine the answers.",
                    ],
                    [
                      "Go live in 7 days",
                      "Approve your receptionist and switch on call forwarding.",
                    ],
                    [
                      "Monthly review",
                      "Review call patterns and update the service as you grow.",
                    ],
                  ]}
                />
              </div>
            </section>
            <section className="wrap split" id="faq">
              <div>
                <h2>Frequently asked questions</h2>
              </div>
              <div>
                {faq.map(([q, a]) => (
                  <details key={q} name="faq">
                    <summary>
                      {q}
                      <Plus />
                    </summary>
                    <p>{a}</p>
                  </details>
                ))}
              </div>
            </section>
            <section className="dark text-center">
              <h2>Talk through your setup with us</h2>
              <Book />
            </section>
          </main>
          <footer className="wrap flex justify-between items-center">
            <Logo />

            <a href="#top">Back to top ↑</a>
          </footer>
        </div>
      </div>
      <Consultation />
    </div>
  );
}
