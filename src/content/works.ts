// Real projects, newest first: public repositories on GitHub (PierreSwtich and the Stickerize
// organisation) and the LinkedIn projects list. `image` is a slot: when a screenshot exists in
// public/works/<slug>.jpg it is used, otherwise a generated poster carries the title.

export type Work = {
  slug: string;
  title: string;
  subtitle: string;
  date: string; // ISO
  tags: string[];
  url: string;
  live?: string;
  impression?: string; // one real, checkable fact, shown as a chip
  image?: string;
  /** two hues for the generated poster, in degrees */
  hue: [number, number];
};

export const works: Work[] = [
  {
    slug: "mateusz-landing-page",
    title: "Law practice landing page",
    subtitle: "Site for an attorney in Poznań, scoped and shipped in a day: Next.js, static export, Sanity-ready content, lead form, legal pages",
    date: "2026-12-04",
    tags: ["next.js", "react", "vercel", "client work"],
    url: "https://github.com/PierreSwtich/mateusz-landing-page",
    live: "https://mateusz-draft-page-landing.vercel.app",
    impression: "Brief to deployed draft in one day",
    hue: [40, 265],
  },
  {
    slug: "stickerize-email-templates",
    title: "Stickerize customer emails",
    subtitle: "One design system for every email a Shopify store sends: Shopify notifications in Liquid, plus Klaviyo, Rise.ai and Stamped, with a local preview gallery",
    date: "2026-11-19",
    tags: ["shopify", "liquid", "klaviyo", "e-commerce"],
    url: "https://github.com/STICKERIZEOFFICIAL/stickerize-email-templates",
    live: "https://stickerize.com",
    impression: "4 email platforms, one system",
    hue: [330, 200],
  },
  {
    slug: "bruno-api-qa",
    title: "Bruno API QA",
    subtitle: "API test collection in Bruno against the Book API, run from the CLI with HTML reports and sanitised credentials",
    date: "2025-08-01",
    tags: ["api", "bruno", "ci"],
    url: "https://github.com/PierreSwtich/bruno-api-qa",
    live: "https://pierreswtich.github.io/bruno-api-qa/",
    hue: [28, 210],
  },
  {
    slug: "qa-simple-book-api",
    title: "Book API",
    subtitle: "A REST API built to be tested: Express and TypeScript, JWT auth, pagination, filtering, Swagger docs, deployed on Vercel",
    date: "2024-07-23",
    tags: ["typescript", "express", "vercel"],
    url: "https://github.com/PierreSwtich/qa-simple-book-api",
    live: "https://qa-simple-book-api.vercel.app",
    hue: [250, 170],
  },
  {
    slug: "para-bank-playwright-automation",
    title: "ParaBank automation",
    subtitle: "Full automation project on the ParaBank demo bank: Playwright end-to-end suites plus Bruno for the API",
    date: "2024-05-17",
    tags: ["playwright", "bruno", "e2e"],
    url: "https://github.com/PierreSwtich/para-bank-playwright-automation",
    impression: "UI and API in one pipeline",
    hue: [150, 40],
  },
  {
    slug: "playwright-allure-report-guide",
    title: "Playwright + Allure guide",
    subtitle: "Allure reporting for Playwright wired into GitHub Actions, published as a reference for other teams",
    date: "2023-01-10",
    tags: ["playwright", "allure", "github-actions"],
    url: "https://github.com/PierreSwtich/Playwright_Allure_Report_Guide",
    live: "https://playwright-allure-report-guide.vercel.app",
    hue: [100, 220],
  },
  {
    slug: "mini-js-projects",
    title: "Mini JS projects",
    subtitle: "Ten small front-end projects in plain JavaScript, each on its own branch and Vercel deployment",
    date: "2023-07-26",
    tags: ["javascript", "css", "vercel"],
    url: "https://github.com/PierreSwtich/miniJSProjects",
    live: "https://mini-js-projects-eta.vercel.app",
    hue: [300, 60],
  },
];
