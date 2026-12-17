// Everything the page states about Adam comes from here. Facts only: nothing below is invented.
// Sources: the CV in public/cv, linkedin.com/in/qadam (experience, projects, certifications, the
// recommendation), github.com/PierreSwtich, the Stickerize email repo, airnauts.com.

export const site = {
  name: "Adam Stolarski",
  handle: "QA with Pierre",
  initial: "A",
  role: "Forward-deployed engineer",
  title: "Head of QA at Airnauts",
  company: "Airnauts",
  location: "Warsaw, Poland",
  url: "https://qawithpierre.pl",
  email: "a.stolarski.as@gmail.com",
  tagline: "Scope the problem. Ship the fix. Prove it works.",
  intro:
    "I embed with your team, scope the real problem, wire the solution into the systems you already have and ship it fast, with the tests to prove it holds. Home turf: e-commerce and Shopify. Head of QA at Airnauts since 2022.",
  github: { label: "GitHub", url: "https://github.com/PierreSwtich" },
  linkedin: { label: "LinkedIn", url: "https://www.linkedin.com/in/qadam/" },
  instagram: { label: "Instagram", url: "https://www.instagram.com/adam_switch/" },
  cv: { label: "CV (PDF)", url: "/cv/Adam_Stolarski.pdf" },
  roles: ["Forward-deployed engineer", "Head of QA", "Shopify and e-commerce", "Test automation"],
  skills: ["Shopify", "Liquid", "Klaviyo", "Next.js", "React", "TypeScript", "Playwright", "Cypress", "Bruno", "Postman", "SQL", "AWS", "GitHub Actions", "BrowserStack", "Jira", "Figma", "Vercel"],
  certifications: [
    { name: "ISTQB Certified Tester, Foundation Level 4.0", issuer: "GASQ", year: 2024 },
    { name: "PRINCE2 Foundation", issuer: "PeopleCert", year: 2018 },
    { name: "MoR Foundation, risk management", issuer: "PeopleCert", year: 2018 },
  ],
  experience: [
    { company: "Airnauts", role: "Head of QA, Senior Software Test Engineer", from: "2022", to: "now", note: "Built the manual and automation QA practice from zero. Playwright, Cypress, BrowserStack, GitHub Actions." },
    { company: "MailMetrics", role: "QA Engineer, part-time", from: "2025", to: "2026", note: "End-to-end automation in Playwright and TypeScript, backend tests with Bruno, Postman and SQL, AWS services." },
    { company: "Lionbridge", role: "Software Test Engineer, functional test lead", from: "2020", to: "2021", note: "Led a team of 17 testers across iOS, Android, PS4, Xbox and desktop." },
  ],
  writing: [
    { title: "Write a bug report your developer will love", where: "Airnauts on Medium, 2023", url: "https://airnauts.medium.com/write-a-bug-report-your-developer-will-love-3187b035b3cc" },
    { title: "Manual vs automated tests: the right balance for your project", where: "Airnauts, 2022", url: "https://www.airnauts.com/news/manual-vs-automated-tests-identifying-the-right-balance-for-your-project" },
  ],
  recommendation: {
    quote: "Adam is a continuous improvement champion, actively seeking opportunities to enhance processes not only within projects, but across the entire company. His ability to lead projects and take ownership demonstrates his management skills and sense of responsibility.",
    who: "Bartłomiej Ponikiewski",
    title: "Team Leader and Software Engineer at Airnauts",
    url: "https://www.linkedin.com/in/qadam/details/recommendations/",
  },
  interests: ["Playing video games", "Writing tech blogs", "Travelling, a lot"],
  year: new Date().getFullYear(),
} as const;

export const nav = [
  { label: "Works", href: "#works" },
  { label: "About", href: "#about" },
  { label: "Stack", href: "#stack" },
  { label: "Contact", href: "#contact" },
] as const;

export const sections = [
  { id: "kv", label: "Top" },
  { id: "works", label: "Works" },
  { id: "mission", label: "About" },
  { id: "vision", label: "Vision" },
  { id: "service", label: "Stack" },
] as const;
