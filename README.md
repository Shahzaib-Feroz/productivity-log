# Daily Productivity Log

A modern, responsive productivity tracking web application built with **HTML5, CSS3, JavaScript (ES Modules), Chart.js, Firebase Authentication, and Cloud Firestore** (Free Spark Plan).

Designed for university Software Engineering coursework, Daily Productivity Log lets users record focus sessions, run a persistent live focus timer, manage session history (full CRUD), and analyze daily and weekly productivity totals.

---

## Features

- **Landing Page (`index.html`)**: Clean SaaS-inspired introduction with feature highlights and quick navigation.
- **Firebase Authentication (`login.html`, `signup.html`)**: Email & password registration, login, logout confirmation, form validation, friendly error messages, and protected private routes.
- **Dashboard (`dashboard.html`)**:
  - Today's total focus time & session count.
  - Current week's total focus time & 7-day daily average.
  - Persistent **Focus Timer** (Start, Pause, Resume, Stop & Save, Reset) using timestamps in `localStorage` so elapsed time is never lost on tab switches or page reloads.
  - Daily category breakdown chart & Weekly Monday–Sunday bar chart (Chart.js).
  - Recent focus sessions table & Quick Add Session modal.
- **Sessions & History (`sessions.html`)**:
  - Add Focus Session form with automatic duration calculation and validation (`endTime > startTime`).
  - Search by title/notes, filter by category, filter by date.
  - Edit session modal and Delete confirmation modal synced with Cloud Firestore.
- **Daily Productivity (`daily-report.html`)**: Select any date to view total focus time, session count, top category, Chart.js breakdown, and session list.
- **Weekly Productivity (`weekly-report.html`)**: Navigate weeks (Monday–Sunday) to view weekly total, session count, daily average (`total / 7`), most productive day, weekly bar chart, category doughnut chart, and day-by-day breakdown table.
- **Light & Dark Mode**: Saved in `localStorage` and applied across all pages and charts.

---

## Technologies Used

- **Frontend**: HTML5, CSS3, Vanilla JavaScript (ES6 Modules)
- **Charts**: Chart.js v4 (CDN)
- **Backend-as-a-Service (Free Spark Plan)**:
  - Firebase Authentication (Email/Password)
  - Firebase Cloud Firestore (NoSQL Database)
  - Firebase Security Rules

---

## Project Structure

```text
daily-productivity-log/
├── index.html             # Landing page
├── login.html             # User login page
├── signup.html            # User registration page
├── dashboard.html         # Main dashboard + Focus Timer + Charts
├── sessions.html          # Add Focus Session + Session History (CRUD)
├── daily-report.html      # Daily productivity report
├── weekly-report.html     # Weekly productivity report (Mon–Sun)
├── firestore.rules        # Cloud Firestore Security Rules
├── README.md              # Documentation & deployment guide
├── css/
│   └── style.css          # Complete responsive design system (Light & Dark mode)
└── js/
    ├── firebase-config.js # Firebase initialization & config
    ├── auth.js            # Auth logic, route protection, user profile
    ├── db.js              # Firestore CRUD operations (focusSessions)
    ├── timer.js           # Timestamp-based persistent Focus Timer
    ├── dashboard.js       # Dashboard stats, charts, quick add
    ├── sessions.js        # Add, search, filter, edit, delete sessions
    ├── reports.js         # Daily & Weekly report calculations & charts
    ├── theme.js           # Light/Dark mode manager
    └── utils.js           # Shared date, duration, toast, and UI helpers
```

---

## Firebase Setup Guide (Beginner-Friendly)

### 1. Create a Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/).
2. Click **Add project** (or **Create a project**).
3. Enter a project name (e.g., `daily-productivity-log`) and click **Continue**.
4. You can disable Google Analytics (optional for this assignment) and click **Create project**.

### 2. Enable Firebase Authentication
1. In the left sidebar, click **Build** → **Authentication**.
2. Click **Get started**.
3. Under **Sign-in method**, click **Email/Password**.
4. Toggle **Enable** on, then click **Save**.

### 3. Create Cloud Firestore Database
1. In the left sidebar, click **Build** → **Firestore Database**.
2. Click **Create database**.
3. Choose **Start in production mode** (we will add our own secure rules in Step 5) and click **Next**.
4. Select a Cloud Firestore location near you and click **Enable**.

### 4. Connect Firebase to Your Frontend
1. In Firebase Console, click the **Gear icon** next to *Project Overview* → **Project settings**.
2. Scroll down to **Your apps** and click the **Web icon (`</>`)**.
3. Register the app (e.g., `Daily Productivity Log`) and click **Register app**.
4. Copy the `firebaseConfig` object shown on screen.
5. Open `js/firebase-config.js` in this project and replace the placeholder values inside `export const firebaseConfig = { ... }`.

### 5. Apply Firestore Security Rules
1. In Firebase Console, go to **Build** → **Firestore Database** → **Rules** tab.
2. Open the `firestore.rules` file from this repository, copy its entire contents, and paste it into the Firebase Rules editor.
3. Click **Publish**.

---

## Firestore Database Structure

### `users/{userId}`
| Field       | Type      | Description                     |
|-------------|-----------|---------------------------------|
| `name`      | string    | User's full name                |
| `email`     | string    | User's email address            |
| `createdAt` | timestamp | Server timestamp of signup      |

### `focusSessions/{sessionId}`
| Field             | Type      | Description                                                        |
|-------------------|-----------|--------------------------------------------------------------------|
| `userId`          | string    | Firebase Auth UID of the owner                                     |
| `title`           | string    | Session title (e.g., "Algorithms Study")                           |
| `category`        | string    | `Study`, `Programming`, `Reading`, `Assignment`, `Work`, or `Other`|
| `date`            | string    | Local date in `YYYY-MM-DD` format                                  |
| `startTime`       | string    | Start time in `HH:MM` (24h) format                                 |
| `endTime`         | string    | End time in `HH:MM` (24h) format                                   |
| `durationMinutes` | number    | Positive integer duration in minutes                               |
| `notes`           | string    | Optional session notes                                             |
| `createdAt`       | timestamp | Server timestamp when saved                                        |

---

## Running Locally

Because this project uses ES Modules (`<script type="module">`), open it via a local web server (not `file://`):

- **Using VS Code**: Install the *Live Server* extension, right-click `index.html`, and select **Open with Live Server**.
- **Using Node.js**: Run `npx serve .` in the project folder.
- **Using Python**: Run `python -m http.server 5500` and open `http://localhost:5500`.

---

## Deploying to GitHub & Vercel

1. **Push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Daily Productivity Log Firebase app"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/daily-productivity-log.git
   git push -u origin main
   ```
2. **Deploy on Vercel**:
   - Sign in to [Vercel](https://vercel.com/) with GitHub.
   - Click **Add New...** → **Project**, select your repository, and click **Deploy** (no build command needed).
3. **Add Vercel Domain to Firebase Authorized Domains**:
   - Copy your live Vercel URL (e.g., `daily-productivity-log.vercel.app`).
   - In Firebase Console, go to **Authentication** → **Settings** → **Authorized domains** → **Add domain** and paste your Vercel domain.
