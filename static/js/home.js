// Slideshow Variables
let slideIndex = 0;
let slides = [];
let slideInterval;
const slideDuration = 5000; // 5 seconds

// Slideshow Functions
function showSlide(n) {
    if (!slides || slides.length === 0) return;
    
    // Wrap around the slides
    if (n >= slides.length) { slideIndex = 0 }
    else if (n < 0) { slideIndex = slides.length - 1 }
    else { slideIndex = n; }
    
    slides.forEach((slide, index) => {
        if (index === slideIndex) {
            slide.classList.add('active');
        } else {
            slide.classList.remove('active');
        }
    });
}

function changeSlide(n) {
    // Stop auto-cycling momentarily on manual change
    clearInterval(slideInterval);
    showSlide(slideIndex + n);
    startSlideshow(); // Restart timer
}

function startSlideshow() {
    slideInterval = setInterval(() => {
        showSlide(slideIndex + 1);
    }, slideDuration);
}


// JS for Particle Animation on Home Page
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('particle-container');
    if (!container) return; // Only run on home page

    const numParticles = 40; 
    
    for (let i = 0; i < numParticles; i++) {
        const particle = document.createElement('div');
        particle.classList.add('particle');
        
        const size = Math.random() * 4 + 4; 
        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;
        
        const x = `${Math.random() * 100}vw`;

        particle.style.setProperty('--x', x);
        particle.style.animationDuration = `${Math.random() * 20 + 15}s`; 
        particle.style.animationDelay = `-${Math.random() * 20}s`; 
        
        container.appendChild(particle);
    }
    
    // Initialize Slideshow after particles are set up
    slides = document.querySelectorAll('#slider-container .slide');
    if (slides.length > 0) {
        showSlide(slideIndex);
        startSlideshow();
    }
});