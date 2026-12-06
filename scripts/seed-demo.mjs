// Fills an EMPTY mess with demo data through the API, so every rule applies.
// Usage: OWNER_PASSWORD=... DEMO_PASSWORD=... node scripts/seed-demo.mjs
const base = process.env.API_URL ?? "http://localhost:5260";
const { OWNER_USERNAME = "owner", OWNER_PASSWORD, DEMO_PASSWORD } = process.env;
if (!OWNER_PASSWORD || !DEMO_PASSWORD) throw new Error("Set OWNER_PASSWORD and DEMO_PASSWORD (login of the demo members, at least 8 characters).");

let token = "";
async function call(method, path, body) {
  const response = await fetch(`${base}/api/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

token = (await call("POST", "auth/login", { username: OWNER_USERNAME, password: OWNER_PASSWORD })).token;
if ((await call("GET", "members")).length) throw new Error("This mess already has members. Demo data is only for an empty one.");

const setup = await call("GET", "settings");
const { today } = setup;
const shift = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const thisMonth = today.slice(0, 7);
const lastMonth = shift(`${thisMonth}-01`, -1).slice(0, 7);
const category = (name) => setup.categories.find((c) => c.name === name).id;
await call("PUT", "settings", { ...setup.settings, messName: "Green View Mess", messAddress: "Mirpur 10, Dhaka" });

const people = ["Sakib Hasan", "Rahim Uddin", "Karim Ahmed", "তানভীর ইসলাম", "Jamal Hossain"];
const members = [];
for (const [i, fullName] of people.entries())
  members.push(await call("POST", "members", { fullName, phone: `0171234567${i}`, joiningDate: `${lastMonth}-01`, username: ["sakib", "rahim", "karim", "tanvir", "jamal"][i], password: DEMO_PASSWORD }));

const shops = [
  [["Rice", "Rice & Grains", 5, "KG", 75], ["Chicken", "Fish & Meat", 2, "KG", 220], ["Potato", "Vegetables", 3, "KG", 40], ["Oil", "Oil & Spices", 2, "Litre", 180]],
  [["Egg", "Eggs & Dairy", 2, "Dozen", 145], ["Onion", "Vegetables", 2, "KG", 90], ["Lentils", "Rice & Grains", 1, "KG", 130]],
  [["Rui fish", "Fish & Meat", 1.5, "KG", 350], ["Vegetables", "Vegetables", 4, "KG", 55], ["Dish soap", "Non-food Items", 1, "Piece", 60]],
];

async function month(period, days) {
  const start = `${period}-01`;
  for (const [i, m] of members.entries()) await call("POST", "deposits", { memberId: m.id, date: start, amount: [3000, 2000, 2500, 2000, 1500][i], paymentMethod: i % 2 ? "bKash" : "Cash" });
  for (let d = 0; d < days; d++) {
    const date = shift(start, d);
    await call("PUT", "meals/day", {
      date,
      entries: members.flatMap((m, i) => [1, 2, 3].map((mealTypeId) => ({ memberId: m.id, mealTypeId, quantity: (d + i + mealTypeId) % 5 === 0 ? 0 : mealTypeId === 1 ? 0.5 : 1 }))),
    });
    if (d % 4 === 0)
      await call("POST", "bazar", {
        date, purchasedById: members[d % 5].id, paidById: d % 8 ? null : members[0].id, paymentMethod: "Cash",
        items: shops[(d / 4) % 3].map(([name, c, quantity, unit, unitPrice]) => ({ name, categoryId: category(c), quantity, unit, unitPrice })),
      });
  }
  const bill = (kind, baseAmount, extra) => call("POST", "bills", { kind, month: period, date: start, baseAmount, additionalAmount: 0, shareRule: "ByDays", ...extra });
  const rent = await bill("Rent", 15000, { payee: "Abdul Malek" });
  const khala = await bill("Khala", 3000, { payee: "Rahima" });
  await bill("Utility", 1840, { categoryId: category("Electricity") });
  await bill("Utility", 1080, { categoryId: category("Gas") });
  await bill("Utility", 1000, { categoryId: category("Internet") });
  await call("POST", `bills/${rent.id}/payouts`, { date: start, amount: 15000, paymentMethod: "Bank" });
  await call("POST", `bills/${khala.id}/payouts`, { date: start, amount: 2000, paymentMethod: "Cash" });
  for (const [i, m] of members.entries()) await call("POST", "payments", { memberId: m.id, date: start, type: "RentPayment", amount: [4400, 3000, 4000, 3500, 3000][i], paymentMethod: "Cash" });
}

await month(lastMonth, Number(shift(`${thisMonth}-01`, -1).slice(8)));
await call("POST", `settlements/${lastMonth}/allocate-deposits`);
await call("POST", `settlements/${lastMonth}/close`);
await month(thisMonth, Number(today.slice(8)));
console.log(`Demo data added. Members sign in as ${["sakib", "rahim", "karim", "tanvir", "jamal"].join(", ")}.`);
