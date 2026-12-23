# ScholarB Academy — Clean Client Demonstration Guide

## 1. Isolated Demo Database
- **Database:** `scholarb_demo_clean` on `127.0.0.1:5439` (`APP_MODE=demo`)
- **Preserved Legacy Snapshot:** `scholarb_local` (untouched 150-student development DB with retired Parent logins and preserved guardian records)
- **Seed Script:** `backend/prisma/seed-demo-clean.ts` (strictly refuses `APP_MODE=production` and non-local/demo/test URLs)
- **Reconciliation Status:** `BALANCED` (`26` checked records, `0` discrepancies)

## 2. Exact Clean Dataset Counts (Verified via SQL)
| Entity | Count | Details |
|---|---|---|
| Admin Accounts (1 Admin Portal) | **3** | Director (`Abhilash Panda`), Finance Manager (`Raghav Menon`), Academic Coordinator (`Priya Nair`) |
| Instructors (Tutor Portal) | **4** | Suresh Verma (CNC), Nisha Kulkarni (Music), Dev Sharma (CAD/3D Printing), Anita Desai (Programming/Robotics) |
| Students (Student Portal) | **8** | Aarav, Ananya, Rohan, Meera, Vihaan, Diya, Arjun, Kavya (`₹0` funding) |
| Sponsor Organizations | **3** | Bharat Precision Industries CSR, Swar Music Foundation, BrightPath Education Trust |
| Sponsorship Programs | **3** | Manufacturing Skills (`₹50,000`), Music & Creative (`₹30,000`), General Education (`₹40,000`) — **Total `₹1,20,000` verified** |
| Courses | **6** | CNC, 3D Printing, Guitar, CAD Modelling, Python & Robotics, Communication & Career |
| Marketplace Products | **8** | 4 linked courses, 1 digital CAD guide, 3 inventory-tracked physical kits/books |
| Hiring Partners | **3** | PrecisionWorks Manufacturing, ProtoForm Labs, RoboNext Systems |
| Career Opportunities | **4** | Manufacturing Apprentice, CAD Design Intern, Digital Fabrication Trainee, Junior Programming Intern |

### Sponsor Funding & Initial Allocations
- **Total Verified Synthetic Funding:** `₹1,20,000` (`12,000,000` paise) — verified via maker-checker (`finance` recorded → `director` verified)
- **Total Initial Allocations:** `₹65,000` (`6,500,000` paise):
  - Aarav `₹10,000`, Ananya `₹8,000`, Rohan `₹12,000`, Meera `₹10,000`, Vihaan `₹7,000`, Diya `₹8,000`, Arjun `₹10,000`, Kavya `₹0`
- **Remaining Unallocated Pool:** `₹55,000` (`5,500,000` paise)
- **Seeded Activity:** Aarav purchased `CNC Cutting Course` (`₹4,000`, enrolled, `90%` progress, certificate issued); Rohan reserved `3D Printing Training Material Kit` (`₹1,500` active `WalletHold`); 1 published announcement; 1 internal message thread.

## 3. Demonstration Credentials (NOT Stored in Tracked Docs)
All **15** unique, randomly generated per-user passwords are stored locally in:
```
backend/.demo-credentials.local.json   (mode 0600, gitignored)
```
No shared universal passwords are used and no plaintext credentials are committed to documentation.

## 4. Running Against `scholarb_demo_clean`
```bash
cd backend
DATABASE_URL="postgresql://scholarb_dev@127.0.0.1:5439/scholarb_demo_clean?schema=public" \
APP_MODE=demo \
node dist/src/main.js
```

## 5. Step-by-Step Client Demo Sequence
1. Sign in to **Admin Portal** as **Director** → view `/admin/wallets` (`₹1,20,000` verified, `₹65,000` allocated, `₹55,000` unallocated, `BALANCED`).
2. Sign in as **Finance Manager** → record a new synthetic receipt in `/admin/sponsors` (note: self-approval is blocked!).
3. Switch to **Director** → verify the receipt (maker-checker enforced).
4. Allocate funding to **Kavya** (starts at `₹0`) → verify wallet updates immediately via double-entry ledger.
5. Sign in to **Student Portal** as **Aarav** → inspect `/student/wallet`, `/student/orders`, `/student/learning` (CNC enrolled), `/student/skills` (verified certificate), `/student/career` (matched opportunities), `/student/guardians` (read-only guardian contact), `/student/fees`, and `/student/messages`.
6. Sign in to **Tutor Portal** as **Suresh Verma** → view `/tutor/courses` (sees Aarav enrolled in CNC with zero wallet data exposed) and `/tutor/messages`.
7. Attempt to visit `/parent` or sign in with retired `PARENT` role → confirm redirect to `/login` and explicit API rejection (`401`/`403`).
8. Run **Reconciliation** in `/admin/wallets` → confirm `BALANCED`, `0` discrepancies.
