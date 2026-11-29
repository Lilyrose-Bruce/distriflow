let trucks = [];
let isAdmin = false;

(async () => {
  try {
    const me = await apiJson('/auth/me');
    isAdmin = me.role === 'Administrator';
    
    if (isAdmin) {
      document.getElementById('btn-add').style.display = 'block';
      document.getElementById('th-actions').style.display = 'table-cell';
    }
    
    await loadTrucks();
  } catch (ex) { toast(ex.message, 'error'); }
})();

// Auto-format license plate to uppercase as the user types
document.getElementById('f-plate').addEventListener('input', (e) => {
  e.target.value = e.target.value.toUpperCase();
});

async function loadTrucks() {
  try {
    trucks = await apiJson('/trucks');
    const tbody = document.querySelector('#trucks-table tbody');
    
    if (!trucks.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align: center; padding: 24px;">No trucks found.</td></tr>';
      return;
    }

    tbody.innerHTML = trucks.map(t => {
      // Determine button based on current status
      const actionBtn = t.is_active 
        ? `<button class="btn link small danger" onclick="toggleTruckStatus(${t.truck_id}, false)">Deactivate</button>`
        : `<button class="btn link small" style="color: var(--ok);" onclick="toggleTruckStatus(${t.truck_id}, true)">Reactivate</button>`;

      return `
      <tr>
        <td style="font-weight: 700; letter-spacing: 0.05em;">${t.license_plate.toUpperCase()}</td>
        <td class="r">${t.max_weight_capacity.toLocaleString()}</td>
        <td class="r">
          <span class="badge" style="background: ${t.is_active ? 'var(--ok-soft)' : 'var(--surface-2)'}; color: ${t.is_active ? 'var(--ok)' : 'var(--muted)'};">
            ${t.is_active ? 'Active' : 'Inactive'}
          </span>
        </td>
        ${isAdmin ? `<td class="r">
          <button class="btn link small" onclick="editTruck(${t.truck_id})">Edit</button>
          ${actionBtn}
        </td>` : ''}
      </tr>
    `}).join('');
  } catch (ex) { toast(ex.message, 'error'); }
}

function openModal(truck = null) {
  document.getElementById('modal-title').textContent = truck ? 'Edit Truck' : 'Add Truck';
  document.getElementById('entity-id').value = truck ? truck.truck_id : '';
  document.getElementById('f-plate').value = truck ? truck.license_plate.toUpperCase() : '';
  document.getElementById('f-capacity').value = truck ? truck.max_weight_capacity : '';
  document.getElementById('f-active').checked = truck ? truck.is_active : true;
  
  document.getElementById('modal').style.display = 'flex';
}

function closeModal() {
  document.getElementById('modal').style.display = 'none';
}

function editTruck(id) {
  const t = trucks.find(x => x.truck_id === id);
  if (t) openModal(t);
}

// --- New Function: Reactivate / Deactivate ---
async function toggleTruckStatus(id, makeActive) {
  const action = makeActive ? 'reactivate' : 'deactivate';
  if (!confirm(`Are you sure you want to ${action} this truck?`)) return;

  const truck = trucks.find(t => t.truck_id === id);
  if (!truck) return;

  const payload = {
    license_plate: truck.license_plate.toUpperCase(),
    max_weight_capacity: truck.max_weight_capacity,
    is_active: makeActive
  };

  try {
    await apiJson(`/trucks/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    toast(`Truck ${makeActive ? 'reactivated' : 'deactivated'}`, 'ok');
    loadTrucks();
  } catch (ex) { toast(ex.message, 'error'); }
}

document.getElementById('entity-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('entity-id').value;
  
  // Manual validation
  const plate = document.getElementById('f-plate').value.trim().toUpperCase();
  const capacity = parseFloat(document.getElementById('f-capacity').value);

  if (plate.length < 3) {
    return toast('Please enter a valid license plate (min 3 characters)', 'error');
  }
  if (isNaN(capacity) || capacity <= 0) {
    return toast('Capacity must be a number greater than 0', 'error');
  }

  const payload = {
    license_plate: plate,
    max_weight_capacity: capacity,
    is_active: document.getElementById('f-active').checked
  };

  const method = id ? 'PUT' : 'POST';
  const url = id ? `/trucks/${id}` : '/trucks';

  try {
    await apiJson(url, { method, body: JSON.stringify(payload) });
    toast('Truck saved', 'ok');
    closeModal();
    loadTrucks();
  } catch (ex) { toast(ex.message, 'error'); }
});