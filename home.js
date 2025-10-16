// home.js - สำหรับหน้า index.html
console.log('🏠 CM Trail - หน้าหลักโหลดแล้ว');

document.addEventListener('DOMContentLoaded', function () {
    // Add animations to cards
    const cards = document.querySelectorAll('.nav-card');
    cards.forEach((card, index) => {
        setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 100);
    });

    console.log('✅ หน้าหลักพร้อมใช้งาน');
});