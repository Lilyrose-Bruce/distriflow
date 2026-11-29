let draftData = null;
let originalStopOrder = [];
let originalMetrics = {};
let isDragging = false;
let showLabels = true; // State for map labels

// 1. Initialize
const today = new Date().toISOString().split('T')[0];
document.getElementById('delivery-date-input').value = today;

(async () => {
  await loadDraft();
})();

async function loadDraft() {
  try {
    draftData = await apiJson('/plans/draft');
    
    if (!draftData || !draftData.stops) {
        toast('No draft plan found. Please generate one from staging.', 'error');
        window.location.href = '/staging';
        return;
    }

    if (originalStopOrder.length === 0) {
      originalStopOrder = draftData.stops.map(s => s.customer_id);
      originalMetrics = { ...draftData.metrics };
    }

    document.getElementById('truck-plate').textContent = draftData.truck_license_plate || 'Selected Truck';
    document.getElementById('stop-count').textContent = draftData.stops.length;

    renderStops();
    renderLoadingPlan();
    renderMetrics();
    renderRouteSketch();

  } catch (ex) {
    toast(ex.message, 'error');
  }
}

// 2. Render Delivery Sequence (Draggable)
function renderStops() {
  const list = document.getElementById('stops-list');
  
  list.innerHTML = draftData.stops.map((s, i) => `
    <li class="stop-item" draggable="true" data-id="${s.customer_id}" data-index="${i}"
        style="display: flex; align-items: center; gap: 16px; padding: 16px; border: 1px solid var(--line); border-radius: 8px; margin-bottom: 12px; background: var(--surface); cursor: grab;">
      
      <div style="color: var(--muted); font-size: 1.2rem; cursor: grab;">⋮⋮</div>
      
      <div style="width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--navy); display: flex; align-items: center; justify-content: center; font-weight: 600; flex-shrink: 0;">
        ${i + 1}
      </div>
      
      <div style="flex: 1;">
        <div style="font-weight: 600;">${s.customer_name}</div>
        <div class="muted" style="font-size: 0.85rem;">${s.town || 'Unknown'} · open 08:00–17:00</div>
        <div class="muted" style="font-size: 0.85rem;">Arrive ${s.arrival_time || '--:--'}</div>
      </div>
      
      <div style="display: flex; flex-direction: column; gap: 4px;">
        <button class="btn small" onclick="moveStop(${i}, -1)" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button class="btn small" onclick="moveStop(${i}, 1)" ${i === draftData.stops.length - 1 ? 'disabled' : ''}>▼</button>
      </div>
    </li>
  `).join('');

  attachDragEvents();
}

// 3. Render Loading Plan (Reverse Order)
function renderLoadingPlan() {
  const container = document.getElementById('loading-list');
  const reversedStops = [...draftData.stops].reverse();
  
  container.innerHTML = reversedStops.map((s, i) => `
    <div style="border: 1px solid var(--line); border-radius: 8px; padding: 16px; margin-bottom: 12px;">
      <div class="muted" style="font-size: 0.75rem; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px;">Load ${i + 1}</div>
      <div style="font-weight: 600; margin-bottom: 4px;">Stop ${s.stop_sequence}: ${s.customer_name}</div>
      <div class="muted" style="font-size: 0.9rem; margin-bottom: 8px;">${s.stop_weight} kg</div>
      <ul style="margin: 0; padding-left: 20px; font-size: 0.85rem; color: var(--muted);">
        ${s.items.map(item => `<li>${item.quantity} × ${item.product}</li>`).join('')}
      </ul>
    </div>
  `).join('');
}

// 4. Render Metrics Table
function renderMetrics() {
  const m = draftData.metrics;
  const orig = originalMetrics;
  
  const distDiff = m.total_distance_km - orig.total_distance_km;
  const timeDiff = m.total_travel_minutes - orig.total_travel_minutes;
  
  const tbody = document.getElementById('metrics-body');
  tbody.innerHTML = `
    <tr>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line);">Distance (km)</td>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: right;">${orig.total_distance_km.toFixed(1)}</td>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: right; font-weight: 600;">${m.total_distance_km.toFixed(1)}</td>
    </tr>
    <tr>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line);">Travel time (h)</td>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: right;">${(orig.total_travel_minutes / 60).toFixed(1)}</td>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: right; font-weight: 600;">${(m.total_travel_minutes / 60).toFixed(1)}</td>
    </tr>
    <tr>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line);">Stops</td>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: right;">${orig.stops_count}</td>
      <td style="padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: right; font-weight: 600;">${m.stops_count}</td>
    </tr>
  `;

  const alertBox = document.getElementById('metric-alert');
  const btnReset = document.getElementById('btn-reset');
  
  if (Math.abs(distDiff) < 0.1 && Math.abs(timeDiff) < 1) {
    alertBox.innerHTML = 'Matches the original plan. Drag a stop to try a different order.';
    btnReset.disabled = true;
  } else {
    const distKm = Math.abs(distDiff).toFixed(1);
    const timeH = Math.abs(timeDiff / 60).toFixed(1);
    const direction = distDiff > 0 ? 'longer' : 'shorter';
    
    alertBox.innerHTML = `<strong>Changed plan is ${distKm} km and ${timeH} h ${direction} than the original.</strong><br>Metrics update after every move.`;
    btnReset.disabled = false;
  }
}

// 5. Drag & Drop Events
function attachDragEvents() {
  const items = document.querySelectorAll('.stop-item');
  
  items.forEach(item => {
    item.addEventListener('dragstart', () => {
      isDragging = true;
      item.style.opacity = '0.5';
      item.classList.add('dragging');
    });
    
    item.addEventListener('dragend', () => {
      isDragging = false;
      item.style.opacity = '1';
      item.classList.remove('dragging');
    });
    
    item.addEventListener('dragover', (e) => {
      e.preventDefault(); 
    });
    
    item.addEventListener('drop', async (e) => {
      e.preventDefault();
      const draggingItem = document.querySelector('.dragging');
      if (!draggingItem || draggingItem === item) return;
      
      const itemsArray = [...document.querySelectorAll('.stop-item')];
      const fromIndex = itemsArray.indexOf(draggingItem);
      const toIndex = itemsArray.indexOf(item);
      
      if (fromIndex < toIndex) {
        item.parentNode.insertBefore(draggingItem, item.nextSibling);
      } else {
        item.parentNode.insertBefore(draggingItem, item);
      }
      
      const newOrder = [...document.querySelectorAll('.stop-item')].map(li => Number(li.dataset.id));
      await saveNewOrder(newOrder);
    });
  });
}

// 6. Move via Arrows
async function moveStop(index, direction) {
  const items = [...document.querySelectorAll('.stop-item')];
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= items.length) return;
  
  const temp = draftData.stops[index];
  draftData.stops[index] = draftData.stops[targetIndex];
  draftData.stops[targetIndex] = temp;
  
  const newOrder = draftData.stops.map(s => s.customer_id);
  await saveNewOrder(newOrder);
}

// 7. Save & Recalculate
async function saveNewOrder(newStopIds) {
  try {
    document.getElementById('stops-list').style.opacity = '0.5';
    
    const response = await fetch('/plans/draft/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ stop_ids: newStopIds })
    });
    
    if (!response.ok) {
        const err = await response.json();
        console.error("Reorder Error:", err);
        throw new Error(err.detail ? JSON.stringify(err.detail) : 'Failed to reorder');
    }

    const updatedDraft = await response.json();
    draftData = updatedDraft; 
    await loadDraft(); 
    
    document.getElementById('stops-list').style.opacity = '1';
  } catch (ex) {
    toast(ex.message, 'error');
    document.getElementById('stops-list').style.opacity = '1';
    await loadDraft(); 
  }
}


// 8. Reset Button
async function resetToOriginal() {
  await saveNewOrder(originalStopOrder);
}

// 9. Route Sketch (Real Maps using Leaflet & OSRM)
let mapOriginal = null;
let mapChanged = null;
let layerOriginal = null;
let layerChanged = null;

// Toggle Labels function
window.toggleMapLabels = function() {
  showLabels = !showLabels;
  renderRouteSketch();
};

const depotIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const customerIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

async function drawRealRoute(coords, layer, color, weight, dashArray) {
  const osrmCoords = coords.map(c => `${c[1]},${c[0]}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${osrmCoords}?geometries=geojson&overview=full`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    
    if (data.code === 'Ok' && data.routes.length > 0) {
      const roadCoords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
      L.polyline(roadCoords, { color: color, weight: weight, dashArray: dashArray }).addTo(layer);
    } else {
      L.polyline(coords, { color: color, weight: weight, dashArray: dashArray }).addTo(layer);
    }
  } catch (e) {
    console.warn("Could not fetch road geometry, using straight lines.");
    L.polyline(coords, { color: color, weight: weight, dashArray: dashArray }).addTo(layer);
  }
}

function renderRouteSketch() {
  const stops = draftData.stops;
  if (stops.length === 0) return;

  const depotLat = draftData.depot_latitude || -1.283630;
  const depotLng = draftData.depot_longitude || 37.118840;
  const depotPoint = [depotLat, depotLng];

  const originalCoords = [depotPoint];
  originalStopOrder.forEach(id => {
    const stop = stops.find(s => s.customer_id === id);
    if (stop) originalCoords.push([parseFloat(stop.latitude), parseFloat(stop.longitude)]);
  });
  originalCoords.push(depotPoint);

  const changedCoords = [depotPoint];
  stops.forEach(s => {
    changedCoords.push([parseFloat(s.latitude), parseFloat(s.longitude)]);
  });
  changedCoords.push(depotPoint);

  if (!mapOriginal) {
    mapOriginal = L.map('map-original').setView(depotPoint, 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapOriginal);
  }

  if (!mapChanged) {
    mapChanged = L.map('map-changed').setView(depotPoint, 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapChanged);
  }

  if (layerOriginal) mapOriginal.removeLayer(layerOriginal);
  if (layerChanged) mapChanged.removeLayer(layerChanged);
  
  layerOriginal = L.layerGroup().addTo(mapOriginal);
  layerChanged = L.layerGroup().addTo(mapChanged);

  // Draw actual roads
  drawRealRoute(originalCoords, layerOriginal, '#5B6478', 4, '5, 10');
  drawRealRoute(changedCoords, layerChanged, '#1E2761', 5, null);

  // Helper to add markers conditionally based on showLabels state
  const addMarker = (layer, point, icon, label, popupText) => {
    const marker = L.marker(point, { icon: icon }).addTo(layer);
    if (popupText) marker.bindPopup(popupText);
    if (showLabels) {
      marker.bindTooltip(label, { permanent: true, direction: 'top', className: 'custom-tooltip' });
    }
  };

  // Original Markers
  addMarker(layerOriginal, depotPoint, depotIcon, "DEPOT", "Depot");
  originalStopOrder.forEach((id, i) => {
    const stop = stops.find(s => s.customer_id === id);
    if (stop) addMarker(layerOriginal, [stop.latitude, stop.longitude], customerIcon, `${i + 1}. ${stop.customer_name}`, `Stop ${i + 1}: ${stop.customer_name}`);
  });

  // Changed Markers
  addMarker(layerChanged, depotPoint, depotIcon, "DEPOT", "Depot");
  stops.forEach((s, i) => {
    addMarker(layerChanged, [s.latitude, s.longitude], customerIcon, `${i + 1}. ${s.customer_name}`, `Stop ${i + 1}: ${s.customer_name}`);
  });

  mapOriginal.fitBounds(L.latLngBounds(originalCoords), { padding: [30, 30] });
  mapChanged.fitBounds(L.latLngBounds(changedCoords), { padding: [30, 30] });

  setTimeout(() => {
    mapOriginal.invalidateSize();
    mapChanged.invalidateSize();
  }, 100);
}

// 10. Approve Plan
async function approvePlan() {
  const btn = document.querySelector('button[onclick="approvePlan()"]');
  const dateInput = document.getElementById('delivery-date-input').value;
  
  if (!dateInput) {
    return toast('Please select a delivery date.', 'error');
  }

  const originalText = btn.textContent;
  btn.textContent = 'Approving...';
  btn.disabled = true;

  try {
    const plan = await apiJson('/plans/approve', { 
        method: 'POST',
        body: JSON.stringify({ delivery_date: dateInput })
    });
    
    toast('Plan approved successfully!', 'ok');
    window.location.href = `/plans/approved?id=${plan.plan_id}`; 
  } catch (ex) {
    toast(ex.message, 'error');
    btn.textContent = originalText;
    btn.disabled = false;
  }
}