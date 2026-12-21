# Student Hub Rwanda 🇷🇼

> **Live • Learn • Grow** — The all-in-one companion platform for university students in Rwanda.

Designed to match the dashboard blueprint and UI specifications for student housing, marketplace trade, budgeting & MTN MoMo spending tracking, community circles, immigration & essential services, and career opportunities.

---

## 🚀 Features Overview

1. **🏡 Student Housing**
   - Browse vetted rooms and apartments across Kigali (Gisozi, Kicukiro, Remera) and university towns (Huye, Musanze).
   - Filter by location, price range (RWF), and bedroom count.
   - Send interest directly to landlords with custom messages.
   - Landlords and students can list their own rooms with amenities.

2. **🛍️ Marketplace**
   - Student-to-student commerce for laptops, textbooks, furniture, and appliances.
   - Filter by condition (*Like New, Good, Fair*) and category.
   - Built-in **MTN MoMo / Airtel Money** USSD payment simulator (*182#).
   - Post items for sale with contact information.

3. **💳 Budgeting & Expense Tracker**
   - Set account balance and monthly student budget targets.
   - Record daily expenses (food, rent, transport, entertainment).
   - Category spending breakdown with interactive Pie Chart.
   - **Smart AI Insights**: Alerts for budget depletion, daily spending averages, and market savings tips.

4. **👥 Community Groups**
   - Discover or create university study groups, tech clubs, and social circles.
   - Join/leave groups with live membership tracking.
   - Dedicated group chat room with real-time updates.

5. **🇷🇼 Essential Services Guide**
   - **1. Immigration & Permits**: Detailed visa & student pass requirements for EAC, African, and International students, with DGIE office contacts and Irembo links.
   - **2. Banking & Dahabshiil**: Student account opening guides (BK, BPR, Equity, I&M) and Dahabshiil remittance locations & contacts.
   - **3. SIM Card & Mobile Money**: Biometric SIM registration rules and a 1-click copyable USSD shortcode cheatsheet (`*182#`, bundles, airtime).
   - **4. Healthcare & Insurance**: Key hospitals (King Faisal, CHUK) and Mutuelle de Santé enrollment guide.
   - **5. Kinyarwanda Language Hub**: Interactive vocabulary table for markets, transport, campus, and emergencies with phonetic pronunciation guides and multi-language support (English, French, Swahili).

6. **💼 Opportunities**
   - Internships, part-time jobs, campus ambassador roles, and volunteer opportunities.
   - Direct online student application submission with cover letters and CV links.
   - Post new opportunities.

7. **🎉 Campus Events**
   - Browse campus events published by administrators (hackathons, seminars, career fairs).
   - One-tap registration with live capacity tracking.

8. **❤️ Saved / Favorites**
   - Categorized bookmarks for houses, products, communities, and job postings.

9. **⚙️ Settings & Personalization**
   - Edit student profile (University, Program, Year, Phone, Location).
   - Toggle **Light / Dark Mode** and adjust font size (Compact, Default, Large).
   - Notification preferences.

10. **🌍 Languages**
    - Switch the whole interface between **English, Kinyarwanda, French, and Swahili** (your choice is remembered).

11. **🔐 Authentication**
    - Secure JWT token authentication with bcrypt password hashing.
    - Open student self-registration; the platform seeds a single admin account on first boot.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React, Recharts, React Router v6, Axios, built-in i18n (English / Kinyarwanda / French / Swahili).
- **Backend**: Node.js, Express, **SQLite** (built-in `node:sqlite`), JSON Web Tokens (JWT), bcryptjs, CORS, Dotenv.
- **Payments**: Manual **MTN MoMo / Airtel Money** flow (student sends funds, uploads proof, admin approves).

> Storage lives in `backend/data.db` (SQLite). On first run after an upgrade, any existing `backend/data.json` is migrated automatically. The SQLite backend requires Node.js **22.5+**; on older runtimes the server transparently falls back to the JSON file store.

---

## 🏃‍♂️ How to Run Locally

### 1. Start the Backend API Server
```powershell
cd backend
npm install
npm start
```
The backend server runs on `http://localhost:5000`. It starts with an empty database (no demo content) and seeds a single administrator account.

### 2. Start the Frontend Development App
In a separate terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 👤 Access
- **Students**: click **Create Account** to register a new student account.
- **Administrator (local development only)**: sign in at `/admin/login` with the seeded account `admin@studenthub.rw` / `Admin@2024`.

For production, set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` before
the first server start. The application deliberately refuses to create a known
default administrator account in production.

## Cloudflare Pages deployment

The frontend is prepared for Cloudflare Pages and GitHub deployment. Read
[CLOUDFLARE_PAGES.md](CLOUDFLARE_PAGES.md) before launch: this project includes
an API with database and file-upload requirements that cannot run on static
Pages hosting without a Worker/D1/R2 migration.
