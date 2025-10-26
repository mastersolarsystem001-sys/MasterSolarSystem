// static/js/script.js (Full Content)

// Function to handle page switching and link activation
function showPage(pageId) {
    // Collect all main sections (pages)
    const allSections = document.querySelectorAll('main section');
    const mainContent = document.getElementById('main-content'); // Home page specific container (CEO, Services, CTA)
    
    // 1. Manage Active Links
    document.querySelectorAll('.nav-menu a, #mobile-menu a').forEach(link => {
        link.classList.remove('active-link');
    });
    // Add active-link class to the currently selected link
    const activeLink = document.querySelector(`[onclick*="showPage('${pageId}')"]`);
    if (activeLink) activeLink.classList.add('active-link');

    // 2. Manage Sections Visibility
    allSections.forEach(element => {
        // First, hide everything
        element.classList.add('hidden');
    });
    
    // Then, selectively show the requested page and relevant content
    const targetSection = document.getElementById(pageId);
    if (targetSection) {
        targetSection.classList.remove('hidden');
    }
    
    // Special rule: If 'home' is clicked, show the 'main-content' section too.
    if (pageId === 'home' && mainContent) {
        mainContent.classList.remove('hidden');
    }

    // 3. Start/Stop Dashboard Simulation (Note: This simulator is typically overridden by dashboard.js)
    if (pageId === 'dashboard') {
        startDashboardSimulator();
    } else {
        // Stop simulation when leaving dashboard
        if (window.dashboardInterval) clearInterval(window.dashboardInterval);
    }
    
    // Close mobile menu on page switch
    if (document.getElementById('mobile-menu') && document.getElementById('mobile-menu').classList.contains('flex')) {
        toggleMenu();
    }
    window.scrollTo(0, 0); 
}

// Toggle mobile menu
function toggleMenu() {
    const menu = document.getElementById('mobile-menu');
    if (menu) {
        menu.classList.toggle('hidden');
        if (!menu.classList.contains('hidden')) {
            menu.classList.add('flex', 'flex-col');
        } else {
            menu.classList.remove('flex', 'flex-col');
        }
    }
}

// Start Dashboard Simulator
function startDashboardSimulator() {
    const dashboardSection = document.getElementById('dashboard');
    if (!dashboardSection) return;

    const powerOutput = dashboardSection.querySelector('.text-green-400').previousElementSibling;
    const lifetimeSavings = dashboardSection.querySelector('.text-blue-400').previousElementSibling;
    const systemHealth = dashboardSection.querySelector('.text-red-400').previousElementSibling;

    if (!powerOutput || !lifetimeSavings || !systemHealth) return; 

    // Clear previous interval if any
    if (window.dashboardInterval) clearInterval(window.dashboardInterval);

    window.dashboardInterval = setInterval(() => {
        // Current Power Output (10.0 to 15.0 kW)
        const currentPower = (Math.random() * 5 + 10).toFixed(1);
        powerOutput.innerHTML = `${currentPower} <span class="text-3xl font-normal text-green-400">kW</span>`;

        // Lifetime Savings (Slow, steady increase)
        let savingsText = lifetimeSavings.textContent;
        let currentSavings = parseInt(savingsText.replace(/[$,]/g, ''));
        if (isNaN(currentSavings)) currentSavings = 45230; // Fallback value
        
        const newSavings = currentSavings + Math.floor(Math.random() * 5) + 1; 
        lifetimeSavings.textContent = `$${newSavings.toLocaleString()}`;

        // System Health (95% to 99%)
        const health = Math.floor(Math.random() * 5) + 95;
        systemHealth.innerHTML = `${health}<span class="text-3xl font-normal text-red-400">%</span>`;

    }, 3000); 
}        

// Set the current year for the copyright and initial page load
document.addEventListener('DOMContentLoaded', () => {
    
    // --- START: NEW LOTTIE SPLASH SCREEN LOGIC (Runs on every page load) ---
    const splashOverlay = document.getElementById('splash-overlay');
    const lottieContainer = document.getElementById('lottie-container');
    const SPLASH_DURATION_MS = 2000; // 1 second (1000ms) as requested

    if (splashOverlay && lottieContainer && typeof lottie !== 'undefined') {
        // Ensure the overlay is visible initially (in case CSS hides it)
        splashOverlay.style.display = 'flex'; 
        splashOverlay.style.opacity = '1';

        // 1. Load the Lottie Animation
        lottie.loadAnimation({
            container: lottieContainer, 
            renderer: 'svg', 
            loop: false, 
            autoplay: true, 
            // Path must match where you placed splash animatioin.json
            path: LOTTIE_SPLASH_PATH 
        });

        // 2. Hide the Splash Screen after 1 second
        setTimeout(() => {
            // Start fade-out effect (using CSS transition: 0.5s)
            splashOverlay.style.opacity = '0'; 
            
            // Remove element from DOM flow after transition completes (0.5s fade duration)
            setTimeout(() => {
                splashOverlay.style.display = 'none';
            }, 500); 
        }, SPLASH_DURATION_MS);
    }
    // --- END: NEW LOTTIE SPLASH SCREEN LOGIC ---


    const yearElement = document.getElementById('current-year');
    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
    
    // Initialize with Home page visible
    showPage('home'); 
});