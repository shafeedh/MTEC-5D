# Mobile Card Compatibility Management Web Application

> **Mobile Card Manager** is a complete, mobile-first web application designed for mobile phone accessory shops. It manages tempered glass packaging cards stored in physical boxes, provides fast smartphone compatibility searches, and features camera-based card registration with Google Cloud Vision OCR model extraction.

---

## 1. Architecture & Tech Stack

```mermaid
graph TD
    A[Shop Employee Mobile/Desktop Browser] -->|React 18 + Vite + Tailwind| B(Mobile Card Manager Frontend)
    B -->|REST/JSON over CORS| C[Google Apps Script Web App API]
    C -->|Batch Read/Write| D[Google Sheets Database]
    C -->|Blob File Storage| E[Google Drive Image Folder]
    C -->|TEXT_DETECTION| F[Google Cloud Vision API]
    B -.->|Offline / Local Sandbox| G[(Browser LocalStorage Engine)]
```

### Frontend
- **React.js (v18)** with hooks and responsive component architecture
- **Vite (v5)** for lightning-fast HMR and optimized production builds
- **Tailwind CSS** for a clean, touch-friendly mobile-first UI
- **React Router (v6)** with `/search` as the default landing route
- **Lucide React** for modern iconography
- **HTML5 Camera API (`navigator.mediaDevices.getUserMedia`)** for rear/front camera viewfinder and canvas snapshots

### Backend & Database
- **Backend**: Google Apps Script (`doGet` / `doPost` Web App endpoints with CORS support)
- **Database**: Google Sheets ("Mobile Card Management Database")
- **Image Storage**: Google Drive dedicated folder (`Mobile_Card_Manager_Images`)
- **OCR**: Google Cloud Vision API (`TEXT_DETECTION`) with specialized packaging model parser

---

## 2. Project Structure

```
mobile-card-manager/
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── components/
│       │   ├── Navbar.jsx              # Mobile top bar with logo & connection status
│       │   ├── Sidebar.jsx             # Desktop sidebar navigation
│       │   ├── MobileBottomNav.jsx     # Mobile bottom touch navigation bar
│       │   ├── BoxBadge.jsx            # High-visibility prominent physical box pill
│       │   ├── CardModal.jsx           # Card registration / edit modal
│       │   ├── CameraCaptureModal.jsx  # Device camera viewfinder & snapshot confirmation
│       │   ├── OCRReviewModal.jsx      # Packaging text review & model tag editor
│       │   ├── DeleteConfirmModal.jsx  # Safe confirmation dialog
│       │   └── Toast.jsx               # Feedback notifications
│       ├── pages/
│       │   ├── SearchCards.jsx         # Most important module: fast box & card finder
│       │   ├── Dashboard.jsx           # Overview statistics and quick actions
│       │   ├── BoxManagement.jsx       # Physical boxes CRUD & contents inspector
│       │   ├── CardManagement.jsx      # Tempered card registration & camera OCR
│       │   ├── ModelManagement.jsx     # Mobile models & dual-unit size calculator
│       │   └── Settings.jsx            # Backend GAS URL and Vision API config
│       ├── services/
│       │   ├── api.js                  # Unified API client (GAS + LocalStorage engine)
│       │   ├── camera.js               # MediaDevices stream & snapshot capture
│       │   ├── ocr.js                  # Cloud Vision API & packaging token parser
│       │   └── mockData.js             # Realistic initial accessory shop seed data
│       └── utils/
│           └── converters.js           # 1 inch = 2.54 cm bidirectional conversion
├── backend/
│   ├── Code.gs                         # Router, dispatcher, CORS, bootstrap
│   ├── Boxes.gs                        # Boxes CRUD and non-empty deletion guard
│   ├── Cards.gs                        # Cards CRUD and cascade deletion
│   ├── Models.gs                       # Mobile models CRUD and duplicate checks
│   ├── Compatibility.gs                # Many-to-many card-to-model relations
│   ├── Search.gs                       # Search by brand, model, inches, cm
│   ├── Images.gs                       # Google Drive image upload and sharing
│   ├── OCR.gs                          # Vision API integration and text parser
│   ├── Setup.gs                        # 1-click database & sample data initialization
│   └── MobileCardManager_AllInOne.gs   # Bundled file for 1-click copy-paste deployment
└── README.md
```

---

## 3. Google Sheets Database Schema

Create a Google Spreadsheet named **`Mobile Card Management Database`**.

The database comprises 4 relational worksheets:

### Sheet 1: `Boxes`
| Column Header | Type | Description |
|---|---|---|
| `box_id` | String | Unique Box ID (e.g., `BOX_1A2B3C`) |
| `box_number` | String | Unique physical box label (e.g., `BOX001`, `BOX002`) |
| `description` | String | Physical rack, shelf, or drawer location |
| `created_at` | ISO Timestamp | Record creation date |
| `updated_at` | ISO Timestamp | Last modification date |

> **Business Rule**: A box containing cards cannot be deleted unless cards are first reassigned or deleted.

### Sheet 2: `Cards`
| Column Header | Type | Description |
|---|---|---|
| `card_id` | String | Unique Card ID (e.g., `CRD_9X8Y7Z`) |
| `card_name` | String | Product packaging title (e.g., `11D Super Glass - Realme 5/C`) |
| `box_id` | String | Foreign key reference to `Boxes.box_id` |
| `card_image_url` | String | Direct Google Drive URL to packaging photograph |
| `description` | String | Optional description (full glue, black border, matte, etc.) |
| `created_at` | ISO Timestamp | Record creation date |
| `updated_at` | ISO Timestamp | Last modification date |

> **Business Rule**: Every card must belong to exactly one physical box. Deleting a card cascades deletion to its compatibility mappings.

### Sheet 3: `Mobile Models`
| Column Header | Type | Description |
|---|---|---|
| `model_id` | String | Unique Model ID (e.g., `MDL_4K5L6M`) |
| `brand` | String | Brand name (Mandatory; e.g., `Realme`, `Apple`, `Samsung`) |
| `model_name` | String | Model name (Mandatory; e.g., `C11`, `iPhone 14`, `Galaxy A15`) |
| `display_size_inches` | Number (Optional) | Screen diagonal in inches (e.g., `6.53`) |
| `display_size_cm` | Number (Optional) | Screen diagonal in cm (e.g., `16.59`) |
| `created_at` | ISO Timestamp | Record creation date |
| `updated_at` | ISO Timestamp | Last modification date |

> **Business Rules**:
> - Brand and Model Name are mandatory.
> - Display size is **strictly optional**.
> - Bidirectional calculation: `1 inch = 2.54 cm`. Entering either auto-computes the other.
> - Duplicate brand + model name combinations are prevented.

### Sheet 4: `Card Compatibility`
| Column Header | Type | Description |
|---|---|---|
| `compatibility_id` | String | Unique mapping ID (e.g., `CMP_112233`) |
| `card_id` | String | Foreign key reference to `Cards.card_id` |
| `model_id` | String | Foreign key reference to `Mobile Models.model_id` |

> **Business Rule**: Many-to-many relationship. One card supports multiple mobile models, and one phone model can be supported by multiple cards.

---

## 4. Google Apps Script Backend Setup (5 Minutes)

### Step 1: Open Apps Script Editor
1. Open your Google Spreadsheet or go to [sheets.new](https://sheets.new).
2. Rename the spreadsheet to `Mobile Card Management Database`.
3. In the top toolbar, click **Extensions > Apps Script**.

### Step 2: Paste the Code
You can choose either option:
- **Option A (Fastest)**: Copy the entire contents of `backend/MobileCardManager_AllInOne.gs` into `Code.gs`.
- **Option B (Modular)**: Create separate script files matching `backend/` (`Code.gs`, `Boxes.gs`, `Cards.gs`, `Models.gs`, `Compatibility.gs`, `Search.gs`, `Images.gs`, `OCR.gs`, `Setup.gs`).

### Step 3: Run Database Setup Function
1. In the Apps Script toolbar function dropdown, select **`setupDatabase`**.
2. Click **Run**.
3. Accept the Google permissions prompt.
4. Apps Script will automatically create all 4 worksheets with headers, color formatting, and seed initial test data.

### Step 4: Configure Script Properties (Optional)
If you want to use Google Cloud Vision OCR:
1. In Apps Script, go to **Project Settings** (gear icon on the left).
2. Under **Script Properties**, click **Add script property**:
   - Property: `VISION_API_KEY`
   - Value: Your Google Cloud Vision API key
   - (Optional) `DRIVE_FOLDER_NAME`: `Mobile_Card_Manager_Images`

### Step 5: Deploy as Web App
1. In the top right corner of Apps Script, click **Deploy > New deployment**.
2. Click the gear icon next to "Select type" and select **Web app**.
3. Configure the settings:
   - **Description**: `Mobile Card Manager Production API`
   - **Execute as**: `Me (<your-email>)`
   - **Who has access**: `Anyone` *(Crucial so the frontend can query without OAuth redirects)*
4. Click **Deploy**.
5. Copy the generated **Web App URL** (format: `https://script.google.com/macros/s/.../exec`).

---

## 5. Frontend Setup & Local Development

### Prerequisites
- Node.js v18+ (verified on Node v22)
- npm or pnpm

### Installation
```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# (Optional) Set your environment variables
cp .env.example .env
```

In `.env`:
```env
VITE_GAS_URL=https://script.google.com/macros/s/AKfycb.../exec
VITE_VISION_API_KEY=AIzaSy...
```

### Run Locally
```bash
npm run dev
```
Open your browser at `http://localhost:3000`. The application will start immediately on the **Search Cards** screen.

### Build for Production
```bash
npm run build
```
The compiled, production-ready static assets will be in `frontend/dist/`.

---

## 6. How the Shop Employees Use the App

### 1. Instant Customer Search (Default Screen)
When a customer walks in asking for tempered glass for e.g. **"Realme C11"** or **"iPhone 14"**:
1. Open the app (loads `/search` instantly).
2. Type `C11` or `iPhone 14` in the search bar.
3. The app instantly displays the matching card with a **prominent green Box Badge (e.g. `BOX001`)**.
4. The shop employee walks directly to physical box `BOX001` and retrieves the glass in seconds.

### 2. Searching by Display Size
- Type `6.53` or `6.53 inches` or `16.58 cm`.
- The search engine converts cm to inches internally.
- Switch between **Exact Match** and **Approximate Match** with customizable tolerance (e.g. `±0.05 inches`).

### 3. Registering a Card with Camera OCR
1. Go to **Cards > Register New Card**.
2. Select the physical box assignment.
3. Tap **Take Photo** to open the device camera viewfinder.
4. Align the phone packaging within the guidelines and tap the capture button.
5. Tap **Scan & Extract Models with OCR**.
6. The app extracts text (e.g. `FOR REALME 5/5S/5i/6i/C11/C12/C15...`), strips marketing buzzwords (`9D`, `Curved`, `Tempered Glass`), and presents the models in an **OCR Review Modal**.
7. Tap &times; on any noise tokens, add missing models if needed, and click **Confirm Models**.
8. All models are automatically linked to the card!

### 4. Managing Storage Boxes
1. Navigate to **Boxes**.
2. Click **Add New Box** (e.g. `BOX006`).
3. Click any box to inspect all tempered cards stored inside.
4. Attempting to delete a box with cards triggers an error preventing accidental inventory disruption.

---

## 7. Verification Checklist

- [x] Responsive layout with desktop sidebar & mobile bottom navigation
- [x] Default landing page is Search Cards (`/search`)
- [x] Search by Brand (e.g., Realme, Samsung, Apple)
- [x] Search by Model Name (partial & case-insensitive)
- [x] Search by Screen Size in inches and cm (with Exact vs Approximate ± tolerance)
- [x] High-contrast, prominent Box Number badge on search results
- [x] Camera capture using HTML5 MediaDevices with front/rear flip
- [x] Device gallery image upload fallback
- [x] Google Cloud Vision OCR with specialized packaging token parser
- [x] OCR review screen allowing manual corrections and confirmation before saving
- [x] Google Drive image storage
- [x] Google Sheets database with 4 worksheets (`Boxes`, `Cards`, `Mobile Models`, `Card Compatibility`)
- [x] Guard preventing deletion of non-empty boxes
- [x] Cascade deletion of compatibility records when cards or models are deleted
- [x] Two-way dynamic auto-conversion between inches and cm (1" = 2.54 cm)
- [x] Models can be saved without display size
- [x] Duplicate brand + model prevention
- [x] Seamless toggle between live Google Sheets and local sandbox mode
