import { GraduationCap, HeartPulse, Handshake, Landmark, ShoppingBag, type LucideIcon } from "lucide-react";

import education from "@/assets/sector-education.jpg.asset.json";
import finance from "@/assets/sector-finance.jpg.asset.json";
import health from "@/assets/sector-health.jpg.asset.json";
import retail from "@/assets/sector-retail.jpg.asset.json";
import service from "@/assets/sector-service.jpg.asset.json";

export type Sector = {
  slug: string;
  name: string;
  short: string;
  icon: LucideIcon;
  image: string;
  headline: string;
  intro: string;
  focus: { title: string; text: string }[];
  outcomes: string[];
};

export const sectors: Sector[] = [
  {
    slug: "education",
    name: "Education Sector",
    short: "Education",
    icon: GraduationCap,
    image: education.url,
    headline: "Helping institutions and edu-businesses grow with purpose",
    intro:
      "Schools, coaching centres, training institutes and ed-tech ventures all face the same question: how to reach more learners without losing quality. We help you plan admissions, programmes and investments so growth follows.",
    focus: [
      { title: "Enrolment growth", text: "Sharper positioning and outreach so the right learners find you." },
      { title: "Programme planning", text: "Decide which courses to launch, expand or retire, backed by demand." },
      { title: "Financial sustainability", text: "Fee structures, budgets and cash flow built for the academic cycle." },
      { title: "Digital readiness", text: "Practical steps to bring online learning and operations together." },
    ],
    outcomes: ["A clear growth roadmap", "Stronger learner pipeline", "Healthier finances"],
  },
  {
    slug: "finance",
    name: "Finance Sector",
    short: "Finance",
    icon: Landmark,
    image: finance.url,
    headline: "Smart money decisions for businesses that want to last",
    intro:
      "From advisory firms to lending and investment businesses, finance runs on trust and discipline. We work with you on investment planning, risk awareness and client growth so your numbers and your reputation move together.",
    focus: [
      { title: "Investment planning", text: "Allocate capital with clear goals, timelines and risk limits." },
      { title: "Risk awareness", text: "Spot exposure early and build simple controls around it." },
      { title: "Client acquisition", text: "Reach and retain the clients who fit your services best." },
      { title: "Process discipline", text: "Reporting and review rhythms that keep decisions grounded." },
    ],
    outcomes: ["Confident capital decisions", "Lower avoidable risk", "A growing client base"],
  },
  {
    slug: "service",
    name: "Service Sector",
    short: "Service",
    icon: Handshake,
    image: service.url,
    headline: "Turning great service into a business that scales",
    intro:
      "Service businesses grow on people and repeat customers. We help you standardise what works, price it properly and build a team and process that deliver the same quality as you expand.",
    focus: [
      { title: "Service design", text: "Package and price your offering so customers understand its value." },
      { title: "Customer experience", text: "Fix the moments that decide whether clients return and refer." },
      { title: "Team & operations", text: "Roles, training and workflows that hold up as volume grows." },
      { title: "Expansion planning", text: "Choose new locations or segments with the numbers behind them." },
    ],
    outcomes: ["Consistent service quality", "More repeat business", "Room to expand"],
  },
  {
    slug: "health-products",
    name: "Health Product Sector",
    short: "Health Products",
    icon: HeartPulse,
    image: health.url,
    headline: "Bringing trusted health products to more people",
    intro:
      "Wellness, nutrition and health product brands need both credibility and reach. We support you with product positioning, distribution planning and the financial groundwork to grow responsibly.",
    focus: [
      { title: "Product positioning", text: "Tell a clear, honest story about who your product helps and how." },
      { title: "Distribution strategy", text: "Pick the channels and partners that fit your product and margins." },
      { title: "Brand trust", text: "Build the consistency and transparency customers expect in health." },
      { title: "Inventory & finance", text: "Plan stock and working capital so growth never starves supply." },
    ],
    outcomes: ["Wider, smarter distribution", "A brand people trust", "Controlled, steady growth"],
  },
  {
    slug: "retail",
    name: "Retail Sector",
    short: "Retail",
    icon: ShoppingBag,
    image: retail.url,
    headline: "More footfall, better margins, stronger stores",
    intro:
      "Whether you run one shop or many, retail rewards those who know their customers and their numbers. We help you sharpen your range, manage stock and plan the next store or online channel.",
    focus: [
      { title: "Store performance", text: "Understand what sells, what sits and what to do about it." },
      { title: "Inventory planning", text: "Stock the right products at the right time with less cash tied up." },
      { title: "Customer loyalty", text: "Simple programmes and experiences that bring shoppers back." },
      { title: "Omnichannel growth", text: "Add online selling or new outlets with a plan that pays back." },
    ],
    outcomes: ["Higher sales per store", "Leaner inventory", "Loyal repeat customers"],
  },
];

export function findSector(slug: string): Sector | undefined {
  return sectors.find((s) => s.slug === slug);
}
