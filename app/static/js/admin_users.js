let users = [];
let isAdmin = false;

// --- Password Strength Logic ---
const passInput = document.getElementById('f-pass');
const passContainer = document.getElementById('pass-strength-container');
const seg1 = document.getElementById('seg-1');
const seg2 = document.getElementById('seg-2');
const seg3 = document.getElementById('seg-3');
const passText = document.getElementById('pass-text');

passInput.addEventListener('input', () => {
  const val = passInput.value;
  
  if (val.length === 0) {
    passContainer.style.display = 'none';
    return;
  }
  
  passContainer.style.display = 'block';

  const hasLower = /[a-z]/.test(val);
  const hasUpper = /[A-Z]/.test(val);
  const hasNumber = /[0-9]/.test(val);
  const hasSymbol = /[^A-Za-z0-9]/.test(val);
  const isLongEnough = val.length >= 8;

  let score = 0;
  if (hasLower) score++;
  if (hasUpper) score++;
  if (hasNumber) score++;
  if (hasSymbol) score++;
  
  seg1.style.background = 'var(--line)';
  seg2.style.background = 'var(--line)';
  seg3.style.background = 'var(--line)';

  if (!isLongEnough) {
    seg1.style.background = 'var(--bad)';
    passText.textContent = 'Too short (min 8 characters)';
    passText.style.color = 'var(--bad)';
    return;
  }

  if (score <= 1) {
    seg1.style.background = 'var(--bad)';
    passText.textContent = 'Weak';
    passText.style.color = 'var(--bad)';
  } else if (score === 2 || score === 3) {
    seg1.style.background = 'var(--navy)';
    seg2.style.background = 'var(--navy)';
    passText.textContent = 'Medium';
    passText.style.color = 'var(--navy)';
  } else if (score === 4) {
    seg1.style.background = 'var(--amber)';
    seg2.style.background = 'var(--amber)';
    seg3.style.background = 'var(--amber)';
    passText.textContent = 'Strong';
    passText.style.color = 'var(--amber)';
  }
});

// --- Initialize ---
(async () => {
  try {
    const me = await apiJson('/auth/me');
    isAdmin = me.role === 'Administrator';
    
    if (isAdmin) {
      document.getElementById('btn-add').style.display = 'block';
      document.getElementById('th-actions').style.display = 'table-cell';
    }
    
    await loadUsers();
  } catch (ex) { toast(ex.message, 'error'); }
})();

async function loadUsers() {
  try {
    users = await apiJson('/users');
    const tbody = document.querySelector('#users-table tbody');
    
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align: center; padding: 24px;">No users found.</td></tr>';
      return;
    }

    tbody.innerHTML = users.map(u => {
      // Determine button based on current status
      const actionBtn = u.is_active 
        ? `<button class="btn link small danger" onclick="toggleUserStatus(${u.user_id}, false)">Deactivate</button>`
        : `<button class="btn link small" style="color: var(--ok);" onclick="toggleUserStatus(${u.user_id}, true)">Reactivate</button>`;

      return `
      <tr>
        <td style="font-weight: 500;">${u.full_name}</td>
        <td class="muted">${u.username}</td>
        <td><span class="tag">${u.role}</span></td>
        <td class="r" style="color: ${u.is_active ? 'var(--ok)' : 'var(--bad)'}; font-weight: 500;">
          ${u.is_active ? 'Active' : 'Inactive'}
        </td>
        ${isAdmin ? `<td class="r">
          <button class="btn link small" onclick="editUser(${u.user_id})">Edit</button>
          ${actionBtn}
        </td>` : ''}
      </tr>
    `}).join('');
  } catch (ex) { toast(ex.message, 'error'); }
}

function openModal(user = null) {
  document.getElementById('modal-title').textContent = user ? 'Edit User' : 'Add User';
  document.getElementById('entity-id').value = user ? user.user_id : '';
  document.getElementById('f-name').value = user ? user.full_name : '';
  document.getElementById('f-user').value = user ? user.username : '';
  document.getElementById('f-pass').value = '';
  document.getElementById('f-role').value = user ? user.role : 'Dispatcher';
  document.getElementById('f-active').checked = user ? user.is_active : true;
  
  passContainer.style.display = 'none';
  document.getElementById('modal').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modal').style.display = 'none';
}

function editUser(id) {
  const u = users.find(x => x.user_id === id);
  if (u) openModal(u);
}

// --- New Function: Reactivate / Deactivate ---
async function toggleUserStatus(id, makeActive) {
  const action = makeActive ? 'reactivate' : 'deactivate';
  if (!confirm(`Are you sure you want to ${action} this user?`)) return;

  const user = users.find(u => u.user_id === id);
  if (!user) return;

  // We send the full payload but WITHOUT the password, so it stays the same
  const payload = {
    full_name: user.full_name,
    username: user.username,
    role: user.role,
    is_active: makeActive
  };

  try {
    await apiJson(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    toast(`User ${makeActive ? 'reactivated' : 'deactivated'}`, 'ok');
    loadUsers(); // Refresh the table
  } catch (ex) { toast(ex.message, 'error'); }
}

document.getElementById('entity-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('entity-id').value;
  const pass = document.getElementById('f-pass').value;

  if (!id && !pass) {
    return toast('Password is required for new users', 'error');
  }

  if (pass) {
    const hasLower = /[a-z]/.test(pass);
    const hasUpper = /[A-Z]/.test(pass);
    const hasNumber = /[0-9]/.test(pass);
    const hasSymbol = /[^A-Za-z0-9]/.test(pass);
    const isLongEnough = pass.length >= 8;

    let score = 0;
    if (hasLower) score++;
    if (hasUpper) score++;
    if (hasNumber) score++;
    if (hasSymbol) score++;

    if (!isLongEnough || score < 2) {
      return toast('Password is too weak. Use at least 8 characters with a mix of letters, numbers, and symbols.', 'error');
    }
  }

  const payload = {
    full_name: document.getElementById('f-name').value,
    username: document.getElementById('f-user').value,
    role: document.getElementById('f-role').value,
    is_active: document.getElementById('f-active').checked,
  };

  if (pass) {
    payload.password = pass;
  }

  const method = id ? 'PUT' : 'POST';
  const url = id ? `/users/${id}` : '/users';

  try {
    await apiJson(url, { method, body: JSON.stringify(payload) });
    toast('User saved', 'ok');
    closeModal();
    loadUsers();
  } catch (ex) { toast(ex.message, 'error'); }
});