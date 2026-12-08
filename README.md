# Vishwakarma Institute of Technology (VIT), Pune
## Semester III Examination Result Portal (Academic Year 2024-2025)
### Second Year B.Tech (Computer Engineering / IT) - Class: Div D (75 Students)
**Tech Stack:** HTML5, CSS3, JavaScript, Python (Flask), SQLite / MySQL

---

## 1. Project Overview
This project is an interactive, responsive semester examination result portal developed for **Vishwakarma Institute of Technology (VIT), Pune**.

The portal calculates, manages, and presents semester examination results for a class of **75 students (Div D)** across three core subjects:
1. **Advanced Data Structures (ADS)** - Code: CS2001 (3 Credits)
2. **Artificial Intelligence (AI)** - Code: CS2003 (3 Credits)
3. **Operating Systems (OS)** - Code: CS2005 (3 Credits)

**Total Registered Credits:** 9 Credits (3 + 3 + 3)

---

## 2. Authentication System

### Student Portal (Sign In & Sign Up)
- **Sign In:** Student enters PRN (or Roll Number) and Password.
  - Default password for all students: `student123` (or student PRN).
- **Sign Up:** Students can register or set their custom password with their PRN, Roll Number, and Name.
- **Personalized Marksheet View:**
  - Once signed in, the student sees **only their own official marksheet**.
  - No public search or dropdown on the student portal.
  - Candidate details: Name, PRN, Roll Number, Division D, Academic Year 2024-25.
  - Authentic VIT Pune Header with Logo (`vit_logo.png`) and watermark.
  - Tabular Course Grades Table: Course Code, Course Title, Credits (3), MSE Marks (30%), ESE Marks (70%), Total Marks (100), Letter Grade, Grade Point, Credit Points.
  - Summary section: Credits Registered (9), Credits Earned, Aggregate Marks (/300), Final SGPA, Status (PASSED / FAILED).
  - One-click **Download Official PDF** and **Print Marksheet** buttons.
  - Dedicated **Sign Out** button in the top navigation bar.

### Admin Portal (Sign In & Sign Up)
- **Sign In:** Admin enters Username (`admin`) and Password (`admin123`).
- **Sign Up:** Additional administrator accounts can be registered.
- **Admin Dashboard Features:**
  - **Student Management (Add, Modify, Delete):**
    - **Dedicated Page Interface:** Add Student and Modify Student open in a dedicated full web page view section with natural vertical scrolling and a top navigation back button, completely eliminating modal popup scroll traps.
    - **Add Student:** Create a new student record with Name, Roll Number, PRN, Division, and individual subject MSE (30%) & ESE (70%) marks.
    - **Modify Student:** Edit student name, roll number, PRN, division, and marks for any subject with live calculation of totals, grades, and SGPA.
    - **Password Privacy Guarantee:** Administrators cannot view or modify student passwords. Student passwords are created and managed solely by students via login/signup. Default password for new student records is set to `student123`.
    - **Delete Student:** Remove student record with clean confirmation dialog; automatically recalculates class ranklists, marksheets, and updates all databases.
  - **Subject Rank Lists:**
    - Choose subject: Overall Class Ranklist, Advanced Data Structures (ADS), Artificial Intelligence (AI), or Operating Systems (OS).
    - Ranked list of all students from Rank 1 to N with View, Edit, and Delete action buttons.
  - **Student Search Section:**
    - Live search across all students by Name, PRN, or Roll Number.
    - Displays student cards with all 3 subject marks (ADS, AI, OS) simultaneously along with View, Edit, and Delete actions.
  - **Class Master Sheet:**
    - Consolidated table of all students with Pass/Fail filter.
    - Direct Add Student button and one-click **Export to CSV** button (`VIT_Pune_Semester3_Div_D_Results.csv`).

---

## 3. Academic Constraints & Verification

| Requirement | Value | Status |
| :--- | :--- | :---: |
| Total Class Size | Exactly 75 Students (Div D) | Verified |
| Subjects | ADS, AI, OS (3 Credits Each, Total 9 Credits) | Verified |
| Examination Weightage | MSE Marks (30%) + ESE Marks (70%) = Total (100) | Verified |
| Class Topper | Nirmayee Ninawe (Roll 49, PRN 12411945): SGPA 9.67, Total 284/300, Rank 1 | Verified |
| Failed Students | Only 2 Students Fail:<br>1. Sumit Mane (Roll 15, PRN 12411307): SGPA 2.00 (FAIL)<br>2. Prasanna Mehkarkar (Roll 20, PRN 12410846): SGPA 4.67 (FAIL) | Verified |
| Remaining 73 Students | All passed with high grades: SGPA >= 8.67 (> 8.5) | Verified |

---

## 4. How to Run

### Option 1: Run with Flask
1. Open PowerShell / Command Prompt in this folder.
2. Install requirements:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the Flask application:
   ```bash
   python app.py
   ```
4. Open your browser:
   - Web Application: http://127.0.0.1:5000
   - REST API (Students): http://127.0.0.1:5000/api/students
   - REST API (Ranklist): http://127.0.0.1:5000/api/ranklist/ads

### Option 2: Standalone Offline Mode
Double-click `index.html` to open directly in any web browser. Authentication, marksheet viewing, and PDF export work completely offline with the local dataset.

---

## 5. Login Credentials Summary

### Student Portal
- Default Password for all 75 students: `student123`
- Students sign in using their assigned PRN or Roll Number.
- Or click "Sign Up" to register with your PRN and custom password.

### Admin Portal
- Username: `admin`
- Password: `admin123`
- Or click "Sign Up" to create an administrator account.
