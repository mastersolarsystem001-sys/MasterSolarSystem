// static/js/dashboard.js


// --- UTILITY FUNCTION: Debounce (Modern Search ke liye) ---
/**
 * Function ko tab tak nahi chalata jab tak call frequency ruk na jaaye.
 * @param {function} func - Function jo run karna hai.
 * @param {number} delay - Delay (milliseconds) jiske baad function run hoga.
 */
function debounce(func, delay = 300) {
    let timeoutId;
    return function(...args) {
        // Puraana timeout cancel karo
        clearTimeout(timeoutId);
        // Naya timeout set karo
        timeoutId = setTimeout(() => {
            func.apply(this, args);
        }, delay);
    };
}

// API Endpoints
const API_ENDPOINTS = {
    metrics: '/api/metrics',
    devices: '/api/devices',
    deviceDetail: '/api/device/', // + id
    deviceUpdate: '/api/device/update',
    deviceAdd: '/api/device/add',       // NEW
    deviceDelete: '/api/device/delete'  // NEW

};

// --- GLOBAL VARIABLES (HTML IDs ke mutabiq) ---
let selectedDevices = new Set();
// Correct ID as per dashboard.html update
const deviceGridContainer = document.getElementById('device-grid-container'); 
const batchControlBtn = document.getElementById('batch-control-btn');
const selectedCountSpan = document.getElementById('selected-count');

let allDevicesData = []; 
const searchInput = document.getElementById('device-search'); 

let dashboardLottie = null;

let detailModalUpdateInterval; 
let currentModalDeviceId = null;

/**
 * 1. KPI Metrics ko fetch aur render karta hai
 * Correction: KPI IDs ko HTML ke mutabiq theek kiya gaya (e.g., 'kpi-...' hata diya gaya)
 */
async function fetchAndRenderMetrics() {
    try {
        const response = await fetch(API_ENDPOINTS.metrics);
        const metrics = await response.json();

        // Update Dashboard KPIs (IDs matched with dashboard.html)
        document.getElementById('total-generation').textContent = `${metrics.total_generation_kwh.toLocaleString()} kWh`;
        document.getElementById('total-load').textContent = `${metrics.total_load_kw.toLocaleString()} kW`;
        // toLocaleString() se savings_usd ki formatting hoti hai
        document.getElementById('total-savings').textContent = `$${metrics.savings_usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; 
        document.getElementById('devices-online').textContent = `${metrics.num_devices_online} / ${metrics.num_total_devices}`;

        // Total devices count ko bhi update karein
        document.getElementById('total-devices-count').textContent = metrics.num_total_devices;

    } catch (error) {
        console.error("Error fetching metrics:", error);
    }
}

/**
 * HTML element banata hai ek device tile ke liye
 * Correction: Tailwind-friendly styling use ki gayi taaki grid mein cards sahi dikhein.
 */
function createDeviceTile(device) {
    const statusText = device.status;
    const isON = device.status === 'ON';
    
    const toggleText = isON ? 'OFF' : 'ON';

    const statusClass = isON ? 'is-on' : 'is-off';
    const statusColor = isON ? 'text-green-400' : 'text-red-400'; 
    const toggleBg = isON ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700';
    
    // NEW: Live metrics ke liye colors. Agar device off hai, toh gray/muted color use karein.
    const powerTextColor = isON ? 'text-red-500' : 'text-gray-500';
    const otherMetricsColor = isON ? 'text-white' : 'text-gray-500';

    // Power ko W mein hi rakhte hain, jaisa aapke modal mein hai, ya kW mein. W use karte hain.
    const powerValue = device.current_power_w ? device.current_power_w.toFixed(2) : '0.00';
    const powerUnit = 'W';

    const isSelected = selectedDevices.has(device.id);

    const tile = document.createElement('div');
    
    // ********* UPDATED HTML TEMPLATE FOR LIVE METRICS *********
    tile.innerHTML = `
        <div class="device-tile bg-gray-800 p-4 rounded-xl shadow-lg transition duration-300 relative device-card ${statusClass} cursor-pointer" data-device-id="${device.id}">
            
            <input type="checkbox" class="device-checkbox absolute top-2 right-2 w-5 h-5 bg-gray-700 border-gray-600 rounded text-blue-500 focus:ring-blue-500 form-check-input" data-device-id="${device.id}" ${isSelected ? 'checked' : ''}>
            
            <div class="flex flex-col justify-between h-full text-white">
                
                <div>
                    <small class="text-gray-400 font-medium">${device.room}</small>
                    <h6 class="text-lg font-bold truncate mb-2" title="${device.name}">${device.name}</h6>
                    
                    <p class="text-3xl font-extrabold ${powerTextColor}">${powerValue} <span class="text-base font-semibold">${powerUnit}</span></p>
                    
                    <div class="grid grid-cols-2 gap-x-2 mt-2 pt-2 border-t border-gray-700">
                        <div class="text-xs">
                            <span class="text-gray-400">Volt:</span> <span class="font-bold ${otherMetricsColor}">${device.voltage_v ? device.voltage_v.toFixed(1) : '0.0'} V</span>
                        </div>
                        <div class="text-xs">
                            <span class="text-gray-400">Ampere:</span> <span class="font-bold ${otherMetricsColor}">${device.amperes_a ? device.amperes_a.toFixed(2) : '0.00'} A</span>
                        </div>
                        <div class="col-span-2 text-sm mt-1">
                            <span class="text-gray-400">Total:</span> <span class="font-bold text-green-400">${device.total_kwh ? device.total_kwh.toFixed(2) : '0.00'} kWh</span>
                        </div>
                    </div>
                </div>
                
                <div class="mt-3 flex justify-between items-center border-t border-gray-700 pt-3">
                    <small class="${statusColor} font-semibold">${statusText}</small>
                    <button data-device-id="${device.id}" data-status="${device.status}"
                            onclick="handleDeviceToggle(event, ${device.id}, '${device.status}')"
                            class="toggle-btn text-xs font-bold py-1 px-3 rounded-full text-white ${toggleBg} transition duration-150">
                        Turn ${toggleText}  
                    </button>
                </div>
            </div>
        </div>
    `;

    // 1. Click Listener for Detail Modal (excluding checkbox and button clicks)
    const tileDiv = tile.querySelector('.device-tile');
    tileDiv.addEventListener('click', (e) => {
        if (!e.target.classList.contains('device-checkbox') && !e.target.classList.contains('toggle-btn') && !e.target.closest('.toggle-btn')) {
            showDeviceDetailModal(device.id);
        }
    });

    // 2. Click Listener for Checkbox (Batch Selection Logic)
    const checkbox = tile.querySelector('.device-checkbox');
    checkbox.addEventListener('change', (e) => {
        e.stopPropagation(); 
        handleBatchSelection(device.id, e.target.checked);
    });

    return tile;
}

/**
 * Devices ki list ko grid mein display karta hai.
 * @param {Array} devices - Devices ka array jo display karna hai.
 */
function renderDevicesGrid(devices) {
    // Check agar container maujood hai ya nahi
    if (!deviceGridContainer) return;

    deviceGridContainer.innerHTML = ''; 
    
    // HTML mein "Loading devices..." ke liye col-span-5 tha, ab col-span-full use karein
    if (devices.length === 0) {
        deviceGridContainer.innerHTML = '<p class="text-info w-100 mt-5 text-center col-span-full">No devices match your search criteria.</p>';
        return;
    }

    devices.forEach(device => {
        const tile = createDeviceTile(device);
        deviceGridContainer.appendChild(tile);
    });
}

/**
 * 2. Devices ko fetch aur grid mein render karta hai
 */
async function fetchAndRenderDevices() {
    // 1. Show Lottie Loader and hide the grid
    const loaderDiv = document.getElementById('dashboard-loader');
    if (loaderDiv) {
        // Set display to flex to center the loader
        loaderDiv.style.display = 'flex'; 
        if (dashboardLottie) dashboardLottie.play();
    }
    if (deviceGridContainer) deviceGridContainer.style.display = 'none'; // Hide the grid

    try {
        const response = await fetch(API_ENDPOINTS.devices);
        const data = await response.json();
        
        allDevicesData = data.devices; 

        // CRITICAL FIX: Render karne se pehle search input check karein.
        if (searchInput.value.trim() === "") {
            renderDevicesGrid(allDevicesData); 
        } else {
            filterDevices();
        }

    } catch (error) {
        console.error("Error fetching devices:", error);
        if (deviceGridContainer) {
            deviceGridContainer.innerHTML = '<p class="text-danger w-100 mt-5 col-span-full">Error loading device data. Please refresh.</p>';
        }
    } finally {
        // 2. Hide Lottie Loader and show the grid
        if (loaderDiv) {
            loaderDiv.style.display = 'none'; // Hide the loader
            if (dashboardLottie) dashboardLottie.stop();
        }
        if (deviceGridContainer) deviceGridContainer.style.display = 'grid'; // Show the grid
    }
}

/**
 * Single Device Toggle Function (Tile ke button se)
 * @param {Event} e 
 * @param {number} deviceId 
 * @param {string} currentStatus 
 */
async function handleDeviceToggle(e, deviceId, currentStatus) {
    e.stopPropagation(); // Tile click ko roko
    const newStatus = currentStatus === 'ON' ? 'OFF' : 'ON';
    
    try {
        const response = await fetch(API_ENDPOINTS.deviceUpdate, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ device_id: deviceId, status: newStatus })
        });
        
        if (response.ok) {
            // Success hone par, poora dashboard data refresh karein
            loadDashboard(); 
        } else {
            alert('Failed to update device status.');
        }
    } catch (error) {
        console.error('Error updating device:', error);
        alert('An error occurred during status update.');
    }
}


/**
 * 3. Batch Selection Logic
 * @param {number} deviceId - Device ID
 * @param {boolean} isChecked - Checkbox ka current state
 */
function handleBatchSelection(deviceId, isChecked) {
    if (isChecked) {
        selectedDevices.add(deviceId);
    } else {
        selectedDevices.delete(deviceId);
    }
    
    // Update Batch Control button status
    if (selectedCountSpan) selectedCountSpan.textContent = selectedDevices.size;
    if (batchControlBtn) batchControlBtn.disabled = selectedDevices.size === 0;
}


/**
 * 4. Device Detail Modal ko data ke saath populate aur open karta hai
 * Note: Yeh function poora theek hai, isliye ismein koi change nahi kiya gaya.
 * @param {number} deviceId - Device ID
 */
async function showDeviceDetailModal(deviceId) {
    
    // Puraana interval agar chal raha hai toh rok do (safety check)
    if (detailModalUpdateInterval) {
        clearInterval(detailModalUpdateInterval);
        detailModalUpdateInterval = null;
    }
    currentModalDeviceId = deviceId; 

    try {
        const response = await fetch(API_ENDPOINTS.deviceDetail + deviceId);
        const device = await response.json();

        if (device.error) {
            alert("Error: Device details not found.");
            return;
        }

        // Modal Elements ko update karna (Initial load)
        document.getElementById('modal-device-name').textContent = device.name;
        document.getElementById('modal-device-id').value = device.id;
        
        // CRITICAL: toFixed() yahan bhi lagana zaroori hai
        document.getElementById('modal-power-w').textContent = `${device.current_power_w.toFixed(2)} W`;
        document.getElementById('modal-voltage-v').textContent = `${device.voltage_v.toFixed(1)} V`;
        document.getElementById('modal-amperes-a').textContent = `${device.amperes_a.toFixed(2)} A`;
        document.getElementById('modal-total-kwh').textContent = `${device.total_kwh.toFixed(2)} kWh`;
        
        document.getElementById('modal-room-location').value = device.room;

        // NEW: Industrial Thresholds ko Modal mein load karein
        const maxPowerW = device.max_power_w || 0.0; 
        const maxAmperesA = device.max_amperes_a || 0.0;
        
        document.getElementById('modal-max-power-w').value = maxPowerW.toFixed(2);
        document.getElementById('modal-max-amperes-a').value = maxAmperesA.toFixed(2);

        // Status Switch ko set karna
        const statusSwitch = document.getElementById('device-status-switch');
        const statusLabel = document.getElementById('switch-status-label');
        const isON = device.status === 'ON';
        statusSwitch.checked = isON;
        statusLabel.textContent = isON ? 'ON' : 'OFF';

        // CRITICAL: Status Label colors ko Tailwind classes se update karein
        statusLabel.classList.toggle('text-green-500', isON); 
        statusLabel.classList.toggle('text-red-500', !isON); 
        statusLabel.classList.remove('text-success', 'text-danger'); 
        
        // Switch change hone par label update karna
        statusSwitch.onchange = () => {
            const newStatus = statusSwitch.checked ? 'ON' : 'OFF';
            statusLabel.textContent = newStatus;
            
            // Tailwind classes use karein
            statusLabel.classList.toggle('text-green-500', newStatus === 'ON');
            statusLabel.classList.toggle('text-red-500', newStatus === 'OFF');
            statusLabel.classList.remove('text-success', 'text-danger');
        };


        // Modal ko open karna
        const detailModalElement = document.getElementById('deviceDetailModal');
        const detailModal = new bootstrap.Modal(detailModalElement);
        
        // NEW: Modal open hone ke baad real-time update shuru karo
        detailModalUpdateInterval = setInterval(() => {
            updateModalRealTimeData(deviceId);
        }, 1000); // Har 1 second (1000ms) par update

        detailModal.show();
        
        // NEW: Modal close hone par interval ko rokna
        detailModalElement.addEventListener('hidden.bs.modal', function handler() {
            if (detailModalUpdateInterval) {
                clearInterval(detailModalUpdateInterval);
                detailModalUpdateInterval = null;
                currentModalDeviceId = null;
            }
            // Listener ko remove karo taaki baar-baar add na ho
            detailModalElement.removeEventListener('hidden.bs.modal', handler);
        });

    } catch (error) {
        console.error("Error fetching device detail:", error);
        
        // Agar error ho toh interval ko rok do
        if (detailModalUpdateInterval) {
            clearInterval(detailModalUpdateInterval);
            detailModalUpdateInterval = null;
            currentModalDeviceId = null;
        }
    }
}

/**
 * 5. Device Settings Form Submission Handle karna
 */
document.getElementById('device-settings-form')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    const deviceId = document.getElementById('modal-device-id').value;
    const newStatus = document.getElementById('device-status-switch').checked ? 'ON' : 'OFF';
    const statusMessageDiv = document.getElementById('update-status-message');
    
    // NEW: Threshold values ko form se extract karna
    const maxPowerInput = document.getElementById('modal-max-power-w');
    const maxAmperesInput = document.getElementById('modal-max-amperes-a');

    // Values ko float mein parse karein
    const maxPower = parseFloat(maxPowerInput.value) || 0.0; 
    const maxAmperes = parseFloat(maxAmperesInput.value) || 0.0;

    // Optional: Basic validation check
    if (isNaN(maxPower) || maxPower < 0 || isNaN(maxAmperes) || maxAmperes < 0) {
        statusMessageDiv.innerHTML = `<div class="alert alert-warning">Please enter valid positive numbers for thresholds.</div>`;
        return;
    }

    try {
        const response = await fetch(API_ENDPOINTS.deviceUpdate, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                device_id: parseInt(deviceId), 
                status: newStatus,
                max_power_w: maxPower,      // NEW
                max_amperes_a: maxAmperes   // NEW
            })
        });

        const result = await response.json();

        if (response.ok) {
            statusMessageDiv.innerHTML = `<div class="alert alert-success">Configuration saved. Status updated to ${newStatus}. Refreshing data...</div>`;
            
            // Modal ko band karo aur Dashboard ko refresh karo
            setTimeout(() => {
                const detailModal = bootstrap.Modal.getInstance(document.getElementById('deviceDetailModal'));
                detailModal.hide();
                loadDashboard(); // Full refresh
            }, 1000); 

        } else {
            statusMessageDiv.innerHTML = `<div class="alert alert-danger">Error: ${result.error || "Failed to save configuration."}</div>`;
        }
    } catch (error) {
        console.error("Error updating device:", error);
        statusMessageDiv.innerHTML = `<div class="alert alert-danger">Network error. Failed to update.</div>`;
    }
});



/**
 * NEW: Device Detail Modal ke Real-Time Parameters ko update karta hai.
 * Yeh function har 1 second par call hoga jab modal open hoga.
 * @param {number} deviceId - Device ID
 */
async function updateModalRealTimeData(deviceId) {
    // Agar modal band ho gaya hai, toh interval ko rok do
    if (!document.getElementById('deviceDetailModal')?.classList.contains('show')) {
        if (detailModalUpdateInterval) {
            clearInterval(detailModalUpdateInterval);
            detailModalUpdateInterval = null;
            currentModalDeviceId = null;
        }
        return;
    }
    
    try {
        const response = await fetch(API_ENDPOINTS.deviceDetail + deviceId);
        const device = await response.json();

        if (device.error) {
            console.error("Error updating modal data: Device not found.");
            return;
        }

        // Update Real-time parameters (CRITICAL: toFixed() for formatting)
        document.getElementById('modal-power-w').textContent = `${device.current_power_w.toFixed(2)} W`;
        document.getElementById('modal-voltage-v').textContent = `${device.voltage_v.toFixed(1)} V`;
        document.getElementById('modal-amperes-a').textContent = `${device.amperes_a.toFixed(2)} A`;
        document.getElementById('modal-total-kwh').textContent = `${device.total_kwh.toFixed(2)} kWh`;
        
        // Status Switch/Label update: Agar status server side se change hua ho (Auto-Shutdown)
        const isON = device.status === 'ON';
        const statusSwitch = document.getElementById('device-status-switch');
        const statusLabel = document.getElementById('switch-status-label');
        
        if (statusSwitch.checked !== isON) {
            statusSwitch.checked = isON;
            statusLabel.textContent = isON ? 'ON' : 'OFF';
            
            // Tailwind classes update karein
            statusLabel.classList.toggle('text-green-500', isON);
            statusLabel.classList.toggle('text-red-500', !isON);
        }

    } catch (error) {
        console.error("Error fetching real-time modal data:", error);
    }
}



/**
 * 7. Search Bar se Device ya Room ko filter karna
 */
function filterDevices() {
    if (!searchInput) return; 

    const searchTerm = searchInput.value.toLowerCase().trim();

    if (searchTerm === "") {
        renderDevicesGrid(allDevicesData);
        return;
    }

    // Devices ko filter karna (Name ya Room ke mutabiq)
    const filteredDevices = allDevicesData.filter(device => {
        const name = device.name.toLowerCase();
        const room = device.room.toLowerCase();
        
        return name.includes(searchTerm) || room.includes(searchTerm);
    });

    renderDevicesGrid(filteredDevices);
}

/**
 * 6. Main Dashboard Load Function (Entry Point)
 */
function loadDashboard() {
    fetchAndRenderMetrics();
    fetchAndRenderDevices();
    
    // Update current time on dashboard (optional line jo delete ho chuka hai, magar rehne dete hain)
    // const timeElement = document.getElementById('current-time');
    // if (timeElement) timeElement.textContent = new Date().toLocaleTimeString();
}

// NOTE: loadDashboard() ko dashboard.html mein DOMContentLoaded par aur setInterval se call kiya gaya hai.

document.addEventListener('DOMContentLoaded', () => {
    // Search listener ko attach karna
    if (searchInput) {
        searchInput.addEventListener('input', debounce(filterDevices, 300));
    }

    document.getElementById('add-device-form')?.addEventListener('submit', handleAddDeviceFormSubmit);

    const lottieContainer = document.getElementById('dashboard-lottie-container');
    if (lottieContainer && typeof lottie !== 'undefined') {
        dashboardLottie = lottie.loadAnimation({
            container: lottieContainer, 
            renderer: 'svg', 
            loop: true, 
            autoplay: false, // We control playback manually in fetchAndRenderDevices
            // Make sure the path is correct for your uploaded file location
            path: LOTTIE_SPLASH_PATH 
        });
    }    

});

/**
 * NEW: Add New Device Form Submission Handle karta hai
 */
async function handleAddDeviceFormSubmit(e) {
    e.preventDefault();
    
    const nameInput = document.getElementById('new-device-name');
    const roomInput = document.getElementById('new-device-room');
    const criticalInput = document.getElementById('new-device-is-critical');
    const statusMessageDiv = document.getElementById('add-device-status-message');
    const saveButton = document.getElementById('save-new-device-btn');
    
    const name = nameInput.value.trim();
    const room = roomInput.value.trim();
    const isCritical = criticalInput.checked;

    if (!name || !room) {
        statusMessageDiv.innerHTML = `<div class="alert alert-warning">Please fill out both Device Name and Room.</div>`;
        return;
    }
    
    // Button ko disable karke loading state dikhana
    saveButton.disabled = true;
    saveButton.innerHTML = `<i class="fas fa-spinner fa-spin me-2"></i> Adding...`;
    statusMessageDiv.innerHTML = '';


    try {
        const response = await fetch(API_ENDPOINTS.deviceAdd, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                name: name,
                room: room,
                is_critical: isCritical
            })
        });

        const result = await response.json();

        if (response.ok) {
            statusMessageDiv.innerHTML = `<div class="alert alert-success">Device added! ID: ${result.id}. Refreshing dashboard...</div>`;
            
            // Success hone par form reset aur modal close
            nameInput.value = '';
            roomInput.value = '';
            criticalInput.checked = false;
            
            setTimeout(() => {
                const addModal = bootstrap.Modal.getInstance(document.getElementById('addDeviceModal'));
                if (addModal) addModal.hide();
                loadDashboard(); // Full refresh to show the new device
            }, 1000); 

        } else {
            statusMessageDiv.innerHTML = `<div class="alert alert-danger">Error: ${result.error || "Failed to add device."}</div>`;
        }
    } catch (error) {
        console.error("Error adding device:", error);
        statusMessageDiv.innerHTML = `<div class="alert alert-danger">Network error. Failed to add device.</div>`;
    } finally {
        saveButton.disabled = false;
        saveButton.innerHTML = `<i class="fas fa-save me-2"></i> Save Device`;
    }
}