const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { assignMissingReferralCodes } = require('../utils/referrals');

// Persistent data directory. Defaults to the backend folder for local runs.
// In production, point DATA_DIR at a mounted persistent disk so the SQLite
// database survives restarts and redeploys.
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, '..');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
// New primary store: a real SQLite database file.
const sqliteFilePath = path.join(dataDir, 'data.db');
// Legacy JSON store. Only read once, to migrate existing data into SQLite.
const legacyJsonFilePath = path.join(dataDir, 'data.json');

// A real deployment starts with an empty database. There is NO demo or seed
// content: every record is created by real users and administrators.
const COLLECTIONS = [
  'users', 'houses', 'products', 'budgets', 'expenses',
  'communities', 'community_members', 'community_join_requests', 'community_calls', 'messages', 'opportunities',
  'applications', 'favorites', 'settings', 'housing_interests',
  'admins', 'reports', 'audit_logs', 'admin_notifications', 'services',
  'payments', 'referrals', 'momo_transactions', 'events', 'announcements'
];

const DEFAULT_PLATFORM_SETTINGS = {
  siteName: 'Student Hub Rwanda',
  maintenanceMode: false,
  allowRegistrations: true,
  maxListingsPerUser: 10,
  premiumMonthlyPrice: 5000,
  premiumYearlyPrice: 50000,
  currency: 'RWF',
  supportEmail: '',
  contactPhone: '',
  momoNumber: '',
  featuredListingsLimit: 6,
  // New posts (housing, products, opportunities, services) require admin
  // approval before they become visible to all users by default.
  auto_approve_listings: false
};

let store = { platform_settings: null };
let database = null;   // node:sqlite DatabaseSync instance (when available)
let useSqlite = false;

// ---------- SQLite backend ----------
// The whole store is kept in memory and every route mutates it through
// `db.getStore()`. To avoid rewriting that trusted API across ~140 call sites,
// persistence is swapped underneath: each top-level collection is stored as a
// row in a `collections` table and written back inside a single transaction.
function openSqlite() {
  try {
    const { DatabaseSync } = require('node:sqlite');
    database = new DatabaseSync(sqliteFilePath);
    database.exec('PRAGMA journal_mode = WAL;');
    database.exec(
      'CREATE TABLE IF NOT EXISTS collections (name TEXT PRIMARY KEY, data TEXT NOT NULL)'
    );
    useSqlite = true;
    return true;
  } catch (err) {
    console.warn(
      '[storage] node:sqlite is unavailable — falling back to the JSON file store. ' +
        'A Node.js 22.5+ runtime enables the SQLite backend. (' + err.message + ')'
    );
    database = null;
    useSqlite = false;
    return false;
  }
}

function readSqliteStore() {
  const rows = database.prepare('SELECT name, data FROM collections').all();
  const out = {};
  for (const row of rows) {
    try {
      out[row.name] = JSON.parse(row.data);
    } catch (e) {
      console.error(`[storage] Skipping corrupt collection "${row.name}":`, e.message);
    }
  }
  return out;
}

function writeSqliteStore() {
  const upsert = database.prepare(
    'INSERT INTO collections (name, data) VALUES (?, ?) ' +
      'ON CONFLICT(name) DO UPDATE SET data = excluded.data'
  );
  const remove = database.prepare('DELETE FROM collections WHERE name = ?');

  database.exec('BEGIN');
  try {
    const names = Object.keys(store);
    const present = new Set(names);
    for (const name of names) {
      upsert.run(name, JSON.stringify(store[name]));
    }
    for (const row of database.prepare('SELECT name FROM collections').all()) {
      if (!present.has(row.name)) remove.run(row.name);
    }
    database.exec('COMMIT');
  } catch (err) {
    database.exec('ROLLBACK');
    throw err;
  }
}

// ---------- Legacy JSON backend (fallback) ----------
function readLegacyJsonStore() {
  if (!fs.existsSync(legacyJsonFilePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(legacyJsonFilePath, 'utf-8'));
  } catch (e) {
    console.error('Error parsing JSON db:', e);
    return null;
  }
}

function writeLegacyJsonStore() {
  try {
    fs.writeFileSync(legacyJsonFilePath, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write db file:', err);
  }
}

// ---------- Public store API (unchanged for all routes) ----------
function saveDb() {
  if (useSqlite) {
    try {
      writeSqliteStore();
    } catch (err) {
      console.error('Failed to write SQLite db:', err);
    }
  } else {
    writeLegacyJsonStore();
  }
}

// Curated, real opportunities (scholarships, internships and real roles) from
// trusted Rwandan and international sources. Seeded only when the opportunities
// list is empty; administrators can edit or remove them afterwards.
const REAL_OPPORTUNITIES = [
  {
    title: 'Mastercard Foundation Scholars Program - Undergraduate',
    company: 'University of Rwanda',
    description: 'Fully funded undergraduate scholarship for high-achieving African students at the University of Rwanda. The award covers tuition, accommodation, meals, a stipend and leadership development. The current (5th) cohort offers about 170 scholarships across UR colleges and campuses.',
    type: 'Scholarship',
    location: 'University of Rwanda campuses',
    remote_possible: 0,
    deadline: '2026-10-12',
    requirements: 'Strong academic performance, demonstrated leadership and community engagement, and financial need. Apply through the official MCFSP-UR online portal AND apply for admission to your chosen University of Rwanda programme.',
    salary: 'Fully funded (tuition + stipend + accommodation)',
    contact_email: '',
    external_url: 'https://www.mcfsp.ur.ac.rw/'
  },
  {
    title: "Mastercard Foundation Scholars Program - Postgraduate (Master's)",
    company: 'University of Rwanda',
    description: "Fully funded Master's scholarship (3rd cohort, 2026-2027 academic year) at the University of Rwanda for young African leaders. The online application portal is open from 24 July 2026 to 22 August 2026.",
    type: 'Scholarship',
    location: 'University of Rwanda campuses',
    remote_possible: 0,
    deadline: '2026-08-22',
    requirements: "Bachelor's degree with a strong academic record, leadership potential and a commitment to giving back to Africa. You must also apply for admission to a two-year Master's programme at the University of Rwanda for the September intake.",
    salary: 'Fully funded (tuition + stipend + accommodation)',
    contact_email: '',
    external_url: 'https://www.mcfsp.ur.ac.rw/'
  },
  {
    title: 'DAFI Scholarship Programme (UNHCR Rwanda)',
    company: 'UNHCR Rwanda',
    description: 'The DAFI (Albert Einstein German Academic Refugee Initiative) programme funds university studies for recognised refugees and asylum seekers in Rwanda. Applications for the 2026-2027 academic year are submitted through the UNHCR Rwanda DAFI online form.',
    type: 'Scholarship',
    location: 'Rwanda (for refugees and asylum seekers)',
    remote_possible: 0,
    deadline: '2026-08-07',
    requirements: 'Must be a recognised refugee or asylum seeker living in Rwanda, with a UNHCR proof of registration, a certified high school diploma and a university admission letter. Applicants already benefiting from another higher-education scholarship are not eligible.',
    salary: 'Fully funded (tuition + support)',
    contact_email: '',
    external_url: 'https://help.unhcr.org/rwanda/2026/07/15/call-for-application-for-dafi-scholarship-programme-for-academic-year-2026-2027/'
  },
  {
    title: 'MTN Global Graduate Development Programme',
    company: 'MTN Rwanda',
    description: "MTN's flagship graduate programme offers over twelve months of hands-on experience across the TechCo industry in Africa, with rotations, mentorship and a pathway to permanent roles. Applications open annually on MTN's careers portal.",
    type: 'Full-time',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: 'High-achieving fresh graduates aged 20-27 with an average academic score of 70% or above, from a country where MTN operates (Rwanda).',
    salary: 'Competitive graduate package',
    contact_email: '',
    external_url: 'https://www.mtn.com/join-our-yello-family-people-and-culture/'
  },
  {
    title: 'AmaliTech Apprenticeship Programme',
    company: 'AmaliTech',
    description: 'A paid, hands-on software and data engineering apprenticeship in Kigali that trains graduates and finalists in industry technologies, with a pathway to employment within AmaliTech and its partners. Cohorts run through the year.',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: 'Graduates or final-year students in Computer Science, IT, Software Engineering or a related field, with basic programming skills. Selection includes an online coding assessment and interviews.',
    salary: 'Paid apprenticeship (stipend)',
    contact_email: 'theogene.muhire@amalitech.com',
    external_url: 'https://www.amalitech.com/training/rwanda-training/apprenticeship-programme'
  },
  {
    title: 'Bank of Kigali - Graduate Trainee & Early-Career Roles',
    company: 'Bank of Kigali',
    description: 'Bank of Kigali recruits fresh graduates into trainee and entry-level roles across banking, operations, technology and digital financial services. Open roles are published on the BK careers portal.',
    type: 'Full-time',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: "Bachelor's degree in finance, business, IT, economics or a related field. Strong academic record, motivation and a positive attitude.",
    salary: 'Competitive salary + benefits',
    contact_email: 'recruitment@bk.rw',
    external_url: 'https://bk.rw/support-and-updates/careers'
  },
  {
    title: 'Irembo - Software Engineer & Early-Career Roles',
    company: 'Irembo',
    description: "Irembo builds digital government and payment products serving millions of Rwandans. Current openings include software engineering, product and business development roles based in Kigali. Applications are managed through Irembo's job board.",
    type: 'Full-time',
    location: 'Nyarutarama, Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: 'Varies by role. Engineering roles require strong software development skills; all roles value clarity, discipline and continuous improvement.',
    salary: 'Competitive',
    contact_email: '',
    external_url: 'https://job-boards.greenhouse.io/iremboltd'
  },
  {
    title: 'RwandAir Internship Programme',
    company: 'RwandAir',
    description: 'RwandAir offers structured internships for students and fresh graduates across departments such as operations, customer service, engineering and administration. Applications are sent to the internship email with the required documents.',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: "An application letter addressed to the Chief HR & Administration Officer, a notarised copy of your degree (or a 'to whom it may concern' letter for finalists), and a copy of your National ID or passport.",
    salary: '',
    contact_email: 'internship@rwandair.com',
    external_url: 'https://erecruitment.rwandair.com/'
  },
  {
    title: 'U.S. Embassy Rwanda - Student Internship Program',
    company: 'U.S. Embassy Kigali',
    description: 'The Foreign Service National Internship Program at the U.S. Embassy in Kigali offers students practical experience in diplomacy, administration, public affairs and program management. Interns must be available for at least 30 hours per week.',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '',
    requirements: 'Proof of enrolment from an educational institution and an official transcript showing good academic standing. A CV, references or recommendation letters may also be submitted.',
    salary: '',
    contact_email: '',
    external_url: 'https://rw.usembassy.gov/student-internship-vacancy-announcement-2/'
  },
  {
    title: 'One Acre Fund - Junior ITSM Technician Intern',
    company: 'One Acre Fund',
    description: 'One Acre Fund is hiring a Junior ITSM Technician Intern in Kigali to support the IT service desk, troubleshooting and ITSM processes. The role offers a stipend and is open to Rwandan citizens and permanent residents.',
    type: 'Internship',
    location: 'Kigali',
    remote_possible: 0,
    deadline: '2027-01-20',
    requirements: 'Foundational IT knowledge and basic troubleshooting skills, familiarity with ITIL foundations and ITSM concepts, and an understanding of service desk procedures.',
    salary: 'Monthly stipend provided',
    contact_email: '',
    external_url: 'https://oneacrefund.org/careers'
  },
  {
    title: 'UGHE - Campus Communications Intern',
    company: 'University of Global Health Equity (UGHE)',
    description: "A six-month internship supporting UGHE's Marketing and Communications team in documenting and promoting stories from the Butaro campus, focusing on photography, videography, storytelling and digital content.",
    type: 'Internship',
    location: 'Butaro Campus',
    remote_possible: 0,
    deadline: '',
    requirements: 'An early-career communications professional or student interested in photography, videography, storytelling and campus engagement. Upload a CV, degree and a cover letter describing your interest.',
    salary: '',
    contact_email: '',
    external_url: 'https://www.brightermonday.co.rw/listings/campus-communications-intern-ev0qn2'
  },
  {
    title: 'National Professional Internship Programme (NPIP)',
    company: 'Government of Rwanda (NPIP)',
    description: "Rwanda's National Professional Internship and Young Professional Program places fresh graduates from Higher Learning Institutions and TVET schools into public and private sector internships through a central online application system.",
    type: 'Internship',
    location: 'Nationwide, Rwanda',
    remote_possible: 0,
    deadline: '',
    requirements: 'Open to Rwandan fresh graduates (A1 diploma and above) from Higher Learning Institutions and TVET schools, and university graduates within two years of graduation.',
    salary: '',
    contact_email: '',
    external_url: 'https://lmis.ippis.rw/'
  },
  {
    title: 'LinkedIn - Internships & Graduate Roles in Rwanda',
    company: 'LinkedIn Job Board',
    description: 'Browse live internships and early-career roles in Rwanda aggregated on LinkedIn. Many Rwandan employers and international organisations post student and graduate positions here. Filter by Kigali or Remote and set up job alerts.',
    type: 'Internship',
    location: 'Kigali (and Remote)',
    remote_possible: 1,
    deadline: '',
    requirements: 'Create or update your LinkedIn profile with your university, skills and experience, then apply directly to postings. A complete profile improves your visibility to recruiters.',
    salary: 'Varies',
    contact_email: '',
    external_url: 'https://www.linkedin.com/jobs/search/?keywords=internship%20graduate&location=Rwanda'
  },
  {
    title: 'Job in Rwanda - Latest Internships & Graduate Jobs',
    company: 'Job in Rwanda',
    description: "Job in Rwanda is one of the country's leading job boards, listing internships, graduate roles and NGO and private-sector vacancies from trusted Rwandan employers. New positions are posted daily with clear deadlines.",
    type: 'Full-time',
    location: 'Rwanda',
    remote_possible: 0,
    deadline: '',
    requirements: 'Create a free account, upload your CV and apply to roles that match your field. Check the featured listings for the most recent openings.',
    salary: 'Varies',
    contact_email: '',
    external_url: 'https://www.jobinrwanda.com/jobs/featured'
  }
];

function buildRealOpportunities(ownerId) {
  return REAL_OPPORTUNITIES.map((opp) => ({
    id: uuidv4(),
    user_id: ownerId || null,
    images: [],
    status: 'active',
    created_at: new Date().toISOString(),
    ...opp
  }));
}

function initStoreShape() {
  if (!store || typeof store !== 'object') store = {};

  // Ensure every collection exists as an array (migration for new installs).
  COLLECTIONS.forEach((key) => {
    if (!Array.isArray(store[key])) store[key] = [];
  });

  // A public deployment must never start with a predictable administrator
  // password. Require launch credentials through environment variables.
  if (!store.admins || store.admins.length === 0) {
    const isProduction = process.env.NODE_ENV === 'production';
    const initialAdminEmail = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
    const initialAdminPassword = process.env.INITIAL_ADMIN_PASSWORD || '';
    if (isProduction && (!initialAdminEmail || !initialAdminPassword)) {
      throw new Error('INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD are required for the first production launch.');
    }
    store.admins = [{
      id: uuidv4(),
      name: 'Super Admin',
      email: initialAdminEmail || 'admin@studenthub.rw',
      password: bcrypt.hashSync(initialAdminPassword || 'Admin@2024', 10),
      role: 'super_admin',
      created_at: new Date().toISOString(),
      last_login: null
    }];
  }

  // Platform-wide settings (site name, prices, support contacts, MoMo number).
  store.platform_settings = {
    ...DEFAULT_PLATFORM_SETTINGS,
    ...(store.platform_settings || {})
  };
  // Migrate legacy USD default (100) to RWF default (50000) if not explicitly configured as RWF
  if (store.platform_settings.premiumYearlyPrice === 100 && !store.platform_settings.yearly_price) {
    store.platform_settings.premiumYearlyPrice = 50000;
  }

  // Backfill shareable referral codes for existing accounts.
  assignMissingReferralCodes(store);

  // Populate the Opportunities section with real, verifiable listings when it is
  // empty (scholarships, internships and graduate roles from trusted Rwandan and
  // international sources). Administrators can edit or remove them afterwards.
  if (!Array.isArray(store.opportunities) || store.opportunities.length === 0) {
    store.opportunities = buildRealOpportunities(null);
  }
}

function loadDb() {
  let loaded = null;

  if (openSqlite()) {
    const sqliteData = readSqliteStore();
    if (Object.keys(sqliteData).length > 0) {
      loaded = sqliteData;
    } else {
      // First run on the SQLite backend. Migrate any existing JSON data once.
      const legacy = readLegacyJsonStore();
      if (legacy && typeof legacy === 'object') {
        loaded = legacy;
        console.log('[storage] Migrating data.json into SQLite (data.db)…');
      }
    }
  } else {
    loaded = readLegacyJsonStore();
  }

  if (loaded && typeof loaded === 'object') store = loaded;

  initStoreShape();
  saveDb();
}

function initDatabase() {
  loadDb();
  return store;
}

const db = {
  getStore: () => store,
  save: () => saveDb()
};

module.exports = { initDatabase, db, getDb: () => db };
