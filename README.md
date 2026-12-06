# 🏗️ Construction Surplus Marketplace

### A Full-Stack Web-Based Marketplace for Buying and Selling Surplus Construction Materials

[![GitHub Repository](https://img.shields.io/badge/GitHub-Repository-black?logo=github)](https://github.com/Rushikesh-ingle/construction-surplus)
[![MySQL](https://img.shields.io/badge/Database-MySQL%208.0.46-blue?logo=mysql)](https://www.mysql.com/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js-green?logo=node.js)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Framework-Express.js-lightgrey?logo=express)](https://expressjs.com/)
[![JavaScript](https://img.shields.io/badge/Language-JavaScript-yellow?logo=javascript)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Proposed Solution](#-proposed-solution)
4. [Project Objectives](#-project-objectives)
5. [Key Features](#-key-features)
6. [Technology Stack](#-technology-stack)
7. [System Architecture](#-system-architecture)
8. [Project Structure](#-project-structure)
9. [Database Design](#-database-design)
10. [Prerequisites](#-prerequisites)
11. [Installation and Setup](#-installation-and-setup)
12. [Environment Configuration](#-environment-configuration)
13. [Database Configuration](#-database-configuration)
14. [Running the Application](#-running-the-application)
15. [API Documentation](#-api-documentation)
16. [Application Modules](#-application-modules)
17. [Security Implementation](#-security-implementation)
18. [Testing](#-testing)
19. [Troubleshooting](#-troubleshooting)
20. [Future Enhancements](#-future-enhancements)
21. [GitHub Repository](#-github-repository)
22. [Author](#-author)
23. [License](#-license)

---

## 📖 Project Overview

**Construction Surplus Marketplace** is a web-based marketplace designed to connect construction companies, contractors, suppliers, builders, and individuals who want to buy or sell surplus construction materials.

During construction and renovation activities, a significant quantity of materials often remains unused. These materials may include cement, bricks, steel, tiles, wood, electrical supplies, plumbing materials, and other construction resources.

Instead of allowing reusable materials to go to waste, this platform provides a centralized digital marketplace where sellers can list their surplus materials and buyers can discover, compare, negotiate, and purchase available materials.

The application provides an organized environment for managing material listings, user accounts, offers, orders, and other marketplace activities.

### 🎯 Project Category

- Full-Stack Web Development
- E-Commerce / Online Marketplace
- Construction Material Management
- Database-Driven Web Application

---

## ❗ Problem Statement

The construction industry frequently generates surplus materials due to:

- Excess purchasing of construction materials.
- Changes in construction plans and requirements.
- Project completion with unused inventory.
- Material wastage and inefficient inventory management.
- Difficulty finding potential buyers for leftover materials.

Traditional methods of selling surplus materials are often unorganized and depend on local contacts, brokers, or manual communication.

There is a need for a centralized platform that makes surplus construction materials easier to discover, buy, sell, and manage.

---

## 💡 Proposed Solution

The Construction Surplus Marketplace provides a digital platform that enables:

- Sellers to register and publish surplus construction materials.
- Buyers to browse and search available materials.
- Users to discover materials based on categories and locations.
- Buyers and sellers to communicate through the platform's offer workflow.
- Users to manage their orders and marketplace activities.
- Users to maintain profiles and interact with the marketplace.

The system aims to improve material utilization, reduce unnecessary wastage, and make surplus construction materials more accessible.

---

## 🎯 Project Objectives

1. Develop a centralized marketplace for surplus construction materials.
2. Provide a user-friendly interface for buyers and sellers.
3. Implement secure user registration and authentication.
4. Enable efficient material listing and management.
5. Provide category-based and location-based material discovery.
6. Support offers and order management.
7. Maintain structured relational data using MySQL.
8. Develop scalable backend APIs.
9. Provide a responsive and organized user experience.
10. Promote resource reuse and reduce construction material wastage.

---

## 🚀 Key Features

### 👤 User Management

- User registration and login.
- User authentication.
- User profile management.
- Role-based user functionality, where implemented.
- Account-related operations.

### 🏗️ Material Management

- Add construction surplus material listings.
- View available material listings.
- Manage material information.
- Organize materials using categories.
- Display material details and images.
- Manage listing-related information.

### 🔍 Search and Discovery

- Search available construction materials.
- Category-based material filtering.
- Location-based material discovery.
- Browse available listings.
- View material details.

### 🤝 Offers and Negotiations

- Create offers for listed materials.
- Manage incoming and outgoing offers.
- Accept or reject offers, where implemented.
- Maintain offer-related information.

### 📦 Order Management

- Manage order information.
- Track order-related details.
- Maintain buyer and seller order information.
- Store order records in the database.

### ⭐ Reviews and Feedback

- Support user feedback and review functionality, where implemented.
- Maintain review-related information.

---

## 🛠️ Technology Stack

The project uses a full-stack web development architecture.

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| Database | MySQL 8.0.46 |
| Database Driver | MySQL2 |
| API Architecture | REST API |
| Authentication | JWT, where configured |
| Version Control | Git |
| Repository Hosting | GitHub |
| Code Editor | Visual Studio Code |
| Development Environment | Windows |

### Frontend

- HTML5
- CSS3
- JavaScript
- Responsive user interface
- API integration

### Backend

- Node.js
- Express.js
- REST API development
- Server-side request handling
- Database integration

### Database

- MySQL
- Relational database management
- SQL queries
- Database relationships
- Primary and foreign key constraints

---

## 🏛️ System Architecture

The application follows a client-server architecture.

The frontend communicates with the backend through HTTP requests. The Express.js backend processes requests, performs business logic, and interacts with the MySQL database.

### Architecture Diagram

```mermaid
flowchart TD
    A[User / Client] --> B[Frontend Application]
    B --> C[HTTP / REST API Requests]
    C --> D[Node.js + Express.js Backend]
    D --> E[Authentication and Business Logic]
    E --> F[MySQL2 Database Connection]
    F --> G[(MySQL Database)]
    G --> F
    F --> E
    E --> D
    D --> C
    C --> B
    B --> A
```

### Application Workflow

1. The user accesses the frontend application.
2. The frontend sends requests to the backend.
3. Express.js receives and processes the requests.
4. Backend logic validates incoming data.
5. MySQL queries retrieve or update database records.
6. The backend returns responses to the frontend.
7. The frontend displays the results to the user.

---

## 📁 Project Structure

The following is the intended high-level structure. Refer to the actual repository for the complete list of files.

```text
construction-surplus-marketplace/
│
├── backend/
│   ├── app.js
│   ├── db.js
│   ├── package.json
│   ├── .env.example
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   └── other backend modules/
│
├── frontend/
│   ├── HTML pages
│   ├── CSS files
│   ├── JavaScript files
│   ├── assets/
│   └── other frontend resources/
│
├── database/
│   └── Database scripts and documentation
│
├── .gitignore
├── README.md
└── package.json (if present)
```

### Important Files

| File | Purpose |
|---|---|
| `backend/app.js` | Backend application entry point |
| `backend/db.js` | MySQL database connection |
| `backend/.env.example` | Backend environment configuration template |
| `backend/package.json` | Backend dependencies and scripts |
| `frontend/` | Frontend application |
| `.gitignore` | Excludes unnecessary and sensitive files |
| `README.md` | Project documentation |

---

## 🗄️ Database Design

The application uses **MySQL 8.0.46** as its relational database management system.

### Database Information

| Property | Value |
|---|---|
| Database Name | `construction_surplus` |
| Database Engine | MySQL |
| MySQL Version | 8.0.46 |
| Host | `127.0.0.1` |
| Port | `3306` |

### Database Responsibilities

The database manages information related to:

- Users and user profiles.
- User roles and permissions.
- Construction material categories.
- Material listings.
- Material images.
- Locations.
- Offers.
- Orders and order items.
- Reviews.
- Other application-related records.

### Database Relationships

The database uses relational concepts such as:

- Primary Keys (PK)
- Foreign Keys (FK)
- One-to-One Relationships
- One-to-Many Relationships
- Referential Integrity

**Note:** Refer to the actual database schema for the complete table definitions, constraints, and relationship diagram.

---

## 💻 Prerequisites

Before installing the project, ensure that the following software is available:

| Software | Requirement |
|---|---|
| Node.js | Installed |
| npm | Installed |
| MySQL Server | 8.0 or compatible |
| MySQL Workbench | Recommended |
| Git | Installed |
| Visual Studio Code | Recommended |
| Web Browser | Chrome or equivalent |

Verify Node.js:

```bash
node --version
```

Verify npm:

```bash
npm --version
```

Verify Git:

```bash
git --version
```

---

## ⚙️ Installation and Setup

Follow these steps to run the project locally.

### Step 1: Clone the Repository

```bash
git clone https://github.com/Rushikesh-ingle/construction-surplus.git
```

Navigate to the project:

```bash
cd construction-surplus
```

### Step 2: Install Backend Dependencies

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file inside the backend directory.

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=construction_surplus
PORT=5000
```

Add other environment variables required by the actual application configuration.

**Important:** Never upload your `.env` file or actual credentials to GitHub.

### Step 4: Configure MySQL

Start your MySQL Server.

Open MySQL Workbench or the MySQL command-line client.

Verify the database:

```sql
SHOW DATABASES;
```

Select the existing database:

```sql
USE construction_surplus;
```

View its tables:

```sql
SHOW TABLES;
```

If you are setting up the project on a new computer, obtain the correct database schema and initialization scripts from the project owner. Do not assume the existing local database is included in the GitHub repository.

### Step 5: Start the Backend

From the backend directory:

```bash
node app.js
```

If the project defines a development script, you can also use:

```bash
npm run dev
```

The backend is configured to use port `5000` in the current local environment.

Expected local backend URL:

```text
http://localhost:5000
```

### Step 6: Start the Frontend

Open another terminal.

Navigate to the frontend directory:

```bash
cd frontend
```

Use the project's configured frontend development command or open its entry page using the supported local development server.

Ensure that the frontend API configuration points to:

```text
http://localhost:5000
```

Use the actual API base path configured in the application.

---

## 🔐 Environment Configuration

The project uses environment variables to separate sensitive configuration from source code.

### Example Backend Configuration

```env
# Server Configuration
PORT=5000

# MySQL Database Configuration
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=construction_surplus

# Authentication Configuration
JWT_SECRET=your_secure_jwt_secret
```

Only include variables actually required by your backend.

### Security Recommendations

- Never commit `.env` files.
- Never expose database passwords.
- Use strong JWT secrets.
- Maintain separate development and production configurations.
- Use `.env.example` to document required variables without exposing secrets.

---

## 🔌 Database Configuration

The application connects to MySQL using the MySQL2 Node.js package.

### Connection Configuration Example

```javascript
const mysql = require("mysql2");
require("dotenv").config();

const db = mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect((error) => {
    if (error) {
        console.error("Database connection failed:", error.message);
        return;
    }

    console.log("MySQL Connected Successfully!");
});

module.exports = db;
```

Use the connection pattern already implemented in the project if it differs from this example.

### Verify Database Connectivity

Run the following SQL query:

```sql
SELECT VERSION();
```

Verify the database:

```sql
SELECT DATABASE();
```

Verify the configured port:

```sql
SELECT @@port;
```

---

## 🌐 API Documentation

The backend exposes HTTP endpoints for communication between the frontend and database.

The API modules cover the application's business functionality, including:

| Module | Purpose |
|---|---|
| Authentication | User registration and login |
| Users | User information and profiles |
| Materials | Construction material listings |
| Categories | Material categorization |
| Locations | Location-related operations |
| Images | Material image management |
| Offers | Buyer and seller offers |
| Orders | Order management |
| Reviews | User feedback |

### API Base URL

```text
http://localhost:5000
```

### HTTP Methods

| Method | Purpose |
|---|---|
| GET | Retrieve information |
| POST | Create new records |
| PUT | Update existing records |
| PATCH | Partially update records |
| DELETE | Remove records |

For the complete endpoint list, request parameters, authentication requirements, and response examples, refer to the actual route definitions in the backend source code.

---

## 🖥️ Application Modules

The platform is organized around the following functional modules:

### 1. Authentication Module

Handles user account access and authentication-related operations.

### 2. User Management Module

Manages user information and profile-related operations.

### 3. Material Management Module

Handles construction material listings and their associated information.

### 4. Search and Filtering Module

Allows users to discover materials based on available search and filtering functionality.

### 5. Offer Management Module

Handles offers and negotiation-related operations.

### 6. Order Management Module

Maintains order-related information and operations.

### 7. Review Module

Supports feedback-related functionality where implemented.

---

## 🔒 Security Implementation

Security is an important aspect of the application.

The backend should protect user information and database operations through appropriate security controls.

Security considerations include:

- Authentication and authorization.
- Secure password storage.
- Environment-based configuration.
- Input validation.
- Parameterized SQL queries.
- Proper error handling.
- Protection of database credentials.
- Access control for protected operations.

Only security features actually implemented in the source code should be considered active protections.

---

## 🧪 Testing

The project can be verified through backend API testing, database queries, and frontend interaction testing.

### Important Verification Areas

| Area | Verification |
|---|---|
| Database | MySQL connection |
| Backend | Server startup |
| Frontend | Page accessibility |
| Authentication | Registration and login |
| Materials | Listing operations |
| Search | Search and location filters |
| Offers | Offer operations |
| Orders | Order creation and management |
| Database | Data persistence |

### Database Verification

```sql
USE construction_surplus;

SHOW TABLES;
```

Verify database connectivity:

```sql
SELECT VERSION(), DATABASE(), @@port;
```

Run any automated tests using the scripts defined in the project's `package.json` files.

---

## 🛠️ Troubleshooting

### 1. MySQL Connection Error

**Possible causes:**
- MySQL service is not running.
- Incorrect database credentials.
- Incorrect database name.
- Incorrect port configuration.

Check the MySQL service:

```powershell
Get-Service MySQL80
```

Check the MySQL port:

```powershell
netstat -ano | findstr :3306
```

### 2. Backend Port Already in Use

Error:

```text
EADDRINUSE: address already in use :::5000
```

Check the process:

```powershell
netstat -ano | findstr :5000
```

Identify the process:

```powershell
Get-Process -Id <PID>
```

Do not terminate an unknown process.

### 3. npm Command Not Found

Verify Node.js and npm:

```bash
node --version
npm --version
```

Install Node.js if it is missing and reopen the terminal.

### 4. Missing Dependencies

Navigate to the backend directory:

```bash
npm install
```

### 5. Database Access Denied

Verify:

- MySQL username.
- MySQL password.
- Database permissions.
- Environment variable configuration.

### 6. Frontend Cannot Connect to Backend

Verify:

- Backend server is running.
- API base URL is correct.
- Backend port is correct.
- CORS configuration is appropriate.
- Network requests are reaching the backend.

---

## 🔮 Future Enhancements

Potential improvements for future versions include:

- Online payment gateway integration.
- Real-time buyer and seller communication.
- Advanced material recommendation system.
- Improved location-based discovery.
- Order status notifications.
- Admin analytics dashboard.
- Material price comparison.
- Cloud-based image storage.
- Automated deployment pipeline.
- Production hosting and monitoring.
- Advanced reporting and analytics.

These are proposed enhancements and should not be considered implemented functionality unless added to the application.

---

## 📂 GitHub Repository

The complete project source code is maintained in GitHub.

**Repository:** [Construction Surplus Marketplace](https://github.com/Rushikesh-ingle/construction-surplus)

### Clone the Repository

```bash
git clone https://github.com/Rushikesh-ingle/construction-surplus.git
```

### Navigate to the Project

```bash
cd construction-surplus
```

### Pull the Latest Changes

```bash
git pull origin main
```

---

## 👨‍💻 Author

**Rushikesh Ingle**

B.Tech – Computer Science and Engineering

Interested in Full-Stack Development, Backend Engineering, Database Management, and Software Development.

### GitHub

[![GitHub](https://img.shields.io/badge/GitHub-Rushikesh--ingle-black?logo=github)](https://github.com/Rushikesh-ingle)

**Project Repository:**  
https://github.com/Rushikesh-ingle/construction-surplus

---

## 📜 License

No license information is specified here. Refer to the repository's `LICENSE` file, if present, for the applicable licensing terms.

---

<p align="center">
  <b>Construction Surplus Marketplace</b>
  <br>
  Building a smarter and more sustainable construction material marketplace.
  <br><br>
  ⭐ If you find this project interesting, consider starring the repository!
</p>
