// Brand-wide facts. Contact details stay empty until the owner provides them;
// every place that shows one hides itself while its value is empty.
type Site = {
  name: string;
  tagline: string;
  description: string;
  contact: { phone: string; email: string; address: string };
};

export const site: Site = {
  name: "MW Grow",
  tagline: "Invest · Grow · Prosper",
  description:
    "MW Grow is a business consulting partner helping education, finance, service, health product and retail businesses invest wisely, grow steadily and prosper.",
  contact: {
    phone: "",
    email: "",
    address: "",
  },
};

export const helpAreas = [
  { title: "Business Consulting", text: "Clear direction for owners who want structure behind their ambition." },
  { title: "Investment Guidance", text: "Put capital where it works hardest, with risks understood up front." },
  { title: "Growth Strategy", text: "Practical plans to win customers, enter markets and scale operations." },
  { title: "Financial Planning", text: "Budgets, cash flow and forecasts that keep growth sustainable." },
  { title: "Brand & Market Reach", text: "Positioning that makes the right customers notice and trust you." },
] as const;
