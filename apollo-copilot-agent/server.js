import express from "express";
import axios from "axios";
import dotenv from "dotenv";
import { COMPANIES, DEFAULT_LOCATIONS, DEFAULT_TITLES, CV_KEYWORDS } from "./companies.js";

dotenv.config();

const app = express();
app.use(express.json({ limit: "1mb" }));

const APOLLO_API_KEY = process.env.APOLLO_API_KEY;
const PORT = Number(process.env.PORT || 3000);
const APOLLO_URL = "https://api.apollo.io/v1/mixed_people/search";
const REQUEST_TIMEOUT_MS = 30000;

function normalizeEmail(email) {
  return (email || "").trim().toLowerCase();
}

function sanitizeForLog(value) {
  return String(value ?? "").replace(/[^\w\s\-.'&|+/]/g, "").slice(0, 120);
}

function toContact(person, companyFallback) {
  return {
    entreprise: person.organization?.name || companyFallback,
    nom: `${person.first_name || ""} ${person.last_name || ""}`.trim(),
    poste: person.title || "",
    email: person.email,
    email_status: person.email_status || "unknown",
    ville: person.city || "Île-de-France",
    linkedin_url: person.linkedin_url || ""
  };
}

async function fetchCompanyPage({ companyName, titles, locations, page, perPage }) {
  const payload = {
    q_organization_names: [companyName],
    person_titles: titles,
    person_locations: locations,
    page,
    per_page: perPage
  };

  const response = await axios.post(APOLLO_URL, payload, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      "X-Api-Key": APOLLO_API_KEY
    },
    timeout: REQUEST_TIMEOUT_MS
  });

  return response.data?.people || [];
}

async function searchApolloLeads({ companies, titles, locations, maxPages = 2, perPage = 25 }) {
  const dedup = new Map();

  for (const companyName of companies) {
    for (let page = 1; page <= maxPages; page += 1) {
      let people = [];
      try {
        people = await fetchCompanyPage({ companyName, titles, locations, page, perPage });
      } catch (error) {
        const details = error.response?.data || error.message;
        const safeCompanyName = sanitizeForLog(companyName);
        console.error("Erreur Apollo", { companyName: safeCompanyName, page, details });
        break;
      }

      if (!people.length) {
        break;
      }

      for (const person of people) {
        if (person.email_status === "verified" && person.email) {
          const key = normalizeEmail(person.email);
          if (!dedup.has(key)) {
            dedup.set(key, toContact(person, companyName));
          }
        }
      }
    }
  }

  return [...dedup.values()];
}

function toMarkdownTable(contacts) {
  let markdown = `### 🎯 Contacts PFE Trouvés (${contacts.length} e-mails vérifiés)\n\n`;
  markdown += `| Entreprise | Nom | Poste | E-mail Vérifié | Ville | LinkedIn |\n`;
  markdown += `| --- | --- | --- | --- | --- | --- |\n`;

  for (const c of contacts) {
    const linkedin = c.linkedin_url ? `[Profil](${c.linkedin_url})` : "-";
    markdown += `| **${c.entreprise}** | ${c.nom || "-"} | ${c.poste || "-"} | \`${c.email}\` | ${c.ville || "-"} | ${linkedin} |\n`;
  }

  markdown += `\n*Filtre appliqué : email_status = \`verified\` (Apollo.io).*\n`;
  return markdown;
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    hasApolloKey: Boolean(APOLLO_API_KEY),
    companiesConfigured: COMPANIES.length,
    cvKeywords: CV_KEYWORDS
  });
});

app.post("/search", async (req, res) => {
  if (!APOLLO_API_KEY) {
    return res.status(500).json({ error: "APOLLO_API_KEY manquante." });
  }

  const companies = Array.isArray(req.body?.companies) && req.body.companies.length
    ? req.body.companies
    : COMPANIES;

  const titles = Array.isArray(req.body?.titles) && req.body.titles.length
    ? req.body.titles
    : DEFAULT_TITLES;

  const locations = Array.isArray(req.body?.locations) && req.body.locations.length
    ? req.body.locations
    : DEFAULT_LOCATIONS;

  const maxPages = Number(req.body?.maxPages || 2);
  const perPage = Number(req.body?.perPage || 25);

  const contacts = await searchApolloLeads({ companies, titles, locations, maxPages, perPage });
  return res.json({ total: contacts.length, contacts });
});

app.post("/copilot", async (req, res) => {
  if (!APOLLO_API_KEY) {
    return res.status(500).json({
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: "Erreur: APOLLO_API_KEY manquante."
          }
        }
      ]
    });
  }

  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const userMessage = messages.at(-1)?.content || "";
  console.log("📩 Requête reçue de Copilot:", userMessage);

  const contacts = await searchApolloLeads({
    companies: COMPANIES,
    titles: DEFAULT_TITLES,
    locations: DEFAULT_LOCATIONS,
    maxPages: 2,
    perPage: 25
  });

  const markdownResponse = toMarkdownTable(contacts);

  return res.json({
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: markdownResponse
        }
      }
    ]
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Copilot Agent Server démarré sur le port ${PORT}`);
  if (!APOLLO_API_KEY) {
    console.warn("⚠️ APOLLO_API_KEY absente: les endpoints Apollo échoueront.");
  }
});
