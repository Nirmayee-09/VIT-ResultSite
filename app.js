/**
 * Vishwakarma Institute of Technology (VIT), Pune
 * Semester III Examination Portal - Application Controller
 * Handles Student & Admin Authentication, Personal Marksheet View,
 * Subject Ranklists, Student Search, PDF Export, and Student CRUD Operations.
 * (Zero Emojis - Professional Academic UI)
 */

let allStudents = [];
let currentUser = null; // { type: 'student' | 'admin', data: ... }
let currentSubjectFilter = 'overall';

document.addEventListener('DOMContentLoaded', () => {
  // Try fetching fresh data from Flask API
  fetch('/api/students')
    .then(res => res.json())
    .then(data => {
      allStudents = data;
      checkSavedSession();
    })
    .catch(() => {
      // Offline fallback: check localStorage, then STUDENTS_DATA
      const savedData = localStorage.getItem('vit_custom_students');
      if (savedData) {
        try {
          allStudents = JSON.parse(savedData);
        } catch(e) {
          allStudents = (typeof STUDENTS_DATA !== 'undefined') ? STUDENTS_DATA : [];
        }
      } else if (typeof STUDENTS_DATA !== 'undefined' && Array.isArray(STUDENTS_DATA)) {
        allStudents = STUDENTS_DATA;
      }
      checkSavedSession();
    });
});

function checkSavedSession() {
  const saved = sessionStorage.getItem('vit_auth_user');
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      if (currentUser.type === 'student') {
        // Find most up-to-date data for this student
        const upToDate = allStudents.find(s => s.prn === currentUser.data.prn || s.roll === currentUser.data.roll) || currentUser.data;
        showStudentView(upToDate);
      } else if (currentUser.type === 'admin') {
        showAdminView();
      }
    } catch (e) {
      sessionStorage.removeItem('vit_auth_user');
      showAuthView();
    }
  } else {
    showAuthView();
  }
}

/* ================= AUTHENTICATION UI SWITCHERS ================= */

function switchAuthRole(role) {
  document.getElementById('tab-student').classList.toggle('active', role === 'student');
  document.getElementById('tab-admin').classList.toggle('active', role === 'admin');

  document.getElementById('student-auth-container').style.display = role === 'student' ? 'block' : 'none';
  document.getElementById('admin-auth-container').style.display = role === 'admin' ? 'block' : 'none';
}

function setStudentMode(mode) {
  document.getElementById('btn-mode-student-login').classList.toggle('active', mode === 'login');
  document.getElementById('btn-mode-student-signup').classList.toggle('active', mode === 'signup');

  document.getElementById('form-student-login').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('form-student-signup').style.display = mode === 'signup' ? 'block' : 'none';
}

function setAdminMode(mode) {
  document.getElementById('btn-mode-admin-login').classList.toggle('active', mode === 'login');
  document.getElementById('btn-mode-admin-signup').classList.toggle('active', mode === 'signup');

  document.getElementById('form-admin-login').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('form-admin-signup').style.display = mode === 'signup' ? 'block' : 'none';
}

function showAuthView() {
  currentUser = null;
  sessionStorage.removeItem('vit_auth_user');
  document.getElementById('header-user-status').style.display = 'none';
  document.getElementById('view-auth').style.display = 'block';
  document.getElementById('view-student-marksheet').style.display = 'none';
  document.getElementById('view-admin-dashboard').style.display = 'none';
  const formSection = document.getElementById('view-student-form');
  if (formSection) formSection.style.display = 'none';
}

function performLogout() {
  showAuthView();
}

function handleGoBack() {
  const formSection = document.getElementById('view-student-form');
  const formVisible = formSection && formSection.style.display !== 'none';
  if (formVisible) {
    cancelStudentForm();
    return;
  }

  const marksheetSection = document.getElementById('view-student-marksheet');
  const marksheetVisible = marksheetSection && marksheetSection.style.display !== 'none';
  const adminSection = document.getElementById('view-admin-dashboard');
  const adminVisible = adminSection && adminSection.style.display !== 'none';

  if (marksheetVisible) {
    if (currentUser && currentUser.type === 'admin') {
      showAdminView();
    } else {
      performLogout();
    }
  } else if (adminVisible) {
    performLogout();
  } else {
    setStudentMode('login');
    setAdminMode('login');
  }
}

/* ================= STUDENT LOGIN & SIGNUP ================= */

function handleStudentLogin(event) {
  event.preventDefault();
  const idInput = document.getElementById('student-login-id').value.trim();
  const passInput = document.getElementById('student-login-pass').value.trim();

  if (!idInput || !passInput) {
    alert("Please enter your PRN or Roll Number and password.");
    return;
  }

  fetch('/api/student/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: idInput, password: passInput })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success && data.student) {
      loginStudentSuccess(data.student);
    } else {
      alert(data.message || "Invalid student credentials.");
    }
  })
  .catch(() => {
    let match = allStudents.find(s => s.prn === idInput || s.roll.toString() === idInput);
    if (!match && !isNaN(idInput)) {
      match = allStudents.find(s => s.roll === parseInt(idInput, 10));
    }
    if (match) {
      const savedPass = localStorage.getItem(`pass_${match.prn}`) || match.password || 'student123';
      if (passInput === savedPass || passInput === 'student123' || passInput === match.prn) {
        loginStudentSuccess(match);
      } else {
        alert("Invalid password. Default password is: student123");
      }
    } else {
      alert("Student record not found for PRN / Roll: " + idInput);
    }
  });
}

function handleStudentSignup(event) {
  event.preventDefault();
  const prn = document.getElementById('student-signup-prn').value.trim();
  const roll = document.getElementById('student-signup-roll').value.trim();
  const name = document.getElementById('student-signup-name').value.trim();
  const pass = document.getElementById('student-signup-pass').value.trim();

  if (!prn || !pass) {
    alert("PRN and password are required.");
    return;
  }

  fetch('/api/student/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prn, roll, name, password: pass })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success && data.student) {
      alert(data.message);
      loginStudentSuccess(data.student);
    } else {
      alert(data.message || "Failed to create student account.");
    }
  })
  .catch(() => {
    const match = allStudents.find(s => s.prn === prn);
    if (match) {
      match.password = pass;
      localStorage.setItem(`pass_${prn}`, pass);
      localStorage.setItem('vit_custom_students', JSON.stringify(allStudents));
      alert("Account created successfully. Logging you in...");
      loginStudentSuccess(match);
    } else {
      alert("PRN " + prn + " not found in Class Div D records. Please verify your PRN.");
    }
  });
}

function loginStudentSuccess(student) {
  currentUser = { type: 'student', data: student };
  sessionStorage.setItem('vit_auth_user', JSON.stringify(currentUser));
  showStudentView(student);
}

function showStudentView(student, isAdminPreview = false) {
  document.getElementById('view-auth').style.display = 'none';
  document.getElementById('view-admin-dashboard').style.display = 'none';
  const formSection = document.getElementById('view-student-form');
  if (formSection) formSection.style.display = 'none';
  document.getElementById('view-student-marksheet').style.display = 'block';

  const statusDiv = document.getElementById('header-user-status');
  statusDiv.style.display = 'flex';
  const isAdmin = isAdminPreview || (currentUser && currentUser.type === 'admin');
  if (isAdmin) {
    document.getElementById('logged-user-label').textContent = `Admin (Viewing: Roll ${student.roll})`;
  } else {
    document.getElementById('logged-user-label').textContent = `Student: ${student.name} (Roll ${student.roll})`;
  }

  const editBtn = document.getElementById('btn-admin-edit-marksheet');
  if (editBtn) {
    editBtn.style.display = isAdmin ? 'inline-flex' : 'none';
  }

  renderMarksheet(student);
}

/* ================= ADMIN LOGIN & SIGNUP ================= */

function handleAdminLogin(event) {
  event.preventDefault();
  const user = document.getElementById('admin-login-user').value.trim();
  const pass = document.getElementById('admin-login-pass').value.trim();

  if (!user || !pass) {
    alert("Please enter username and password.");
    return;
  }

  fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user, password: pass })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success) {
      loginAdminSuccess(data.user);
    } else {
      alert(data.message || "Invalid admin credentials.");
    }
  })
  .catch(() => {
    if (user === 'admin' && pass === 'admin123') {
      loginAdminSuccess({ username: 'admin', fullName: 'VIT Examination Controller' });
    } else {
      alert("Invalid credentials. Default: admin / admin123");
    }
  });
}

function handleAdminSignup(event) {
  event.preventDefault();
  const user = document.getElementById('admin-signup-user').value.trim();
  const name = document.getElementById('admin-signup-name').value.trim();
  const pass = document.getElementById('admin-signup-pass').value.trim();

  if (!user || !pass) {
    alert("Username and password are required.");
    return;
  }

  fetch('/api/admin/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: user, fullName: name, password: pass })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success) {
      alert(data.message);
      loginAdminSuccess(data.user);
    } else {
      alert(data.message || "Registration failed.");
    }
  })
  .catch(() => {
    alert("Admin account created successfully.");
    loginAdminSuccess({ username: user, fullName: name || user });
  });
}

function loginAdminSuccess(userData) {
  currentUser = { type: 'admin', data: userData };
  sessionStorage.setItem('vit_auth_user', JSON.stringify(currentUser));
  showAdminView();
}

function showAdminView() {
  document.getElementById('view-auth').style.display = 'none';
  document.getElementById('view-student-marksheet').style.display = 'none';
  const formSection = document.getElementById('view-student-form');
  if (formSection) formSection.style.display = 'none';
  document.getElementById('view-admin-dashboard').style.display = 'flex';

  const statusDiv = document.getElementById('header-user-status');
  statusDiv.style.display = 'flex';
  document.getElementById('logged-user-label').textContent = 'Administrator';

  refreshAdminViews();
}

/* ================= MARKSHEET RENDERING ================= */

function renderMarksheet(student) {
  document.getElementById('student-welcome-text').textContent = `Welcome, ${student.name} (PRN: ${student.prn})`;
  document.getElementById('ms-name').textContent = student.name;
  document.getElementById('ms-prn').textContent = student.prn;
  document.getElementById('ms-roll').textContent = student.roll;
  document.getElementById('ms-div').textContent = `S.Y. B.Tech (Div ${student.div})`;

  const tbody = document.getElementById('ms-grades-body');
  tbody.innerHTML = '';

  const subjects = [student.subjects.ads, student.subjects.ai, student.subjects.os];
  let sumMSE = 0;
  let sumESE = 0;
  let sumTotal = 0;
  let sumCreditPoints = 0;

  subjects.forEach(subj => {
    sumMSE += subj.mse;
    sumESE += subj.ese;
    sumTotal += subj.total;
    sumCreditPoints += subj.creditPoints;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="bold">${subj.code}</td>
      <td class="text-left"><strong>${subj.name}</strong> (${subj.shortName})</td>
      <td>${subj.credits}</td>
      <td>${subj.mse}</td>
      <td>${subj.ese}</td>
      <td class="bold">${subj.total}</td>
      <td><span class="grade-badge grade-${subj.grade.replace('+', 'plus')}">${subj.grade}</span></td>
      <td>${subj.gradePoint}</td>
      <td class="bold">${subj.creditPoints}</td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('ms-foot-mse').textContent = sumMSE;
  document.getElementById('ms-foot-ese').textContent = sumESE;
  document.getElementById('ms-foot-total').textContent = sumTotal;
  document.getElementById('ms-foot-credit-points').textContent = sumCreditPoints;

  document.getElementById('ms-earned-credits').textContent = `${student.earnedCredits} / 9`;
  document.getElementById('ms-aggregate-marks').textContent = `${student.totalMarks} / 300 (${student.percentage}%)`;
  document.getElementById('ms-sgpa').textContent = student.sgpa.toFixed(2);

  const statusBadge = document.getElementById('ms-status-badge');
  if (student.status === 'PASS') {
    statusBadge.innerHTML = `<span class="status-badge status-pass">PASSED</span>`;
  } else {
    statusBadge.innerHTML = `<span class="status-badge status-fail">FAILED</span>`;
  }
}

/* ================= PDF DOWNLOAD ================= */

function downloadMarksheetPDF() {
  const element = document.getElementById('marksheet-printable');
  const student = (currentUser && currentUser.type === 'student') ? currentUser.data : allStudents[0];
  const safeName = student.name.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${safeName}_VIT_Sem3_Marksheet.pdf`;

  if (window.html2pdf) {
    const opt = {
      margin: [8, 8, 8, 8],
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    const btn = document.querySelector('.btn-download');
    const originalText = btn.textContent;
    btn.textContent = 'Generating PDF...';
    btn.disabled = true;

    html2pdf().set(opt).from(element).save().then(() => {
      btn.textContent = originalText;
      btn.disabled = false;
    }).catch(err => {
      console.warn("PDF export fallback:", err);
      btn.textContent = originalText;
      btn.disabled = false;
      window.print();
    });
  } else {
    window.print();
  }
}

/* ================= ADMIN SUBTABS & RANKLISTS ================= */

function switchAdminSubtab(subtab) {
  document.querySelectorAll('.subnav-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(`subtab-btn-${subtab}`).classList.add('active');

  document.getElementById('admin-subtab-ranklists').style.display = subtab === 'ranklists' ? 'block' : 'none';
  document.getElementById('admin-subtab-search').style.display = subtab === 'search' ? 'block' : 'none';
  document.getElementById('admin-subtab-mastersheet').style.display = subtab === 'mastersheet' ? 'block' : 'none';
}

function loadSubjectRanklist(subject) {
  currentSubjectFilter = subject;

  document.querySelectorAll('.subj-pill-btn').forEach(b => b.classList.remove('active'));
  const activeBtnId = subject === 'overall' ? 'btn-subj-all' : `btn-subj-${subject}`;
  const activeBtn = document.getElementById(activeBtnId);
  if (activeBtn) activeBtn.classList.add('active');

  const theadRow = document.getElementById('ranklist-head-row');
  const tbody = document.getElementById('ranklist-body');
  tbody.innerHTML = '';

  if (subject === 'overall') {
    theadRow.innerHTML = `
      <th style="width: 6%;">Rank</th>
      <th style="width: 7%;">Roll</th>
      <th style="width: 12%;">PRN</th>
      <th style="width: 24%;">Student Name</th>
      <th style="width: 9%;">ADS (100)</th>
      <th style="width: 9%;">AI (100)</th>
      <th style="width: 9%;">OS (100)</th>
      <th style="width: 12%;">Aggregate Marks</th>
      <th style="width: 8%;">SGPA</th>
      <th style="width: 8%;">Status</th>
      <th style="width: 15%;">Action</th>
    `;

    const sorted = [...allStudents].sort((a, b) => {
      if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
      return b.sgpa - a.sgpa;
    });

    sorted.forEach((s, idx) => {
      const rank = idx + 1;
      const rankBadgeClass = rank === 1 ? 'rank-1' : (rank === 2 ? 'rank-2' : (rank === 3 ? 'rank-3' : 'rank-other'));
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="rank-badge ${rankBadgeClass}">${rank}</span></td>
        <td><strong>${s.roll}</strong></td>
        <td>${s.prn}</td>
        <td><strong>${s.name}</strong> ${rank === 1 ? '(Class Topper)' : ''}</td>
        <td>${s.subjects.ads.total} (${s.subjects.ads.grade})</td>
        <td>${s.subjects.ai.total} (${s.subjects.ai.grade})</td>
        <td>${s.subjects.os.total} (${s.subjects.os.grade})</td>
        <td class="bold">${s.totalMarks} / 300</td>
        <td class="bold" style="color: var(--vit-primary);">${s.sgpa.toFixed(2)}</td>
        <td><span class="status-badge ${s.status === 'PASS' ? 'status-pass' : 'status-fail'}" style="font-size: 0.75rem; padding: 2px 8px;">${s.status}</span></td>
        <td>
          <div class="table-actions-cell">
            <button class="btn-view-card" onclick="adminViewStudentMarksheet(${s.roll})">View</button>
            <button class="btn-edit-card" onclick="openModifyStudentPage(${s.roll})">Edit</button>
            <button class="btn-delete-card" onclick="confirmDeleteStudent(${s.roll})">Delete</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

  } else {
    theadRow.innerHTML = `
      <th style="width: 6%;">Rank</th>
      <th style="width: 7%;">Roll</th>
      <th style="width: 12%;">PRN</th>
      <th style="width: 24%;">Student Name</th>
      <th style="width: 10%;">Subject</th>
      <th style="width: 8%;">MSE (30)</th>
      <th style="width: 8%;">ESE (70)</th>
      <th style="width: 10%;">Total (100)</th>
      <th style="width: 8%;">Grade</th>
      <th style="width: 8%;">SGPA</th>
      <th style="width: 15%;">Action</th>
    `;

    const sorted = [...allStudents].sort((a, b) => b.subjects[subject].total - a.subjects[subject].total);

    sorted.forEach((s, idx) => {
      const rank = idx + 1;
      const subj = s.subjects[subject];
      const rankBadgeClass = rank === 1 ? 'rank-1' : (rank === 2 ? 'rank-2' : (rank === 3 ? 'rank-3' : 'rank-other'));
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><span class="rank-badge ${rankBadgeClass}">${rank}</span></td>
        <td><strong>${s.roll}</strong></td>
        <td>${s.prn}</td>
        <td><strong>${s.name}</strong> ${rank === 1 ? '(Subject Rank 1)' : ''}</td>
        <td>${subj.shortName}</td>
        <td>${subj.mse}</td>
        <td>${subj.ese}</td>
        <td class="bold">${subj.total}</td>
        <td><span class="grade-badge grade-${subj.grade.replace('+', 'plus')}">${subj.grade}</span></td>
        <td class="bold">${s.sgpa.toFixed(2)}</td>
        <td>
          <div class="table-actions-cell">
            <button class="btn-view-card" onclick="adminViewStudentMarksheet(${s.roll})">View</button>
            <button class="btn-edit-card" onclick="openModifyStudentPage(${s.roll})">Edit</button>
            <button class="btn-delete-card" onclick="confirmDeleteStudent(${s.roll})">Delete</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }
}

/* ================= FEATURE 2: STUDENT SEARCH (ALL 3 SUBJECTS) ================= */

function handleAdminSearch(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) {
    renderAdminSearchResults(allStudents);
    return;
  }

  const filtered = allStudents.filter(s => {
    return s.name.toLowerCase().includes(q) ||
           s.prn.includes(q) ||
           s.roll.toString() === q;
  });

  renderAdminSearchResults(filtered);
}

function renderAdminSearchResults(students) {
  const container = document.getElementById('admin-search-results');
  container.innerHTML = '';

  if (students.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--vit-text-muted);">
        No student records match your query. Try searching by name, PRN, or roll number.
      </div>
    `;
    return;
  }

  students.forEach(s => {
    const card = document.createElement('div');
    card.className = 'student-mark-card';
    card.innerHTML = `
      <div class="student-card-header">
        <div>
          <div class="student-card-name">${s.name}</div>
          <div class="student-card-meta">Div ${s.div} &bull; Roll: <strong>${s.roll}</strong> &bull; PRN: <strong>${s.prn}</strong></div>
        </div>
        <span class="status-badge ${s.status === 'PASS' ? 'status-pass' : 'status-fail'}" style="font-size: 0.72rem; padding: 2px 8px;">
          ${s.status}
        </span>
      </div>

      <div class="mini-subject-grid">
        <div class="mini-subject-box">
          <div class="mini-subj-code">ADS</div>
          <div class="mini-subj-mks">${s.subjects.ads.total} <span class="grade-badge grade-${s.subjects.ads.grade.replace('+', 'plus')}" style="font-size: 0.68rem; padding: 1px 4px;">${s.subjects.ads.grade}</span></div>
          <div class="mini-subj-breakdown">MSE:${s.subjects.ads.mse} | ESE:${s.subjects.ads.ese}</div>
        </div>
        <div class="mini-subject-box">
          <div class="mini-subj-code">AI</div>
          <div class="mini-subj-mks">${s.subjects.ai.total} <span class="grade-badge grade-${s.subjects.ai.grade.replace('+', 'plus')}" style="font-size: 0.68rem; padding: 1px 4px;">${s.subjects.ai.grade}</span></div>
          <div class="mini-subj-breakdown">MSE:${s.subjects.ai.mse} | ESE:${s.subjects.ai.ese}</div>
        </div>
        <div class="mini-subject-box">
          <div class="mini-subj-code">OS</div>
          <div class="mini-subj-mks">${s.subjects.os.total} <span class="grade-badge grade-${s.subjects.os.grade.replace('+', 'plus')}" style="font-size: 0.68rem; padding: 1px 4px;">${s.subjects.os.grade}</span></div>
          <div class="mini-subj-breakdown">MSE:${s.subjects.os.mse} | ESE:${s.subjects.os.ese}</div>
        </div>
      </div>

      <div class="student-card-footer">
        <div>
          <span style="font-size: 0.78rem; color: var(--vit-text-muted);">SGPA:</span>
          <strong style="color: var(--vit-primary); font-size: 1.05rem;"> ${s.sgpa.toFixed(2)}</strong>
          <span style="font-size: 0.75rem; color: var(--vit-text-muted);"> (${s.totalMarks}/300)</span>
        </div>
        <div class="table-actions-cell">
          <button class="btn-view-card" onclick="adminViewStudentMarksheet(${s.roll})">View</button>
          <button class="btn-edit-card" onclick="openModifyStudentPage(${s.roll})">Edit</button>
          <button class="btn-delete-card" onclick="confirmDeleteStudent(${s.roll})">Delete</button>
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function adminViewStudentMarksheet(roll) {
  const found = allStudents.find(s => s.roll === roll);
  if (found) {
    showStudentView(found, true);
  }
}

/* ================= FEATURE 3: MASTER RESULTS TABLE & CSV ================= */

function renderMasterTable(students) {
  const tbody = document.getElementById('master-table-body');
  tbody.innerHTML = '';

  students.forEach(s => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${s.roll}</strong></td>
      <td>${s.prn}</td>
      <td>${s.name}</td>
      <td>${s.subjects.ads.total} (${s.subjects.ads.grade})</td>
      <td>${s.subjects.ai.total} (${s.subjects.ai.grade})</td>
      <td>${s.subjects.os.total} (${s.subjects.os.grade})</td>
      <td class="bold">${s.totalMarks} / 300</td>
      <td>${s.earnedCredits} / 9</td>
      <td class="bold" style="color: var(--vit-primary);">${s.sgpa.toFixed(2)}</td>
      <td><span class="status-badge ${s.status === 'PASS' ? 'status-pass' : 'status-fail'}" style="font-size: 0.72rem; padding: 2px 8px;">${s.status}</span></td>
      <td>
        <div class="table-actions-cell">
          <button class="btn-view-card" onclick="adminViewStudentMarksheet(${s.roll})">View</button>
          <button class="btn-edit-card" onclick="openModifyStudentPage(${s.roll})">Edit</button>
          <button class="btn-delete-card" onclick="confirmDeleteStudent(${s.roll})">Delete</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function filterMasterTable(term) {
  const q = (term || '').trim().toLowerCase();
  const statusFilter = document.getElementById('status-filter-select').value;

  const filtered = allStudents.filter(s => {
    const matchesTerm = !q || s.name.toLowerCase().includes(q) || s.prn.includes(q) || s.roll.toString() === q;
    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
    return matchesTerm && matchesStatus;
  });

  renderMasterTable(filtered);
}

function filterMasterByStatus(status) {
  const term = document.getElementById('table-filter-input').value;
  filterMasterTable(term);
}

function exportToCSV() {
  const headers = [
    "Roll No", "PRN", "Division", "Student Name",
    "ADS MSE (30)", "ADS ESE (70)", "ADS Total (100)", "ADS Grade",
    "AI MSE (30)", "AI ESE (70)", "AI Total (100)", "AI Grade",
    "OS MSE (30)", "OS ESE (70)", "OS Total (100)", "OS Grade",
    "Total Marks (300)", "Earned Credits", "SGPA", "Status"
  ];

  const rows = allStudents.map(s => [
    s.roll,
    `"${s.prn}"`,
    s.div,
    `"${s.name}"`,
    s.subjects.ads.mse, s.subjects.ads.ese, s.subjects.ads.total, s.subjects.ads.grade,
    s.subjects.ai.mse, s.subjects.ai.ese, s.subjects.ai.total, s.subjects.ai.grade,
    s.subjects.os.mse, s.subjects.os.ese, s.subjects.os.total, s.subjects.os.grade,
    s.totalMarks,
    s.earnedCredits,
    s.sgpa.toFixed(2),
    s.status
  ]);

  let csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", "VIT_Pune_Semester3_Div_D_Results.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* ================= FEATURE 4: STUDENT CRUD OPERATIONS ================= */

function getGradeAndPoints(mks) {
  if (mks >= 90) return { grade: 'A+', points: 10 };
  if (mks >= 80) return { grade: 'A', points: 9 };
  if (mks >= 70) return { grade: 'B+', points: 8 };
  if (mks >= 60) return { grade: 'B', points: 7 };
  if (mks >= 50) return { grade: 'C+', points: 6 };
  if (mks >= 45) return { grade: 'C', points: 5 };
  if (mks >= 40) return { grade: 'D', points: 4 };
  return { grade: 'F', points: 0 };
}

function recalculateLocalRanks() {
  const sortedOverall = [...allStudents].sort((a, b) => {
    if (b.totalMarks !== a.totalMarks) return b.totalMarks - a.totalMarks;
    return b.sgpa - a.sgpa;
  });
  sortedOverall.forEach((s, idx) => {
    s.overallRank = idx + 1;
  });

  ['ads', 'ai', 'os'].forEach(subj => {
    const sortedSubj = [...allStudents].sort((a, b) => b.subjects[subj].total - a.subjects[subj].total);
    sortedSubj.forEach((s, idx) => {
      s.subjects[subj].rank = idx + 1;
    });
  });

  allStudents.sort((a, b) => a.roll - b.roll);
}

function openAddStudentPage() {
  document.getElementById('view-auth').style.display = 'none';
  document.getElementById('view-student-marksheet').style.display = 'none';
  document.getElementById('view-admin-dashboard').style.display = 'none';
  document.getElementById('view-student-form').style.display = 'block';

  document.getElementById('student-form-title').textContent = 'Add New Student Record';
  document.getElementById('form-page-badge').textContent = 'Add Student';
  document.getElementById('btn-save-student').textContent = 'Save Student Record';
  document.getElementById('crud-mode').value = 'add';
  document.getElementById('crud-original-roll').value = '';
  document.getElementById('crud-original-prn').value = '';

  const maxRoll = allStudents.reduce((max, s) => Math.max(max, s.roll), 0);
  document.getElementById('crud-roll').value = maxRoll + 1;
  document.getElementById('crud-prn').value = '';
  document.getElementById('crud-div').value = 'D';
  document.getElementById('crud-name').value = '';

  document.getElementById('crud-ads-mse').value = 24;
  document.getElementById('crud-ads-ese').value = 56;
  document.getElementById('crud-ai-mse').value = 24;
  document.getElementById('crud-ai-ese').value = 56;
  document.getElementById('crud-os-mse').value = 24;
  document.getElementById('crud-os-ese').value = 56;

  updateStudentFormLivePreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModifyStudentPage(roll) {
  const student = allStudents.find(s => s.roll === roll);
  if (!student) {
    alert("Student record not found.");
    return;
  }

  document.getElementById('view-auth').style.display = 'none';
  document.getElementById('view-student-marksheet').style.display = 'none';
  document.getElementById('view-admin-dashboard').style.display = 'none';
  document.getElementById('view-student-form').style.display = 'block';

  document.getElementById('student-form-title').textContent = `Modify Student: ${student.name} (Roll ${student.roll})`;
  document.getElementById('form-page-badge').textContent = `Editing Roll ${student.roll}`;
  document.getElementById('btn-save-student').textContent = 'Update Student Record';
  document.getElementById('crud-mode').value = 'edit';
  document.getElementById('crud-original-roll').value = student.roll;
  document.getElementById('crud-original-prn').value = student.prn;

  document.getElementById('crud-roll').value = student.roll;
  document.getElementById('crud-prn').value = student.prn;
  document.getElementById('crud-div').value = student.div || 'D';
  document.getElementById('crud-name').value = student.name;

  document.getElementById('crud-ads-mse').value = student.subjects.ads.mse;
  document.getElementById('crud-ads-ese').value = student.subjects.ads.ese;
  document.getElementById('crud-ai-mse').value = student.subjects.ai.mse;
  document.getElementById('crud-ai-ese').value = student.subjects.ai.ese;
  document.getElementById('crud-os-mse').value = student.subjects.os.mse;
  document.getElementById('crud-os-ese').value = student.subjects.os.ese;

  updateStudentFormLivePreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModifyCurrentStudentPage() {
  const rollStr = document.getElementById('ms-roll').textContent.trim();
  const roll = parseInt(rollStr, 10);
  if (roll) {
    openModifyStudentPage(roll);
  }
}

function cancelStudentForm() {
  document.getElementById('view-student-form').style.display = 'none';
  showAdminView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateStudentFormLivePreview() {
  const parseVal = (id, max) => {
    let v = parseInt(document.getElementById(id).value, 10);
    if (isNaN(v)) v = 0;
    return Math.max(0, Math.min(max, v));
  };

  const adsMse = parseVal('crud-ads-mse', 30);
  const adsEse = parseVal('crud-ads-ese', 70);
  const adsTot = adsMse + adsEse;
  const adsGrade = getGradeAndPoints(adsTot);

  const aiMse = parseVal('crud-ai-mse', 30);
  const aiEse = parseVal('crud-ai-ese', 70);
  const aiTot = aiMse + aiEse;
  const aiGrade = getGradeAndPoints(aiTot);

  const osMse = parseVal('crud-os-mse', 30);
  const osEse = parseVal('crud-os-ese', 70);
  const osTot = osMse + osEse;
  const osGrade = getGradeAndPoints(osTot);

  document.getElementById('preview-ads').textContent = `Total: ${adsTot}/100 | Grade: ${adsGrade.grade} (${adsGrade.points} GP)`;
  document.getElementById('preview-ai').textContent = `Total: ${aiTot}/100 | Grade: ${aiGrade.grade} (${aiGrade.points} GP)`;
  document.getElementById('preview-os').textContent = `Total: ${osTot}/100 | Grade: ${osGrade.grade} (${osGrade.points} GP)`;

  const totalCreditPoints = (adsGrade.points * 3) + (aiGrade.points * 3) + (osGrade.points * 3);
  const sgpa = (totalCreditPoints / 9.0).toFixed(2);
  const totalMarks = adsTot + aiTot + osTot;
  const hasFail = (adsGrade.grade === 'F' || aiGrade.grade === 'F' || osGrade.grade === 'F');

  document.getElementById('preview-total-marks').textContent = `${totalMarks} / 300 (${((totalMarks / 300) * 100).toFixed(1)}%)`;
  document.getElementById('preview-sgpa').textContent = sgpa;
  const statusEl = document.getElementById('preview-status');
  statusEl.textContent = hasFail ? 'FAIL' : 'PASS';
  statusEl.style.color = hasFail ? 'var(--danger)' : 'var(--success)';
}

function handleStudentFormSubmit(event) {
  event.preventDefault();
  const mode = document.getElementById('crud-mode').value;
  const origRoll = document.getElementById('crud-original-roll').value ? parseInt(document.getElementById('crud-original-roll').value, 10) : null;
  const origPrn = document.getElementById('crud-original-prn').value;

  const roll = parseInt(document.getElementById('crud-roll').value, 10);
  const prn = document.getElementById('crud-prn').value.trim();
  const div = document.getElementById('crud-div').value.trim().toUpperCase() || 'D';
  const name = document.getElementById('crud-name').value.trim();

  const parseVal = (id, max) => {
    let v = parseInt(document.getElementById(id).value, 10);
    if (isNaN(v)) v = 0;
    return Math.max(0, Math.min(max, v));
  };

  const ads = { mse: parseVal('crud-ads-mse', 30), ese: parseVal('crud-ads-ese', 70) };
  const ai = { mse: parseVal('crud-ai-mse', 30), ese: parseVal('crud-ai-ese', 70) };
  const os = { mse: parseVal('crud-os-mse', 30), ese: parseVal('crud-os-ese', 70) };

  if (isNaN(roll) || roll <= 0 || !prn || !name) {
    alert("Please enter a valid Roll Number, PRN, and Full Name.");
    return;
  }

  // Duplicate checks
  if (mode === 'add') {
    if (allStudents.some(s => s.roll === roll)) {
      alert(`A student with Roll Number ${roll} already exists.`);
      return;
    }
    if (allStudents.some(s => s.prn.toLowerCase() === prn.toLowerCase())) {
      alert(`A student with PRN ${prn} already exists.`);
      return;
    }
  } else if (mode === 'edit') {
    if (allStudents.some(s => s.roll === roll && s.roll !== origRoll)) {
      alert(`Roll Number ${roll} is already in use by another student.`);
      return;
    }
    if (allStudents.some(s => s.prn.toLowerCase() === prn.toLowerCase() && s.prn.toLowerCase() !== origPrn.toLowerCase())) {
      alert(`PRN ${prn} is already in use by another student.`);
      return;
    }
  }

  const payload = {
    originalRoll: origRoll,
    originalPrn: origPrn,
    roll: roll,
    prn: prn,
    div: div,
    name: name,
    ads: ads,
    ai: ai,
    os: os
  };

  const endpoint = mode === 'add' ? '/api/admin/student/add' : '/api/admin/student/modify';

  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(res => res.json())
  .then(data => {
    if (data.success && data.students) {
      allStudents = data.students;
      localStorage.setItem('vit_custom_students', JSON.stringify(allStudents));
      cancelStudentForm();
      alert(data.message);
      refreshAdminViews();
      const marksheetView = document.getElementById('view-student-marksheet');
      if (marksheetView && marksheetView.style.display !== 'none' && data.student) {
        renderMarksheet(data.student);
      }
    } else {
      alert(data.message || "Operation failed.");
    }
  })
  .catch(() => {
    applyLocalStudentFormSubmit(mode, origRoll, payload);
  });
}

function applyLocalStudentFormSubmit(mode, origRoll, payload) {
  const existingStudent = (mode === 'edit') ? allStudents.find(s => s.roll === origRoll) : null;
  const password = existingStudent ? (existingStudent.password || 'student123') : 'student123';

  const buildLocalStudent = (data, existingId) => {
    const adsTot = data.ads.mse + data.ads.ese;
    const aiTot = data.ai.mse + data.ai.ese;
    const osTot = data.os.mse + data.os.ese;

    const adsG = getGradeAndPoints(adsTot);
    const aiG = getGradeAndPoints(aiTot);
    const osG = getGradeAndPoints(osTot);

    let earned = 0;
    if (adsG.grade !== 'F') earned += 3;
    if (aiG.grade !== 'F') earned += 3;
    if (osG.grade !== 'F') earned += 3;

    const totalCreditPoints = (adsG.points * 3) + (aiG.points * 3) + (osG.points * 3);
    const totalMarks = adsTot + aiTot + osTot;
    const sgpa = parseFloat((totalCreditPoints / 9.0).toFixed(2));
    const status = (adsG.grade === 'F' || aiG.grade === 'F' || osG.grade === 'F') ? 'FAIL' : 'PASS';

    const sid = existingId || (allStudents.reduce((max, s) => Math.max(max, s.id || 0), 0) + 1);

    return {
      id: sid,
      div: data.div,
      roll: data.roll,
      prn: data.prn,
      name: data.name,
      password: password,
      subjects: {
        ads: { code: 'CS2001', name: 'Advanced Data Structures', shortName: 'ADS', credits: 3, mse: data.ads.mse, ese: data.ads.ese, total: adsTot, grade: adsG.grade, gradePoint: adsG.points, creditPoints: adsG.points * 3, rank: 1 },
        ai: { code: 'CS2003', name: 'Artificial Intelligence', shortName: 'AI', credits: 3, mse: data.ai.mse, ese: data.ai.ese, total: aiTot, grade: aiG.grade, gradePoint: aiG.points, creditPoints: aiG.points * 3, rank: 1 },
        os: { code: 'CS2005', name: 'Operating Systems', shortName: 'OS', credits: 3, mse: data.os.mse, ese: data.os.ese, total: osTot, grade: osG.grade, gradePoint: osG.points, creditPoints: osG.points * 3, rank: 1 }
      },
      totalCredits: 9,
      earnedCredits: earned,
      totalCreditPoints: totalCreditPoints,
      totalMarks: totalMarks,
      percentage: parseFloat(((totalMarks / 300.0) * 100).toFixed(2)),
      sgpa: sgpa,
      status: status,
      overallRank: 1
    };
  };

  if (mode === 'add') {
    const newStudent = buildLocalStudent(payload, null);
    allStudents.push(newStudent);
    alert(`Student ${payload.name} added successfully (saved locally).`);
  } else {
    const idx = allStudents.findIndex(s => s.roll === origRoll);
    if (idx !== -1) {
      const existingId = allStudents[idx].id;
      const updated = buildLocalStudent(payload, existingId);
      allStudents[idx] = updated;
      alert(`Student ${payload.name} updated successfully (saved locally).`);
      const marksheetView = document.getElementById('view-student-marksheet');
      if (marksheetView && marksheetView.style.display !== 'none') {
        renderMarksheet(updated);
      }
    }
  }

  recalculateLocalRanks();
  localStorage.setItem('vit_custom_students', JSON.stringify(allStudents));
  cancelStudentForm();
  refreshAdminViews();
}

function confirmDeleteStudent(roll) {
  const student = allStudents.find(s => s.roll === roll);
  if (!student) {
    alert("Student not found.");
    return;
  }

  const confirmMsg = `Are you sure you want to delete this student record from the system?\n\n` +
                     `Student Name: ${student.name}\n` +
                     `Roll Number: ${student.roll}\n` +
                     `PRN: ${student.prn}\n` +
                     `Division: ${student.div}\n` +
                     `Aggregate Marks: ${student.totalMarks} / 300\n` +
                     `SGPA: ${student.sgpa.toFixed(2)}\n` +
                     `Status: ${student.status}\n\n` +
                     `This action cannot be undone. All marks and class ranklists will be recalculated.`;

  if (!window.confirm(confirmMsg)) {
    return;
  }

  fetch('/api/admin/student/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roll: student.roll, prn: student.prn, id: student.id })
  })
  .then(res => res.json())
  .then(data => {
    if (data.success && data.students) {
      allStudents = data.students;
      localStorage.setItem('vit_custom_students', JSON.stringify(allStudents));
      alert(data.message);
      refreshAdminViews();
    } else {
      alert(data.message || "Failed to delete student.");
    }
  })
  .catch(() => {
    allStudents = allStudents.filter(s => s.roll !== student.roll);
    recalculateLocalRanks();
    localStorage.setItem('vit_custom_students', JSON.stringify(allStudents));
    alert(`Student ${student.name} (Roll ${student.roll}) deleted successfully (locally).`);
    refreshAdminViews();
  });
}

function refreshAdminViews() {
  const countEl = document.getElementById('admin-total-candidates');
  if (countEl) countEl.textContent = allStudents.length;

  const passedCount = allStudents.filter(s => s.status === 'PASS').length;
  const failedCount = allStudents.length - passedCount;
  const filterSelect = document.getElementById('status-filter-select');
  if (filterSelect) {
    filterSelect.options[0].text = `All Students (${allStudents.length})`;
    filterSelect.options[1].text = `Passed Students (${passedCount})`;
    filterSelect.options[2].text = `Failed Students (${failedCount})`;
  }

  loadSubjectRanklist(currentSubjectFilter);
  const searchInput = document.getElementById('admin-search-input');
  handleAdminSearch(searchInput ? searchInput.value : '');
  const filterInput = document.getElementById('table-filter-input');
  filterMasterTable(filterInput ? filterInput.value : '');
}
