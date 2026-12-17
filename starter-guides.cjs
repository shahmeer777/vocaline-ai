// Fictional portfolio content. Generate the PDFs and seed the DB from the same facts.
const { businesses } = require("./src/lib/business.ts");
const details = [
  [
    "Suite 210, 140 Willow Lane, Austin, TX. Free parking behind the clinic. The elevator is beside the lobby desk.",
    [
      "Do you accept insurance?",
      "We work with several dental plans. The front desk can check yours before your visit. Please keep policy numbers out of this demo.",
    ],
    [
      "What should I bring to my first visit?",
      "Bring a photo ID and your insurance card if you have one. Arrive 15 minutes early for paperwork.",
    ],
    [
      "How long does a cleaning take?",
      "Allow about 45 minutes for a routine cleaning. A first visit may take longer.",
    ],
    [
      "Is there parking?",
      "Yes, the lot behind the clinic is free. Take the lobby elevator to the second floor.",
    ],
  ],
  [
    "Suite 105, 82 Juniper Way, Austin, TX. The ground-floor entrance faces the bus stop. Spanish interpretation is available by request.",
    [
      "Are you accepting new patients?",
      "Yes, new patients can request an office visit. Please leave medical details out of the demo.",
    ],
    [
      "Do you accept insurance?",
      "Our office checks coverage directly with your plan. Please bring your card to the visit.",
    ],
    [
      "Can I walk in?",
      "Visits are by appointment. The front desk can check for same-day openings.",
    ],
    [
      "Can I get an interpreter?",
      "Yes, ask for Spanish interpretation when requesting your visit. Staff can check other languages.",
    ],
  ],
  [
    "Home visits in Austin and Round Rock, TX. Crews bring supplies and can use fragrance-free products by request.",
    [
      "Do you bring your own supplies?",
      "Yes, we bring cleaning products and equipment. Let us know if you prefer fragrance-free products.",
    ],
    [
      "Do I need to be home?",
      "You can arrange entry with the team beforehand. Please don’t share keys or door codes here.",
    ],
    [
      "What about pets?",
      "Please keep pets in a separate room while the crew works and tell us which room to skip.",
    ],
    [
      "Do you offer recurring cleaning?",
      "Yes, we offer weekly and every-other-week visits. The team confirms the days with you.",
    ],
  ],
  [
    "Drop-off at 215 Copper Road, Austin, TX. The check-in desk is beside bay two. A waiting lounge has Wi-Fi.",
    [
      "How long does a full detail take?",
      "Plan for about three to four hours. We’ll check the vehicle before giving a pickup time.",
    ],
    [
      "Do you come to my house?",
      "We work at the shop only. Check in beside bay two when you arrive.",
    ],
    [
      "Can you remove pet hair?",
      "We can assess it during check-in. Heavy buildup may cost extra, and we’ll ask before doing extra work.",
    ],
    [
      "Can I wait at the shop?",
      "Yes, you’re welcome to use our lounge and Wi-Fi while we work.",
    ],
  ],
  [
    "Residential appointments in Austin and Cedar Park, TX. The dispatcher confirms arrival windows and access requirements.",
    [
      "Do you offer emergency service?",
      "We take urgent requests during business hours. A dispatcher has to confirm availability.",
    ],
    [
      "What does a tune-up include?",
      "The technician checks the filter, thermostat and system performance. Parts are quoted separately.",
    ],
    [
      "Do you work on commercial buildings?",
      "We service residential systems only.",
    ],
    [
      "Do I need to be home?",
      "Yes, an adult needs to be present for access and approval of any repairs.",
    ],
  ],
  [
    "Residential service in Austin and Pflugerville, TX. A dispatcher checks each address and confirms an arrival window.",
    [
      "Do you offer emergency service?",
      "We take urgent requests during opening hours. Dispatch confirms whether a plumber can get there today.",
    ],
    [
      "Can you give me a fixed price?",
      "We can share starting prices. The plumber checks the problem and asks for approval before work begins.",
    ],
    [
      "Do you work on weekends?",
      "Yes, we take Saturday and Sunday requests from 7 AM to 8 PM.",
    ],
    [
      "Can I supply my own parts?",
      "Please check with the plumber first. They’ll confirm compatibility and explain what the estimate covers.",
    ],
  ],
  [
    "32 Magnolia Walk, Austin, TX. Free street parking is available on Maple Street. The studio has a step-free entrance.",
    [
      "Do you take walk-ins?",
      "We can sometimes fit in a walk-in for a cut. Requesting a time ahead is the safest way to get a spot.",
    ],
    [
      "Do I need a patch test?",
      "Yes, new color clients need a patch test at least 48 hours before their appointment.",
    ],
    [
      "Can I request a stylist?",
      "Yes, tell us who you prefer. The team will check their schedule before confirming.",
    ],
    [
      "Should I bring photos?",
      "Yes, a couple of reference photos help your stylist understand the cut or color you want.",
    ],
  ],
  [
    "Office at 90 Cypress Plaza, Austin, TX. Agents cover Austin, Round Rock and Cedar Park. Video consultations are available.",
    [
      "Can I tour a home remotely?",
      "Yes, we can request a video tour. The listing agent will check access with the seller.",
    ],
    [
      "What should I bring to a buyer consultation?",
      "Bring a wish list, your preferred neighborhoods and a rough timeline. Keep financial documents out of this demo.",
    ],
    [
      "How much is a valuation?",
      "The introductory home valuation is free. It’s a market estimate, separate from a formal appraisal.",
    ],
    [
      "Can I view multiple homes in one day?",
      "Yes, an agent can plan a route once each seller confirms a time.",
    ],
  ],
];
const guides = businesses.map((b, i) => {
  const [profile, ...custom] = details[i];
  const mobile = [2, 4, 5].includes(i);
  return {
    ...b,
    profile,
    faq: [
      ["What are your hours?", "We’re open " + b.hours + " Central time."],
      [
        mobile ? "What areas do you serve?" : "Where are you located?",
        profile.split(". ")[0] + ".",
      ],
      [
        "What services do you offer?",
        b.services
          .map((s) => s.split(/ (?:from )?\$/)[0])
          .join(", ")
          .replace(/, ([^,]+)$/, " and $1") + ". Which one interests you?",
      ],
      [
        "How much do you charge?",
        b.services.join(", ") + ". " + (mobile ? b.policy : ""),
      ],
      [
        "How do I make an appointment?",
        "Tell me the service and a day and time that work for you. I can save a practice request here.",
      ],
      [
        "How do I reschedule?",
        i === 0
          ? b.policy + " The front desk handles changes."
          : "Contact the team with your original time and a preferred alternative. This demo can’t change a real appointment.",
      ],
      [
        "Can I speak to a person?",
        "This demo can’t transfer calls. For a human follow-up, use the consultation form on the website.",
      ],
      [
        "Is this a real booking?",
        "No, this is a practice conversation. It won’t reserve a real time slot.",
      ],
      ...custom,
    ],
  };
});
async function seed() {
  const { database } = require("./src/lib/knowledge.ts");
  const db = await database();
  const statements = guides.flatMap((g) => [
    {
      sql: "INSERT OR IGNORE INTO profiles (business,body) VALUES (?,?)",
      args: [g.name, g.profile],
    },
    ...g.faq.map(([question, answer]) => ({
      sql: "INSERT OR IGNORE INTO faq (business,question,answer) VALUES (?,?,?)",
      args: [g.name, question, answer.trim()],
    })),
  ]);
  const results = await db.batch(statements, "write");
  console.log(
    "New rows:",
    results.reduce((sum, r) => sum + r.rowsAffected, 0),
  );
  for (const g of guides) {
    const result = await db.execute({
      sql: "SELECT COUNT(*) AS n FROM faq WHERE business=?",
      args: [g.name],
    });
    console.log(g.name, result.rows[0].n);
  }
  db.close();
}
if (process.argv.includes("--seed"))
  seed().catch((e) => {
    console.error(e.code || e.name);
    process.exitCode = 1;
  });
else console.log(JSON.stringify(guides));
