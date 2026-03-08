// Configuration
const API_BASE = 'https://timeapi.io/api/Time/current/zone';
const SYNC_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const LOCAL_STORAGE_KEY = 'clock_sync_offset';

// Application State
let timeOffset = parseInt(localStorage.getItem(LOCAL_STORAGE_KEY)) || 0;
let isOnline = navigator.onLine;
let syncTimeout = null;

// UI Elements
const clockDisplay = document.getElementById('time-display');
const dateDisplay = document.getElementById('date-display');
const timezoneDisplay = document.getElementById('timezone-display');
const statusBadge = document.getElementById('status-badge');

/**
 * Updates the display state (online/offline)
 */
function updateStatusDisplay() {
    isOnline = navigator.onLine;
    statusBadge.textContent = isOnline ? 'Online' : 'Offline';
    statusBadge.classList.toggle('online', isOnline);
    
    if (isOnline) {
        syncWithAPI();
    }
}

/**
 * Fetches accurate time from timeapi.io and calculates offset from system time.
 */
async function syncWithAPI() {
    if (!navigator.onLine) return;
    
    try {
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const url = `${API_BASE}?timeZone=${encodeURIComponent(timezone)}`;
        
        // Record system time exactly before the request
        const requestStartTime = Date.now();
        
        const response = await fetch(url, { 
            cache: 'no-store',
            mode: 'cors'
        });
        
        if (!response.ok) throw new Error(`API error: ${response.status}`);
        
        const data = await response.json();
        
        // Construct the date using individual components for better reliability across browsers
        // Month is 0-indexed in JS Date constructor (data.month is 1-indexed)
        const apiTime = new Date(
            data.year,
            data.month - 1,
            data.day,
            data.hour,
            data.minute,
            data.seconds,
            data.milliSeconds || 0
        ).getTime();
        
        // Estimate the network latency (half the round trip)
        const requestEndTime = Date.now();
        const latency = (requestEndTime - requestStartTime) / 2;
        
        // Calculate the difference: (API Time + Latency) - Current System Time
        // This gives us the adjustment value to add to any future Date.now()
        const newOffset = (apiTime + latency) - requestEndTime;
        
        timeOffset = newOffset;
        localStorage.setItem(LOCAL_STORAGE_KEY, timeOffset.toString());
        
        console.log(`Synced successfully. Offset: ${timeOffset}ms (Latency: ${Math.round(latency)}ms)`);
        
        // Schedule next sync
        clearTimeout(syncTimeout);
        syncTimeout = setTimeout(syncWithAPI, SYNC_INTERVAL_MS);
        
    } catch (error) {
        console.error('Failed to sync with timeapi.io:', error);
        // Retry in 30 seconds if it failed but we're still online
        if (navigator.onLine) {
            clearTimeout(syncTimeout);
            syncTimeout = setTimeout(syncWithAPI, 30000);
        }
    }
}

/**
 * Updates the clock display every second
 */
function updateClock() {
    // Current time adjusted by the calculated offset
    const now = new Date(Date.now() + timeOffset);
    
    // Formatting time: HH:MM:SS
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    
    clockDisplay.textContent = `${hours}:${minutes}:${seconds}`;
    
    // Formatting date: Day of Week, Month Day, Year
    const dateOptions = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    };
    dateDisplay.textContent = now.toLocaleDateString(undefined, dateOptions);
    
    // Formatting timezone
    const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone;
    timezoneDisplay.textContent = tzName.replace(/_/g, ' ');
    
    // Request next frame (smoother than setInterval for digital signage)
    requestAnimationFrame(updateClock);
}

/**
 * Initializes the application
 */
function init() {
    // Set initial display
    updateStatusDisplay();
    
    // Start the clock animation loop
    requestAnimationFrame(updateClock);
    
    // Event listeners for online/offline
    window.addEventListener('online', updateStatusDisplay);
    window.addEventListener('offline', updateStatusDisplay);
    
    // Initial sync
    if (isOnline) {
        syncWithAPI();
    }
}

// Start the app when the DOM is ready
document.addEventListener('DOMContentLoaded', init);
