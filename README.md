# Maskan

Maskan brings together everything a hostel community needs: smooth student onboarding, room and bed tracking, rent & deposit clarity, daily mess management, resident requests, and an interactive 3D floor view, all wrapped in a clean, approachable workspace for Owners, Students, and Operators.

## What Maskan Helps You Do

| Experience | What's Included |
| :--- | :--- |
| **Resident Onboarding** | Fast student profiles with guardian details, institute info, CNIC formatting, and roommate directories. |
| **Rooms & Bed Tracking** | Clear floor-by-floor occupancy views so managers always know which rooms and beds are available. |
| **Rent, Receipts & Deposits** | Monthly invoices in PKR, downloadable receipts, separate security deposit tracking, and Safepay checkout support. |
| **Mess & Daily Dining** | Monthly meal plans, daily meal ordering, and easy pass verification for dining halls. |
| **Requests & Announcements** | Residents can submit maintenance or leave requests and read hostel notices in one place. |
| **Interactive 3D Hostel View** | Explore building floors and spot room updates visually in an interactive 3D viewport. |
| **Staff & Hostel Expenses** | Keep track of staff payroll periods, day-to-day hostel expenses, and clean CSV exports. |
| **Instant Role Sandbox** | Try out the Owner, Student, and Developer views right away without creating an account first. |

> **Want to explore before setting up any keys?**
> Launch the app locally and open the built-in Interactive Demo directly from the landing page. You can switch between Owner, Student, and Developer perspectives with pre-loaded sample data.

## Quick Start

Get Maskan running on your machine in just a couple of minutes.

1. **Clone the repository**

   ```bash
   git clone git@github.com:0xGhost63/Maskan.git
   cd Maskan
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables** (optional for demo mode)

   Copy the example environment file to create your local configuration:

   ```bash
   cp .env.example .env.local
   ```

   Inside `.env.local`, fill in your Safepay credentials if you want to test online payment flows:

   ```
   SAFEPAY_PUBLIC_KEY=your_public_key
   SAFEPAY_SECRET_KEY=[redacted]
   SAFEPAY_ENVIRONMENT=sandbox
   ```

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000` in your browser and start exploring.

   > **Note:** Running on another device on your local Wi‑Fi? `npm run dev` binds to `0.0.0.0:3000`, so you can preview it from phones or tablets on the same network too.

## Available Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server on port 3000 |
| `npm run build` | Bundle the production web application into `dist/` |
| `npm run preview` | Preview the production build locally on port 3000 |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run the automated test suite (`node --test tests/*.test.ts`) |
| `npm run test:rules` | Run Firestore security rules tests against the Firebase emulator |

## Contributing

Contributions, bug reports, and UI/UX polish ideas are always welcome.

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Run `npm run lint && npm test` to verify everything passes
4. Commit your changes and open a Pull Request

## License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for full details.

---

*Built for comfortable hostel living.*