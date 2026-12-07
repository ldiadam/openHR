import { unzipSync, strFromU8 } from 'fflate';
import { extractText } from 'unpdf';
import { Bindings } from '../types';
import { getFile } from './storage';
import { logBackgroundError } from './error-logger';

export type AtsStatus = 'none' | 'pending' | 'parsed' | 'unreadable' | 'failed';

export interface ParsedCvProfile {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  links: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
  };
  skills: string[];
  estimated_years: number | null;
  education_level: 'S3' | 'S2' | 'S1' | 'D3' | 'SMA/SMK' | null;
  education_summary: string | null;
  languages: string[];
  sections_found: string[];
  word_count: number;
  page_count: number | null;
}

export interface AtsBreakdown {
  required_skills_score: number; // max 50
  preferred_skills_score: number; // max 20
  experience_score: number; // max 20
  readability_score: number; // max 10
  matched_required: string[];
  missing_required: string[];
  matched_preferred: string[];
  missing_preferred: string[];
  warnings: string[];
  summary: string;
}

export interface JobAtsCriteria {
  title?: string | null;
  description?: string | null;
  requirements?: string | null;
  experience_level?: string | null;
  required_skills?: string[];
  preferred_skills?: string[];
  min_experience_years?: number | null;
}

export interface AtsAnalysisResult {
  status: AtsStatus;
  score: number | null;
  cv_text: string;
  parsed: ParsedCvProfile;
  breakdown: AtsBreakdown;
}

// Canonical skill -> aliases (lowercase)
const SKILL_CATALOG: Record<string, string[]> = {
  // Frontend & Web
  JavaScript: ['javascript', 'js', 'ecmascript', 'es6'],
  TypeScript: ['typescript', 'ts'],
  React: ['react', 'reactjs', 'react.js'],
  'Next.js': ['next.js', 'nextjs'],
  Vue: ['vue', 'vuejs', 'vue.js'],
  Angular: ['angular', 'angularjs'],
  Svelte: ['svelte', 'sveltekit'],
  HTML: ['html', 'html5'],
  CSS: ['css', 'css3', 'scss', 'sass'],
  'Tailwind CSS': ['tailwind', 'tailwindcss', 'tailwind css'],
  // Backend & Systems
  'Node.js': ['node.js', 'nodejs'],
  Express: ['express', 'expressjs', 'express.js'],
  NestJS: ['nestjs', 'nest.js'],
  Hono: ['hono'],
  Python: ['python', 'py'],
  Django: ['django'],
  FastAPI: ['fastapi'],
  Flask: ['flask'],
  Go: ['golang', 'go lang'],
  Java: ['java'],
  'Spring Boot': ['spring boot', 'springboot'],
  PHP: ['php'],
  Laravel: ['laravel'],
  'C#': ['c#', 'csharp', '.net', 'dotnet', 'asp.net'],
  'C++': ['c++', 'cpp'],
  Rust: ['rust'],
  Ruby: ['ruby', 'ruby on rails', 'rails'],
  // Mobile
  Flutter: ['flutter', 'dart'],
  'React Native': ['react native', 'react-native'],
  Android: ['android', 'kotlin'],
  iOS: ['ios', 'swift', 'swiftui'],
  // Data & Databases
  SQL: ['sql'],
  PostgreSQL: ['postgresql', 'postgres', 'psql'],
  MySQL: ['mysql', 'mariadb'],
  SQLite: ['sqlite', 'd1'],
  MongoDB: ['mongodb', 'mongo'],
  Redis: ['redis'],
  GraphQL: ['graphql'],
  'REST API': ['rest api', 'restful', 'rest'],
  // Cloud & DevOps
  AWS: ['aws', 'amazon web services'],
  GCP: ['gcp', 'google cloud'],
  Azure: ['azure', 'microsoft azure'],
  Cloudflare: ['cloudflare', 'cloudflare workers', 'wrangler'],
  Docker: ['docker', 'dockerfile'],
  Kubernetes: ['kubernetes', 'k8s'],
  'CI/CD': ['ci/cd', 'cicd', 'github actions', 'gitlab ci', 'jenkins'],
  Linux: ['linux', 'ubuntu', 'bash'],
  Git: ['git', 'github', 'gitlab'],
  Terraform: ['terraform'],
  // Data / AI
  'Machine Learning': ['machine learning', 'ml', 'scikit-learn', 'tensorflow', 'pytorch'],
  'Data Analysis': ['data analysis', 'data analytics', 'analisis data'],
  'Power BI': ['power bi', 'powerbi'],
  Tableau: ['tableau'],
  // Design & Product
  Figma: ['figma'],
  'UI/UX': ['ui/ux', 'ui ux', 'ux design', 'ui design', 'product design'],
  'Adobe Photoshop': ['photoshop', 'adobe photoshop'],
  'Adobe Illustrator': ['illustrator', 'adobe illustrator'],
  Canva: ['canva'],
  'Product Management': ['product management', 'product manager', 'roadmap', 'prd'],
  'Agile / Scrum': ['agile', 'scrum', 'kanban', 'jira'],
  // HR, Finance, Accounting & Operations (Indonesia & Global)
  'Microsoft Excel': ['excel', 'ms excel', 'microsoft excel', 'vlookup', 'pivot table', 'spreadsheet'],
  'Microsoft Office': ['ms office', 'microsoft office', 'ms word', 'powerpoint'],
  SAP: ['sap', 'sap erp'],
  Accurate: ['accurate', 'accurate online'],
  Jurnal: ['jurnal.id', 'mekari jurnal'],
  Odoo: ['odoo'],
  Accounting: ['accounting', 'akuntansi', 'general ledger', 'jurnal umum', 'accounting software'],
  Bookkeeping: ['bookkeeping', 'pembukuan', 'financial transactions', 'pencatatan keuangan'],
  'Accounts Payable (AP)': ['accounts payable', 'account payable', 'hutang usaha', 'utang usaha'],
  'Accounts Receivable (AR)': ['accounts receivable', 'account receivable', 'piutang usaha'],
  'Bank Reconciliation': ['bank reconciliation', 'bank reconciliations', 'rekonsiliasi bank'],
  'Financial Reporting': ['financial reporting', 'financial reports', 'financial statements', 'laporan keuangan'],
  'Petty Cash': ['petty cash', 'kas kecil'],
  'Invoicing & Billing': ['invoicing', 'invoices', 'billing', 'faktur', 'penagihan'],
  'Tax / Brevet': [
    'tax',
    'taxation',
    'tax compliance',
    'tax regulations',
    'brevet',
    'brevet a',
    'brevet b',
    'pajak',
    'perpajakan',
    'pph',
    'pph 21',
    'ppn',
    'efaktur',
    'e-faktur',
    'e-bupot',
    'coretax',
    'spt',
  ],
  Audit: ['audit', 'auditing', 'internal audit', 'billing audit', 'billing audits'],
  Finance: ['finance', 'keuangan', 'budgeting', 'cash flow', 'arus kas', 'treasury'],
  'Expense Claims': ['expense claims', 'expense claim', 'reimbursement', 'klaim biaya'],
  Payroll: ['payroll', 'penggajian'],
  BPJS: ['bpjs', 'bpjs ketenagakerjaan', 'bpjs kesehatan'],
  HRIS: ['hris', 'talenta', 'mekari', 'workday', 'bamboohr'],
  Recruitment: ['recruitment', 'rekrutmen', 'talent acquisition', 'interviewing', 'sourcing'],
  'Digital Marketing': ['digital marketing', 'seo', 'sem', 'google ads', 'meta ads', 'facebook ads', 'tiktok ads'],
  'Social Media': ['social media', 'content creator', 'copywriting'],
  Sales: ['sales', 'penjualan', 'b2b', 'b2c', 'business development', 'account executive', 'crm'],
  'Customer Service': ['customer service', 'customer support', 'helpdesk', 'cs'],
  'Project Management': ['project management', 'manajemen proyek', 'pmp'],
  'Supply Chain': ['supply chain', 'logistics', 'logistik', 'procurement', 'purchasing', 'inventory', 'warehouse'],
  'Quality Assurance': ['quality assurance', 'qa', 'testing', 'playwright', 'cypress', 'selenium', 'automation testing'],
  'PLC / Automation': ['plc', 'scada', 'hmi', 'siemens', 'allen-bradley', 'omron', 'modbus', 'autocad', 'electrical'],
  AutoCAD: ['autocad', 'solidworks', 'cad'],
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'about', 'into',
  'more', 'able', 'work', 'working', 'team', 'years', 'year', 'experience', 'required', 'preferred',
  'skills', 'skill', 'knowledge', 'strong', 'good', 'minimum', 'must', 'should', 'using', 'based',
  'dan', 'yang', 'untuk', 'dengan', 'atau', 'dari', 'pada', 'dalam', 'dapat', 'mampu', 'memiliki',
  'pengalaman', 'minimal', 'tahun', 'kerja', 'tim', 'baik', 'secara', 'serta', 'menjadi', 'adalah',
  'sebagai', 'akan', 'lebih', 'tidak', 'juga', 'bisa', 'harus', 'wajib', 'diutamakan', 'kandidat',
  'posisi', 'lowongan', 'perusahaan', 'tugas', 'tanggung', 'jawab', 'kualifikasi', 'persyaratan',
]);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractDocxText(bytes: Uint8Array): string {
  const entries = unzipSync(bytes);
  const xmlKeys = Object.keys(entries)
    .filter((k) => /^word\/(document|header\d*|footer\d*)\.xml$/i.test(k))
    .sort((a, b) => (a === 'word/document.xml' ? -1 : b === 'word/document.xml' ? 1 : a.localeCompare(b)));

  if (xmlKeys.length === 0) return '';

  const chunks: string[] = [];
  for (const key of xmlKeys) {
    const rawXml = strFromU8(entries[key]);
    const withBreaks = rawXml
      .replace(/<w:tab\b[^>]*\/>/gi, ' ')
      .replace(/<w:br\b[^>]*\/>/gi, '\n')
      .replace(/<\/w:p>/gi, '\n')
      .replace(/<\/w:tr>/gi, '\n')
      .replace(/<\/w:tc>/gi, ' | ');
    const stripped = decodeXmlEntities(withBreaks.replace(/<[^>]+>/g, ''));
    if (stripped.trim()) chunks.push(stripped);
  }
  return normalizeWhitespace(chunks.join('\n'));
}

function extractLegacyDocBestEffort(bytes: Uint8Array): string {
  // Legacy binary .doc (OLE2): pull printable ASCII/Latin runs as fallback
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const runs = raw.match(/[A-Za-z0-9@._+\-/,:;() ]{6,}/g) || [];
  const filtered = runs.filter((r) => /[A-Za-z]{3,}/.test(r) && !/Microsoft Word|Normal\.dot|Root Entry|WordDocument/i.test(r));
  return normalizeWhitespace(filtered.join('\n'));
}

export async function extractCvText(
  data: ArrayBuffer | Uint8Array,
  filename: string,
  contentType?: string
): Promise<{ text: string; pageCount: number | null; format: 'pdf' | 'docx' | 'doc' | 'txt' | 'unknown' }> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const lowerName = String(filename || '').toLowerCase();
  const lowerMime = String(contentType || '').toLowerCase();

  const isPdf = lowerName.endsWith('.pdf') || lowerMime.includes('pdf');
  const isDocx =
    lowerName.endsWith('.docx') ||
    lowerMime.includes('wordprocessingml') ||
    (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && !isPdf);
  const isDoc = lowerName.endsWith('.doc') || lowerMime === 'application/msword';
  const isTxt = lowerName.endsWith('.txt') || lowerMime.startsWith('text/');

  if (isPdf) {
    const res = await extractText(bytes, { mergePages: true });
    const text = normalizeWhitespace(Array.isArray(res.text) ? res.text.join('\n') : String(res.text || ''));
    return { text: text.slice(0, 50000), pageCount: res.totalPages || null, format: 'pdf' };
  }

  if (isDocx) {
    const text = extractDocxText(bytes);
    return { text: text.slice(0, 50000), pageCount: null, format: 'docx' };
  }

  if (isDoc) {
    const text = extractLegacyDocBestEffort(bytes);
    return { text: text.slice(0, 50000), pageCount: null, format: 'doc' };
  }

  if (isTxt) {
    const text = normalizeWhitespace(new TextDecoder('utf-8').decode(bytes));
    return { text: text.slice(0, 50000), pageCount: null, format: 'txt' };
  }

  return { text: '', pageCount: null, format: 'unknown' };
}

function matchesTerm(normalizedText: string, term: string): boolean {
  const clean = term.trim().toLowerCase();
  if (!clean) return false;
  // Special handling for symbols like C#, C++, .NET, CI/CD
  const hasSymbols = /[^a-z0-9\s]/.test(clean);
  if (hasSymbols) {
    const re = new RegExp(`(^|[\\s,;/()•|])${escapeRegex(clean)}($|[\\s,;/()•|.])`, 'i');
    return re.test(normalizedText);
  }
  const re = new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i');
  return re.test(normalizedText);
}

function skillMatchesText(normalizedText: string, skill: string): boolean {
  const clean = skill.trim();
  if (!clean) return false;
  if (matchesTerm(normalizedText, clean)) return true;

  // Check if this skill maps to a catalog entry and try its aliases
  const lower = clean.toLowerCase();
  for (const [canonical, aliases] of Object.entries(SKILL_CATALOG)) {
    if (canonical.toLowerCase() === lower || aliases.includes(lower)) {
      if (matchesTerm(normalizedText, canonical)) return true;
      for (const alias of aliases) {
        if (matchesTerm(normalizedText, alias)) return true;
      }
      break;
    }
  }
  return false;
}

export function extractSkillsFromText(text: string): string[] {
  const normalized = ` ${String(text || '').toLowerCase()} `;
  const found: string[] = [];
  for (const [canonical, aliases] of Object.entries(SKILL_CATALOG)) {
    if (matchesTerm(normalized, canonical) || aliases.some((a) => matchesTerm(normalized, a))) {
      found.push(canonical);
    }
  }
  return found;
}

export function estimateExperienceYears(text: string): number | null {
  const currentYear = new Date().getFullYear();

  // 1. Explicit years mention (English & Indonesian, singular & plural)
  const explicitMatches: number[] = [];
  const explicitPatterns = [
    /(\d{1,2})\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:work\s+|professional\s+|relevant\s+)?experience/gi,
    /experience\s*(?:of|:)?\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)/gi,
    /pengalaman(?:\s+kerja)?\s*(?:selama\s+|lebih dari\s+|minimal\s+)?(\d{1,2})\s*\+?\s*tahun/gi,
    /(\d{1,2})\s*\+?\s*tahun\s+pengalaman/gi,
  ];
  for (const pat of explicitPatterns) {
    let m: RegExpExecArray | null;
    while ((m = pat.exec(text)) !== null) {
      const n = Number(m[1]);
      if (n >= 0 && n <= 40) explicitMatches.push(n);
    }
  }

  // 2. Date ranges:
  //    - 2020 - 2024 / 2021 - Present / 2019 – Sekarang
  //    - Jan 2021 - Des 2023 / Agustus 2020 - Hingga saat ini
  //    - 01/2021 - 06/2024 / 2021/01 - 2024/06
  const months =
    '(?:jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu(?:stus)?|agt|aug(?:ust)?|sep(?:tember|t)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)';
  const dateToken = `(?:(?:${months}\\.?\\s+|\\d{1,2}[/-])?((?:19|20)\\d{2})(?:[/-]\\d{1,2})?)`;
  const endToken = `(?:(?:${months}\\.?\\s+|\\d{1,2}[/-])?((?:19|20)\\d{2})(?:[/-]\\d{1,2})?|(present|current|now|sekarang|saat ini|hingga saat ini|kini))`;
  const rangePattern = new RegExp(
    `\\b${dateToken}\\s*(?:[-–—~]|\\bto\\b|s\\.?d\\.?|sampai(?:\\s+dengan)?)\\s*${endToken}\\b`,
    'gi'
  );

  const intervals: Array<[number, number]> = [];
  let rm: RegExpExecArray | null;
  while ((rm = rangePattern.exec(text)) !== null) {
    const start = Number(rm[1]);
    const endYearRaw = rm[2];
    const endKeyword = rm[3];
    const end = endKeyword ? currentYear : Number(endYearRaw);
    if (start >= 1985 && start <= currentYear && end >= start && end <= currentYear + 1) {
      // Check only the current line (not across previous sections) for education keywords
      const lineStart = text.lastIndexOf('\n', rm.index) + 1;
      const lineEndIdx = text.indexOf('\n', rm.index);
      const line = text.slice(lineStart, lineEndIdx === -1 ? text.length : lineEndIdx).toLowerCase();
      const looksLikeEducation =
        /\b(universit|institut|politeknik|sekolah|sma|smk|bachelor|sarjana|diploma|s1|s2|high school|college|academy|fakultas|jurusan|gpa|ipk)\b/.test(
          line
        );
      if (!looksLikeEducation && end - start <= 25) {
        intervals.push([start, Math.min(end, currentYear)]);
      }
    }
  }

  let rangeYears: number | null = null;
  if (intervals.length > 0) {
    intervals.sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [intervals[0]];
    for (let i = 1; i < intervals.length; i++) {
      const last = merged[merged.length - 1];
      if (intervals[i][0] <= last[1]) {
        last[1] = Math.max(last[1], intervals[i][1]);
      } else {
        merged.push(intervals[i]);
      }
    }
    const total = merged.reduce((sum, [s, e]) => sum + Math.max(0.5, e - s), 0);
    rangeYears = Math.min(35, Math.round(total));
  }

  if (explicitMatches.length > 0 && rangeYears !== null) {
    return Math.max(Math.max(...explicitMatches), rangeYears);
  }
  if (explicitMatches.length > 0) return Math.max(...explicitMatches);
  return rangeYears;
}

function detectEducation(text: string): {
  level: ParsedCvProfile['education_level'];
  summary: string | null;
} {
  const checks: Array<{ level: ParsedCvProfile['education_level']; regex: RegExp; label: string }> = [
    { level: 'S3', regex: /\b(s3|ph\.?d|doctorate|doktor)\b/i, label: 'S3 / Doctorate' },
    { level: 'S2', regex: /\b(s2|master(?:'s)?|mba|m\.kom|m\.sc|m\.m\.?|magister)\b/i, label: 'S2 / Master' },
    {
      level: 'S1',
      regex: /\b(s1|sarjana|bachelor(?:'s)?|b\.sc|b\.a\.?|b\.eng|s\.kom|s\.t\.?|s\.e\.?|s\.h\.?|s\.psi|undergraduate)\b/i,
      label: 'S1 / Bachelor',
    },
    { level: 'D3', regex: /\b(d3|d4|diploma|associate(?:'s)?|a\.md)\b/i, label: 'D3 / Diploma' },
    { level: 'SMA/SMK', regex: /\b(sma|smk|high school|sekolah menengah)\b/i, label: 'SMA / SMK' },
  ];

  for (const item of checks) {
    if (item.regex.test(text)) {
      return { level: item.level, summary: item.label };
    }
  }
  return { level: null, summary: null };
}

function detectNameHeuristic(text: string): string | null {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 60)
    .slice(0, 8);

  const skipPattern =
    /^(curriculum vitae|resume|cv|profil|profile|summary|contact|kontak|biodata|data pribadi|portofolio|portfolio|page \d)/i;

  for (const line of lines) {
    if (skipPattern.test(line)) continue;
    if (/@|http|www\.|\d{4,}/i.test(line)) continue;
    const words = line.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 5 && words.every((w) => /^[A-Za-zÀ-ÿ.,'-]+$/.test(w))) {
      return line;
    }
  }
  return null;
}

export function parseCvText(rawText: string, pageCount: number | null = null): ParsedCvProfile {
  const text = normalizeWhitespace(rawText || '');
  const words = text ? text.split(/\s+/).filter(Boolean) : [];

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+?62|0)[\s.-]?8\d{1,3}[\s.-]?\d{3,4}[\s.-]?\d{3,5}|\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,5}/);
  const linkedinMatch = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const githubMatch = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i);
  const portfolioMatch = text.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github|facebook|instagram|twitter|x)\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s,)]*)?/i);

  const skills = extractSkillsFromText(text);
  const estimated_years = estimateExperienceYears(text);
  const edu = detectEducation(text);

  const languageDefs: Array<[string, RegExp]> = [
    ['Indonesian', /\b(indonesian|bahasa indonesia|indonesia)\b/i],
    ['English', /\b(english|bahasa inggris|inggris|toefl|ielts)\b/i],
    ['Mandarin', /\b(mandarin|chinese|hsk)\b/i],
    ['Japanese', /\b(japanese|bahasa jepang|jlpt)\b/i],
    ['Korean', /\b(korean|bahasa korea|topik)\b/i],
  ];
  const languages = languageDefs.filter(([, re]) => re.test(text)).map(([name]) => name);

  const sectionDefs: Array<[string, RegExp]> = [
    ['summary', /\b(summary|about me|profile|profil|tentang saya|ringkasan|objective)\b/i],
    ['experience', /\b(experience|work history|employment|pengalaman kerja|pengalaman|riwayat pekerjaan)\b/i],
    ['education', /\b(education|academic|pendidikan|riwayat pendidikan)\b/i],
    ['skills', /\b(skills|technical skills|competencies|keahlian|kemampuan|keterampilan)\b/i],
    ['certifications', /\b(certification|certifications|licenses|sertifikasi|pelatihan)\b/i],
    ['projects', /\b(projects|portfolio|proyek|portofolio)\b/i],
  ];
  const sections_found = sectionDefs.filter(([, re]) => re.test(text)).map(([name]) => name);

  return {
    full_name: detectNameHeuristic(text),
    email: emailMatch ? emailMatch[0].toLowerCase() : null,
    phone: phoneMatch ? phoneMatch[0].replace(/\s+/g, ' ').trim() : null,
    links: {
      linkedin: linkedinMatch
        ? linkedinMatch[0].startsWith('http')
          ? linkedinMatch[0]
          : `https://${linkedinMatch[0]}`
        : undefined,
      github: githubMatch
        ? githubMatch[0].startsWith('http')
          ? githubMatch[0]
          : `https://${githubMatch[0]}`
        : undefined,
      portfolio: portfolioMatch ? portfolioMatch[0] : undefined,
    },
    skills,
    estimated_years,
    education_level: edu.level,
    education_summary: edu.summary,
    languages,
    sections_found,
    word_count: words.length,
    page_count: pageCount,
  };
}

function extractFallbackKeywords(text: string, limit = 12): string[] {
  const tokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const counts = new Map<string, number>();
  for (const t of tokens) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function inferMinYears(job: JobAtsCriteria): number {
  if (typeof job.min_experience_years === 'number' && job.min_experience_years > 0) {
    return job.min_experience_years;
  }
  const lvl = String(job.experience_level || '').toLowerCase();
  if (lvl === 'entry' || lvl === 'junior' || lvl === 'intern' || lvl === 'fresh') return 0;
  if (lvl === 'mid') return 2;
  if (lvl === 'senior') return 5;
  if (lvl === 'lead' || lvl === 'manager' || lvl === 'director') return 6;
  return 1;
}

export function parseSkillArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((s) => String(s || '').trim()).filter(Boolean)));
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(new Set(parsed.map((s) => String(s || '').trim()).filter(Boolean)));
      }
    } catch {
      return Array.from(
        new Set(
          raw
            .split(/[,;\n]/)
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );
    }
  }
  return [];
}

export function scoreCandidateCv(
  rawText: string,
  job: JobAtsCriteria,
  pageCount: number | null = null
): AtsAnalysisResult {
  const cv_text = normalizeWhitespace(rawText || '');
  const parsed = parseCvText(cv_text, pageCount);

  if (parsed.word_count < 25) {
    return {
      status: 'unreadable',
      score: null,
      cv_text,
      parsed,
      breakdown: {
        required_skills_score: 0,
        preferred_skills_score: 0,
        experience_score: 0,
        readability_score: 0,
        matched_required: [],
        missing_required: parseSkillArray(job.required_skills),
        matched_preferred: [],
        missing_preferred: parseSkillArray(job.preferred_skills),
        warnings: [
          'Teks CV terlalu sedikit atau tidak dapat diekstrak (kemungkinan PDF hasil scan gambar atau file .doc lama).',
        ],
        summary: 'CV tidak dapat dibaca otomatis oleh ATS. Silakan tinjau file asli secara manual.',
      },
    };
  }

  const normalizedCv = ` ${cv_text.toLowerCase()} `;
  const jobCombinedText = [job.title, job.requirements, job.description].filter(Boolean).join('\n');

  // 1. Resolve required & preferred skills
  let requiredSkills = parseSkillArray(job.required_skills);
  if (requiredSkills.length === 0) {
    const inferredFromReq = extractSkillsFromText(job.requirements || '');
    const inferredFromAll = extractSkillsFromText(jobCombinedText);
    const mergedInferred = Array.from(new Set([...inferredFromReq, ...inferredFromAll]));
    if (mergedInferred.length >= 3) {
      requiredSkills = mergedInferred;
    } else {
      // Supplement with top JD keywords so 1 generic skill (e.g. Excel) cannot inflate to 50/50
      const fallback = extractFallbackKeywords(job.requirements || jobCombinedText, 6);
      const lowerSet = new Set(mergedInferred.map((s) => s.toLowerCase()));
      requiredSkills = [...mergedInferred, ...fallback.filter((k) => !lowerSet.has(k))].slice(0, 8);
    }
  }

  let preferredSkills = parseSkillArray(job.preferred_skills);
  const requiredLower = new Set(requiredSkills.map((s) => s.toLowerCase()));
  preferredSkills = preferredSkills.filter((s) => !requiredLower.has(s.toLowerCase()));

  // Match required skills (max 50)
  const matched_required: string[] = [];
  const missing_required: string[] = [];
  for (const skill of requiredSkills) {
    if (skillMatchesText(normalizedCv, skill)) {
      matched_required.push(skill);
    } else {
      missing_required.push(skill);
    }
  }
  const required_skills_score =
    requiredSkills.length > 0
      ? Math.round((matched_required.length / requiredSkills.length) * 50)
      : 35;

  // Match preferred skills or JD keyword overlap (max 20)
  const matched_preferred: string[] = [];
  const missing_preferred: string[] = [];
  let preferred_skills_score = 0;

  if (preferredSkills.length > 0) {
    for (const skill of preferredSkills) {
      if (skillMatchesText(normalizedCv, skill)) {
        matched_preferred.push(skill);
      } else {
        missing_preferred.push(skill);
      }
    }
    preferred_skills_score = Math.round((matched_preferred.length / preferredSkills.length) * 20);
  } else {
    const jdKeywords = extractFallbackKeywords(jobCombinedText, 10).filter((k) => !requiredLower.has(k));
    if (jdKeywords.length > 0) {
      for (const k of jdKeywords) {
        if (matchesTerm(normalizedCv, k)) {
          matched_preferred.push(k);
        } else {
          missing_preferred.push(k);
        }
      }
      preferred_skills_score = Math.round((matched_preferred.length / jdKeywords.length) * 20);
    } else {
      preferred_skills_score = 12;
    }
  }

  // Experience fit (max 20)
  const minYears = inferMinYears(job);
  let experience_score = 10; // neutral if CV doesn't specify years clearly
  if (minYears === 0) {
    experience_score = parsed.estimated_years !== null ? 20 : 14;
  } else if (parsed.estimated_years !== null) {
    if (parsed.estimated_years >= minYears) {
      experience_score = 20;
    } else {
      experience_score = Math.max(4, Math.round((parsed.estimated_years / minYears) * 20));
    }
  }

  // ATS readability & completeness (max 10)
  let readability_score = 3; // extractable text
  if (parsed.email) readability_score += 2;
  if (parsed.phone) readability_score += 2;
  if (parsed.sections_found.length >= 2) readability_score += 2;
  if (parsed.word_count >= 100 && parsed.word_count <= 3000) readability_score += 1;

  const warnings: string[] = [];
  if (!parsed.email) warnings.push('Email tidak terdeteksi di dalam CV.');
  if (!parsed.phone) warnings.push('Nomor telepon tidak terdeteksi di dalam CV.');
  if (parsed.sections_found.length < 2) warnings.push('Struktur bagian CV (Experience/Education/Skills) kurang jelas.');
  if (minYears > 0 && parsed.estimated_years !== null && parsed.estimated_years < minYears) {
    warnings.push(`Estimasi pengalaman (~${parsed.estimated_years} thn) di bawah kebutuhan minimal (${minYears} thn).`);
  }

  const totalScore = Math.max(
    0,
    Math.min(100, required_skills_score + preferred_skills_score + experience_score + readability_score)
  );

  // Merge matched required skills into parsed.skills so custom job skills also show up cleanly
  const allDetectedSkills = Array.from(new Set([...parsed.skills, ...matched_required, ...matched_preferred]));
  parsed.skills = allDetectedSkills;

  const summaryParts: string[] = [];
  if (requiredSkills.length > 0) {
    summaryParts.push(`Cocok ${matched_required.length}/${requiredSkills.length} keahlian utama`);
  }
  if (parsed.estimated_years !== null) {
    summaryParts.push(`estimasi pengalaman ~${parsed.estimated_years} tahun`);
  }
  if (parsed.education_level) {
    summaryParts.push(`pendidikan ${parsed.education_level}`);
  }

  return {
    status: 'parsed',
    score: totalScore,
    cv_text,
    parsed,
    breakdown: {
      required_skills_score,
      preferred_skills_score,
      experience_score,
      readability_score,
      matched_required,
      missing_required,
      matched_preferred,
      missing_preferred,
      warnings,
      summary: summaryParts.length > 0 ? `${summaryParts.join(', ')}.` : 'CV berhasil dianalisis.',
    },
  };
}

export async function analyzeCandidateResume(
  env: Bindings,
  candidateId: string,
  opts?: { reuseText?: boolean; rawBuffer?: ArrayBuffer | Uint8Array; filename?: string; contentType?: string }
): Promise<AtsAnalysisResult | null> {
  const row = await env.DB.prepare(
    `SELECT c.id, c.resume_key, c.resume_name, c.cv_text,
            j.title AS job_title, j.description AS job_description, j.requirements AS job_requirements,
            j.experience_level, j.required_skills_json, j.preferred_skills_json, j.min_experience_years
     FROM candidates c
     JOIN job_openings j ON j.id = c.job_id
     WHERE c.id = ?`
  )
    .bind(candidateId)
    .first<any>();

  if (!row) return null;

  const jobCriteria: JobAtsCriteria = {
    title: row.job_title,
    description: row.job_description,
    requirements: row.job_requirements,
    experience_level: row.experience_level,
    required_skills: parseSkillArray(row.required_skills_json),
    preferred_skills: parseSkillArray(row.preferred_skills_json),
    min_experience_years: Number(row.min_experience_years || 0) || 0,
  };

  try {
    let text = '';
    let pageCount: number | null = null;

    if (opts?.reuseText && row.cv_text && String(row.cv_text).trim().length > 0) {
      text = String(row.cv_text);
    } else if (opts?.rawBuffer) {
      const extracted = await extractCvText(opts.rawBuffer, opts.filename || row.resume_name || 'resume.pdf', opts.contentType);
      text = extracted.text;
      pageCount = extracted.pageCount;
    } else if (row.resume_key) {
      const file = await getFile(env, row.resume_key);
      if (!file) {
        await env.DB.prepare(
          `UPDATE candidates SET ats_status = 'failed', ats_parsed_at = CURRENT_TIMESTAMP WHERE id = ?`
        )
          .bind(candidateId)
          .run();
        return null;
      }
      const extracted = await extractCvText(file.data, row.resume_name || 'resume.pdf', file.contentType);
      text = extracted.text;
      pageCount = extracted.pageCount;
    } else {
      await env.DB.prepare(
        `UPDATE candidates SET ats_status = 'none', ats_score = NULL, ats_breakdown_json = NULL, cv_parsed_json = NULL WHERE id = ?`
      )
        .bind(candidateId)
        .run();
      return null;
    }

    const result = scoreCandidateCv(text, jobCriteria, pageCount);

    await env.DB.prepare(
      `UPDATE candidates
       SET cv_text = ?,
           cv_parsed_json = ?,
           ats_score = ?,
           ats_breakdown_json = ?,
           ats_status = ?,
           ats_parsed_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(
        result.cv_text,
        JSON.stringify(result.parsed),
        result.score,
        JSON.stringify(result.breakdown),
        result.status,
        candidateId
      )
      .run();

    return result;
  } catch (err) {
    await logBackgroundError(env, 'ats-cv:parse', err, { candidateId });
    await env.DB.prepare(
      `UPDATE candidates SET ats_status = 'failed', ats_parsed_at = CURRENT_TIMESTAMP WHERE id = ?`
    )
      .bind(candidateId)
      .run();
    return null;
  }
}
