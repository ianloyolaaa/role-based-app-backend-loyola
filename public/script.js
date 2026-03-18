// Full-Stack Prototype (LOYOLA) - Vanilla JS + Bootstrap 5
// Data is stored in localStorage under STORAGE_KEY.

const STORAGE_KEY = 'ipt_demo_v1';
let currentUser = null;
let db = null;

// ---------- Storage ----------
function seedDB() {
  return {
    accounts: [
      { id: cryptoId(), firstName: 'Admin', lastName: 'User', email: 'admin@example.com', password: 'Password123!', role: 'Admin', verified: true }
    ],
    departments: [
      { id: cryptoId(), name: 'Engineering', description: 'Software team' },
      { id: cryptoId(), name: 'HR', description: 'Human Resources' }
    ],
    employees: [],
    requests: []
  };
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      db = seedDB();
      saveToStorage();
      return;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('Corrupt DB');
    // minimal shape check
    if (!Array.isArray(parsed.accounts) || !Array.isArray(parsed.departments)) throw new Error('Invalid DB');
    db = parsed;
  } catch (e) {
    db = seedDB();
    saveToStorage();
  }
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

// FIX: The original code had TWO functions both named `login` — one async fetch-based
// and one localStorage-based — which caused the second definition to silently overwrite
// the first. They are now renamed and separated clearly.

async function loginWithAPI(username, password) { // FIX: renamed from `login` to avoid collision
  try { // FIX: was `try }` (closing brace instead of opening brace)
    const response = await fetch('http://localhost:3000/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();

    if (response.ok) {
      sessionStorage.setItem('authToken', data.token);
      // showDashboard is not defined — navigate to profile instead
      navigateTo('#/profile');
    } else {
      alert('Login Failed: ' + data.error);
    }
  } catch (err) { // FIX: `} catch` was outside the try block (missing opening brace on try)
    alert('Network error');
  }
} // FIX: missing closing brace for the async function

// ---------- Utils ----------
function cryptoId() {
  // stable enough for this student prototype
  return (crypto?.randomUUID ? crypto.randomUUID() : 'id_' + Math.random().toString(16).slice(2) + Date.now());
}

function qs(sel, parent=document) { return parent.querySelector(sel); }
function qsa(sel, parent=document) { return Array.from(parent.querySelectorAll(sel)); }

function showToast(message) {
  const toastEl = qs('#appToast');
  qs('#toastBody').textContent = message;
  const t = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2200 });
  t.show();
}

function formatDateISO(d) {
  const pad = (n) => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function statusBadge(status) {
  const cls = status === 'Approved' ? 'bg-success'
    : status === 'Rejected' ? 'bg-danger'
    : 'bg-warning text-dark';
  return `<span class="badge ${cls}">${status}</span>`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

// ---------- Auth / UI State ----------
function setAuthState(isAuth, user=null) {
  currentUser = isAuth ? user : null;

  document.body.classList.toggle('authenticated', isAuth);
  document.body.classList.toggle('not-authenticated', !isAuth);

  // Normalise role casing: backend uses 'admin'/'user', localStorage uses 'Admin'/'User'
  const roleNorm = user && user.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1).toLowerCase()
    : '';
  if (currentUser) currentUser.role = roleNorm;

  const isAdmin = roleNorm === 'Admin';
  document.body.classList.toggle('is-admin', isAdmin);

  // Support both API shape { username } and localStorage shape { firstName }
  const displayName = (user && (user.firstName || user.username)) || 'User';
  qs('#navUsername').textContent = displayName;
}

function getAuthToken() {
  return localStorage.getItem('auth_token');
}

// ---------- Step 2: Auth Header Helper ----------
// Reads the JWT from sessionStorage (set after loginWithAPI succeeds)
// and returns it as an Authorization header object, or an empty object if absent.
function getAuthHeader() {
  const token = sessionStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Example: Fetch admin dashboard data with auth header attached
async function loadAdminDashboard() {
  const res = await fetch('http://localhost:3000/api/admin/dashboard', {
    headers: getAuthHeader()
  });
  if (res.ok) {
    const data = await res.json();
    document.getElementById('content').innerText = data.message;
  } else {
    document.getElementById('content').innerText = 'Access denied!';
  }
}

// ---------- Step 3: Update UI Based on Role ----------
async function updateUIByRole() {
  let role = null;

  const token = sessionStorage.getItem('authToken');
  if (token) {
    // API login flow: ask the backend for the real role
    try {
      const res = await fetch('http://localhost:3000/api/profile', {
        headers: getAuthHeader()
      });
      if (res.ok) {
        const data = await res.json();
        role = data.user?.role; // backend returns lowercase 'admin'
      }
    } catch (err) {
      // server offline — fall back to currentUser below
    }
  }

  // Fallback: use in-memory currentUser (localStorage login or if API call failed)
  if (!role && currentUser) {
    role = currentUser.role;
  }

  // Normalise to lowercase for comparison ('Admin' and 'admin' both work)
  const isAdmin = (role || '').toLowerCase() === 'admin';

  // Toggle body class so CSS .role-admin rules also work
  document.body.classList.toggle('is-admin', isAdmin);

  // Also explicitly show/hide data-role="admin" elements (Step 3 of activity)
  document.querySelectorAll('[data-role="admin"]').forEach(el => {
    el.style.display = isAdmin ? '' : 'none';
  });
}

function bootAuthFromToken() {
  const token = getAuthToken();
  if (!token) {
    setAuthState(false);
    return;
  }
  const user = db.accounts.find(a => a.email.toLowerCase() === token.toLowerCase());
  if (!user) {
    localStorage.removeItem('auth_token');
    setAuthState(false);
    return;
  }
  setAuthState(true, user);
}

// ---------- Routing ----------
function navigateTo(hash) {
  window.location.hash = hash;
}

function showPage(pageId) {
  qsa('.page').forEach(p => p.classList.remove('active'));
  const el = qs(pageId);
  if (el) el.classList.add('active');
}

function isProtectedRoute(route) {
  return ['#/profile', '#/requests', '#/employees', '#/accounts', '#/departments'].includes(route);
}

function isAdminRoute(route) {
  return ['#/employees', '#/accounts', '#/departments'].includes(route);
}

function handleRouting() {
  let route = window.location.hash || '#/';
  if (route === '#') route = '#/';

  // auth guards
  const authed = !!currentUser;
  if (isProtectedRoute(route) && !authed) {
    showToast('Please login first.');
    navigateTo('#/login');
    return;
  }
  if (isAdminRoute(route) && !(currentUser && currentUser.role === 'Admin')) {
    showToast('Admin only.');
    navigateTo('#/profile');
    return;
  }

  // show pages
  switch(route) {
    case '#/':
      showPage('#home-page');
      break;
    case '#/register':
      showPage('#register-page');
      break;
    case '#/verify-email':
      showPage('#verify-email-page');
      renderVerifyEmail();
      break;
    case '#/login':
      showPage('#login-page');
      break;
    case '#/profile':
      showPage('#profile-page');
      renderProfile();
      break;
    case '#/accounts':
      showPage('#accounts-page');
      renderAccounts();
      break;
    case '#/departments':
      showPage('#departments-page');
      renderDepartments();
      break;
    case '#/employees':
      showPage('#employees-page');
      renderEmployees();
      break;
    case '#/requests':
      showPage('#requests-page');
      renderRequests();
      break;
    default:
      showPage('#home-page');
  }
}

// ---------- Registration / Verification / Login ----------
function renderVerifyEmail() {
  const email = localStorage.getItem('unverified_email') || '(unknown)';
  qs('#verifyEmailTarget').textContent = email;
}

async function registerAccount(form) {
  const firstName = form.firstName.value.trim();
  const lastName = form.lastName.value.trim();
  const email = form.email.value.trim().toLowerCase();
  const password = form.password.value;

  // Check localStorage duplicate first
  if (db.accounts.some(a => a.email.toLowerCase() === email)) {
    showToast('Email already registered.');
    return;
  }

  // --- Register with the backend API ---
  // The backend uses email as the username so login works with the same value
  try {
    const response = await fetch('http://localhost:3000/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: email, password, role: 'user' })
    });

    const data = await response.json();

    if (!response.ok && response.status !== 409) {
      // 409 = already exists on backend, that's fine — still save locally
      showToast('Registration error: ' + (data.error || 'Unknown error'));
      return;
    }
  } catch (networkErr) {
    // Backend offline — continue with localStorage-only registration
    console.warn('Backend unreachable, registering locally only.');
  }

  // Save to localStorage so the rest of the app works (profile, requests etc.)
  db.accounts.push({
    id: cryptoId(),
    firstName, lastName,
    email,
    password,
    role: 'User',
    verified: false
  });
  saveToStorage();

  localStorage.setItem('unverified_email', email);
  showToast('Registered! Please verify email.');
  navigateTo('#/verify-email');
}

function simulateVerifyEmail() {
  const email = (localStorage.getItem('unverified_email') || '').toLowerCase();
  const acct = db.accounts.find(a => a.email.toLowerCase() === email);
  if (!acct) {
    showToast('No pending email to verify.');
    return;
  }
  acct.verified = true;
  saveToStorage();
  showToast('Email verified! You may now login.');
  qs('#loginBanner').classList.remove('d-none');
  navigateTo('#/login');
  // Pre-fill the login form with the registered email so the user knows what to type
  setTimeout(() => {
    const loginEmailField = qs('#loginForm [name="email"]');
    if (loginEmailField) loginEmailField.value = email;
  }, 100);
}

async function login(form) {
  const usernameOrEmail = form.email.value.trim();
  const password = form.password.value;

  // --- Try the real backend first (activity Part 3) ---
  try {
    const response = await fetch('http://localhost:3000/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: usernameOrEmail, password })
    });

    // FIX: read the body ONCE into data, then branch on response.ok
    const data = await response.json();

    if (response.ok) {
      // Store JWT for protected requests (Step 2)
      sessionStorage.setItem('authToken', data.token);

      // Backend returns { username, role } — map to shape setAuthState expects
      const apiUser = {
        firstName: data.user.username,
        lastName: '',
        email: usernameOrEmail,
        role: data.user.role === 'admin' ? 'Admin' : data.user.role,
        verified: true
      };

      localStorage.setItem('auth_token', apiUser.email);
      setAuthState(true, apiUser);
      await updateUIByRole(); // FIX: await so admin nav is shown before navigating
      showToast('Logged in as ' + apiUser.firstName + ' (' + apiUser.role + ').');
      navigateTo('#/profile');
      return;
    }

    // Backend returned 401 — show the error clearly
    showToast('Login failed: ' + (data.error || 'Invalid credentials') + '. Check username and password.');
    return;

  } catch (networkErr) {
    // Backend not running — fall through to localStorage fallback
    console.warn('Backend unreachable, trying localStorage login.');
  }

  // --- Fallback: localStorage login (works when server is offline) ---
  // Accepts email (admin@example.com / Password123!) or username match on email field
  const emailLower = usernameOrEmail.toLowerCase();
  const user = db.accounts.find(a =>
    (a.email.toLowerCase() === emailLower || a.firstName.toLowerCase() === emailLower) &&
    a.password === password &&
    a.verified === true
  );

  if (!user) {
    showToast('Invalid credentials or account not verified.');
    return;
  }

  localStorage.setItem('auth_token', user.email);
  setAuthState(true, user);
  await updateUIByRole(); // FIX: await so admin nav updates before navigating
  showToast('Logged in (offline mode).');
  navigateTo('#/profile');
}

function logout() {
  localStorage.removeItem('auth_token');
  sessionStorage.removeItem('authToken'); // FIX: also clear the JWT so stale token can't linger
  setAuthState(false);
  updateUIByRole(); // FIX: hide admin nav items immediately on logout
  showToast('Logged out.');
  navigateTo('#/');
}

// ---------- Renderers ----------
function renderProfile() {
  const box = qs('#profileCard');
  const u = currentUser;
  box.innerHTML = `
    <div class="fw-semibold">${escapeHtml(u.firstName)} ${escapeHtml(u.lastName)}</div>
    <div class="text-secondary small">Email: ${escapeHtml(u.email)}</div>
    <div class="text-secondary small">Role: ${escapeHtml(u.role)}</div>
  `;
}

function renderAccounts() {
  const tbody = qs('#accountsTbody');
  tbody.innerHTML = '';
  db.accounts.forEach(a => {
    const name = `${a.firstName} ${a.lastName}`;
    const verified = a.verified ? '✅' : '—';
    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${escapeHtml(name)}</td>
        <td>${escapeHtml(a.email)}</td>
        <td>${escapeHtml(a.role)}</td>
        <td>${verified}</td>
        <td class="text-end">
          <button class="btn btn-outline-primary btn-sm me-1" data-action="edit-account" data-id="${a.id}">Edit</button>
          <button class="btn btn-outline-secondary btn-sm me-1" data-action="reset-pw" data-id="${a.id}">Reset PW</button>
          <button class="btn btn-outline-danger btn-sm" data-action="delete-account" data-id="${a.id}">Delete</button>
        </td>
      </tr>
    `);
  });
  qs('#accountsEmpty').classList.toggle('d-none', db.accounts.length !== 0);
}

function renderDepartments() {
  const tbody = qs('#departmentsTbody');
  tbody.innerHTML = '';
  db.departments.forEach(d => {
    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${escapeHtml(d.name)}</td>
        <td>${escapeHtml(d.description)}</td>
        <td class="text-end">
          <button class="btn btn-outline-primary btn-sm me-1" data-action="edit-dept" data-id="${d.id}">Edit</button>
          <button class="btn btn-outline-danger btn-sm" data-action="delete-dept" data-id="${d.id}">Delete</button>
        </td>
      </tr>
    `);
  });
  qs('#departmentsEmpty').classList.toggle('d-none', db.departments.length !== 0);
}

function deptNameById(id) {
  const d = db.departments.find(x => x.id === id);
  return d ? d.name : '(none)';
}

function renderEmployees() {
  const tbody = qs('#employeesTbody');
  tbody.innerHTML = '';
  db.employees.forEach(e => {
    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${escapeHtml(e.empId)}</td>
        <td>${escapeHtml(e.userEmail)}</td>
        <td>${escapeHtml(e.position)}</td>
        <td>${escapeHtml(deptNameById(e.deptId))}</td>
        <td>${escapeHtml(e.hireDate)}</td>
        <td class="text-end">
          <button class="btn btn-outline-primary btn-sm me-1" data-action="edit-emp" data-id="${e.id}">Edit</button>
          <button class="btn btn-outline-danger btn-sm" data-action="delete-emp" data-id="${e.id}">Delete</button>
        </td>
      </tr>
    `);
  });
  qs('#employeesEmpty').classList.toggle('d-none', db.employees.length !== 0);
}

function renderRequests() {
  const tbody = qs('#requestsTbody');
  tbody.innerHTML = '';

  const mine = db.requests.filter(r => r.employeeEmail.toLowerCase() === currentUser.email.toLowerCase());
  mine.sort((a,b) => (a.date < b.date ? 1 : -1));

  mine.forEach(r => {
    const itemsTxt = r.items.map(it => `${escapeHtml(it.name)} (x${it.qty})`).join(', ');
    tbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${escapeHtml(r.date)}</td>
        <td>${escapeHtml(r.type)}</td>
        <td>${itemsTxt}</td>
        <td>${statusBadge(r.status)}</td>
      </tr>
    `);
  });

  qs('#requestsEmpty').classList.toggle('d-none', mine.length !== 0);
}

// ---------- Modals ----------
const modals = {
  account: null,
  dept: null,
  emp: null,
  request: null
};

function openAccountModal(mode, account=null) {
  const form = qs('#accountForm');
  form.classList.remove('was-validated');
  qs('#accountModalTitle').textContent = mode === 'edit' ? 'Edit Account' : 'Add Account';

  form.id.value = account ? account.id : '';
  form.firstName.value = account ? account.firstName : '';
  form.lastName.value = account ? account.lastName : '';
  form.email.value = account ? account.email : '';
  form.email.disabled = mode === 'edit';
  form.password.value = '';
  form.role.value = account ? account.role : 'User';
  form.verified.checked = account ? !!account.verified : false;

  modals.account.show();
}

function openDeptModal(mode, dept=null) {
  const form = qs('#deptForm');
  form.classList.remove('was-validated');
  qs('#deptModalTitle').textContent = mode === 'edit' ? 'Edit Department' : 'Add Department';

  form.id.value = dept ? dept.id : '';
  form.name.value = dept ? dept.name : '';
  form.description.value = dept ? dept.description : '';

  modals.dept.show();
}

function fillDeptDropdown(selectEl, selectedId=null) {
  selectEl.innerHTML = '';
  db.departments.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.name;
    if (selectedId && selectedId === d.id) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

function openEmployeeModal(mode, emp=null) {
  const form = qs('#employeeForm');
  form.classList.remove('was-validated');
  qs('#employeeModalTitle').textContent = mode === 'edit' ? 'Edit Employee' : 'Add Employee';

  form.id.value = emp ? emp.id : '';
  form.empId.value = emp ? emp.empId : '';
  form.userEmail.value = emp ? emp.userEmail : '';
  form.position.value = emp ? emp.position : '';
  form.hireDate.value = emp ? emp.hireDate : formatDateISO(new Date());

  fillDeptDropdown(form.deptId, emp ? emp.deptId : (db.departments[0]?.id || null));

  modals.emp.show();
}

function openRequestModal() {
  const form = qs('#requestForm');
  form.classList.remove('was-validated');
  qs('#itemsWrap').innerHTML = '';
  addItemRow();
  modals.request.show();
}

function addItemRow(name='', qty=1) {
  const wrap = qs('#itemsWrap');
  const rowId = cryptoId();
  const row = document.createElement('div');
  row.className = 'd-flex gap-2 align-items-center';
  row.dataset.rowId = rowId;
  row.innerHTML = `
    <input class="form-control" name="itemName" placeholder="Item name" value="${escapeHtml(name)}" required>
    <input class="form-control" name="itemQty" type="number" min="1" value="${qty}" style="max-width: 120px;" required>
    <button class="btn btn-outline-danger" type="button" title="Remove">×</button>
  `;
  row.querySelector('button').addEventListener('click', () => {
    row.remove();
  });
  wrap.appendChild(row);
}

// ---------- Event Wiring ----------
function wireForms() {
  function withValidation(form, onValid) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
      }
      onValid();
    });
  }

  withValidation(qs('#registerForm'), () => registerAccount(qs('#registerForm')));
  withValidation(qs('#loginForm'), () => login(qs('#loginForm')));

  qs('#btnSimulateVerify').addEventListener('click', simulateVerifyEmail);
  qs('#btnLogout').addEventListener('click', (e) => { e.preventDefault(); logout(); });

  qs('#btnEditProfile').addEventListener('click', () => alert('Edit Profile (not implemented yet).'));

  qs('#btnAddAccount').addEventListener('click', () => openAccountModal('add'));
  qs('#btnAddDepartment').addEventListener('click', () => openDeptModal('add'));
  qs('#btnAddEmployee').addEventListener('click', () => openEmployeeModal('add'));
  qs('#btnNewRequest').addEventListener('click', () => openRequestModal());

  withValidation(qs('#accountForm'), () => {
    const f = qs('#accountForm');
    const id = f.id.value || null;

    const firstName = f.firstName.value.trim();
    const lastName = f.lastName.value.trim();
    const email = f.email.value.trim().toLowerCase();
    const password = f.password.value;
    const role = f.role.value;
    const verified = !!f.verified.checked;

    if (!id) {
      if (db.accounts.some(a => a.email.toLowerCase() === email)) {
        showToast('Email already registered.');
        return;
      }
      if (password.length < 6) {
        showToast('Password must be at least 6 characters.');
        return;
      }
      db.accounts.push({ id: cryptoId(), firstName, lastName, email, password, role, verified });
      saveToStorage();
      showToast('Account added.');
    } else {
      const acct = db.accounts.find(a => a.id === id);
      if (!acct) return;
      acct.firstName = firstName;
      acct.lastName = lastName;
      acct.role = role;
      acct.verified = verified;
      if (password && password.length >= 6) acct.password = password;
      saveToStorage();
      showToast('Account updated.');
    }

    modals.account.hide();
    renderAccounts();
  });

  withValidation(qs('#deptForm'), () => {
    const f = qs('#deptForm');
    const id = f.id.value || null;
    const name = f.name.value.trim();
    const description = f.description.value.trim();

    if (!id) {
      db.departments.push({ id: cryptoId(), name, description });
      showToast('Department added.');
    } else {
      const dept = db.departments.find(d => d.id === id);
      if (!dept) return;
      dept.name = name;
      dept.description = description;
      showToast('Department updated.');
    }
    saveToStorage();
    modals.dept.hide();
    renderDepartments();
  });

  withValidation(qs('#employeeForm'), () => {
    const f = qs('#employeeForm');
    const id = f.id.value || null;

    const empId = f.empId.value.trim();
    const userEmail = f.userEmail.value.trim().toLowerCase();
    const position = f.position.value.trim();
    const hireDate = f.hireDate.value;
    const deptId = f.deptId.value;

    const userExists = db.accounts.some(a => a.email.toLowerCase() === userEmail);
    if (!userExists) {
      showToast('User email must match an existing account.');
      return;
    }

    if (!id) {
      db.employees.push({ id: cryptoId(), empId, userEmail, position, hireDate, deptId });
      showToast('Employee added.');
    } else {
      const emp = db.employees.find(e => e.id === id);
      if (!emp) return;
      emp.empId = empId;
      emp.userEmail = userEmail;
      emp.position = position;
      emp.hireDate = hireDate;
      emp.deptId = deptId;
      showToast('Employee updated.');
    }
    saveToStorage();
    modals.emp.hide();
    renderEmployees();
  });

  qs('#btnAddItem').addEventListener('click', () => addItemRow());

  withValidation(qs('#requestForm'), () => {
    const f = qs('#requestForm');
    const type = f.type.value;

    const rows = qsa('#itemsWrap > div');
    const items = rows.map(r => {
      const name = r.querySelector('input[name="itemName"]').value.trim();
      const qty = parseInt(r.querySelector('input[name="itemQty"]').value, 10) || 1;
      return { name, qty };
    }).filter(it => it.name.length > 0);

    if (items.length === 0) {
      showToast('Add at least one item.');
      return;
    }

    db.requests.push({
      id: cryptoId(),
      type,
      items,
      status: 'Pending',
      date: formatDateISO(new Date()),
      employeeEmail: currentUser.email
    });
    saveToStorage();
    showToast('Request submitted.');
    modals.request.hide();
    renderRequests();
  });

  document.body.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === 'edit-account') {
      const acct = db.accounts.find(a => a.id === id);
      if (acct) openAccountModal('edit', acct);
    }
    if (action === 'reset-pw') {
      const acct = db.accounts.find(a => a.id === id);
      if (!acct) return;
      const pw = prompt('Enter new password (min 6 chars):');
      if (!pw) return;
      if (pw.length < 6) { showToast('Min 6 characters.'); return; }
      acct.password = pw;
      saveToStorage();
      showToast('Password updated.');
      renderAccounts();
    }
    if (action === 'delete-account') {
      const acct = db.accounts.find(a => a.id === id);
      if (!acct) return;
      if (currentUser && acct.email.toLowerCase() === currentUser.email.toLowerCase()) {
        showToast('You cannot delete your own account.');
        return;
      }
      if (!confirm('Delete this account?')) return;
      db.accounts = db.accounts.filter(a => a.id !== id);
      db.employees = db.employees.filter(emp => emp.userEmail.toLowerCase() !== acct.email.toLowerCase());
      db.requests = db.requests.filter(r => r.employeeEmail.toLowerCase() !== acct.email.toLowerCase());
      saveToStorage();
      showToast('Account deleted.');
      renderAccounts();
    }

    if (action === 'edit-dept') {
      const dept = db.departments.find(d => d.id === id);
      if (dept) openDeptModal('edit', dept);
    }
    if (action === 'delete-dept') {
      if (!confirm('Delete this department?')) return;
      const used = db.employees.some(emp => emp.deptId === id);
      if (used) { showToast('Cannot delete: department is used by employees.'); return; }
      db.departments = db.departments.filter(d => d.id !== id);
      saveToStorage();
      showToast('Department deleted.');
      renderDepartments();
    }

    if (action === 'edit-emp') {
      const emp = db.employees.find(x => x.id === id);
      if (emp) openEmployeeModal('edit', emp);
    }
    if (action === 'delete-emp') {
      if (!confirm('Delete this employee?')) return;
      db.employees = db.employees.filter(x => x.id !== id);
      saveToStorage();
      showToast('Employee deleted.');
      renderEmployees();
    }
  });
}

// ---------- Init ----------
function init() {
  loadFromStorage();
  bootAuthFromToken();

  modals.account = new bootstrap.Modal(qs('#accountModal'));
  modals.dept = new bootstrap.Modal(qs('#deptModal'));
  modals.emp = new bootstrap.Modal(qs('#employeeModal'));
  modals.request = new bootstrap.Modal(qs('#requestModal'));

  wireForms();

  // Step 3: check the JWT on load and show/hide role-based UI elements
  updateUIByRole();

  window.addEventListener('hashchange', handleRouting);
  if (!window.location.hash) window.location.hash = '#/';
  handleRouting();
}

document.addEventListener('DOMContentLoaded', init);