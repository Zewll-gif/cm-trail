// review-system.js - ระบบรีวิวแบบง่ายๆ เก็บเป็นไฟล์ JSON
class ReviewSystem {
    constructor() {
        this.reviews = [];
        this.loadReviews();
    }

    // โหลดรีวิวจากไฟล์ JSON
    async loadReviews() {
        try {
            const response = await fetch('data/reviews.json');
            const data = await response.json();
            this.reviews = data.reviews || [];
            console.log('✅ โหลดรีวิวสำเร็จ:', this.reviews.length, 'รายการ');
        } catch (error) {
            console.error('❌ ไม่สามารถโหลดรีวิวได้:', error);
            this.reviews = [];
        }
    }

    // บันทึกรีวิวใหม่
    async addReview(trailId, name, text, rating) {
        const newReview = {
            id: Date.now(),
            trail_id: trailId,
            name: name || 'นักเดินป่า',
            text: text,
            rating: rating,
            date: new Date().toLocaleDateString('th-TH')
        };

        this.reviews.push(newReview);
        this.showDownloadButton();

        return newReview;
    }

    // ดึงรีวิวตาม trail_id
    getReviewsByTrail(trailId) {
        return this.reviews
            .filter(review => review.trail_id === trailId)
            .sort((a, b) => b.id - a.id);
    }

    // คำนวณคะแนนเฉลี่ย
    getAverageRating(trailId) {
        const trailReviews = this.getReviewsByTrail(trailId);
        if (trailReviews.length === 0) return '0.0';

        const total = trailReviews.reduce((sum, review) => sum + review.rating, 0);
        return (total / trailReviews.length).toFixed(1);
    }

    // แสดงปุ่มดาวน์โหลด
    showDownloadButton() {
        let downloadBtn = document.getElementById('downloadReviewsBtn');

        if (!downloadBtn) {
            downloadBtn = document.createElement('button');
            downloadBtn.id = 'downloadReviewsBtn';
            downloadBtn.innerHTML = '💾 ดาวน์โหลดรีวิว';
            downloadBtn.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                background: #2b8cbe;
                color: white;
                border: none;
                padding: 12px 16px;
                border-radius: 8px;
                cursor: pointer;
                font-family: inherit;
                font-weight: 600;
                z-index: 1000;
                box-shadow: 0 4px 12px rgba(43, 140, 190, 0.3);
                transition: all 0.3s ease;
            `;
            downloadBtn.onmouseenter = () => {
                downloadBtn.style.transform = 'translateY(-2px)';
                downloadBtn.style.boxShadow = '0 6px 20px rgba(43, 140, 190, 0.4)';
            };
            downloadBtn.onmouseleave = () => {
                downloadBtn.style.transform = 'translateY(0)';
                downloadBtn.style.boxShadow = '0 4px 12px rgba(43, 140, 190, 0.3)';
            };
            downloadBtn.onclick = () => this.downloadReviews();
            document.body.appendChild(downloadBtn);
        }
    }

    // ดาวน์โหลดไฟล์รีวิว
    downloadReviews() {
        const data = {
            reviews: this.reviews,
            exported_at: new Date().toLocaleString('th-TH'),
            total_reviews: this.reviews.length,
            note: 'สามารถนำไฟล์นี้ไปเปิดกับโปรแกรมอ่าน JSON ได้'
        };

        const dataStr = JSON.stringify(data, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `cmtrail_reviews_${new Date().getTime()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        alert(`📥 ดาวน์โหลดสำเร็จ!\nมีรีวิวทั้งหมด ${this.reviews.length} รายการ`);
    }

    // สร้าง HTML สำหรับแสดงรีวิว
    renderReviews(trailId) {
        const reviews = this.getReviewsByTrail(trailId);

        if (reviews.length === 0) {
            return `
                <div style="
                    text-align: center; 
                    padding: 40px 20px; 
                    color: #666;
                    background: #f8f9fa;
                    border-radius: 8px;
                    border: 2px dashed #ddd;
                ">
                    <div style="font-size: 3rem; margin-bottom: 1rem;">📝</div>
                    <h3 style="color: #444; margin-bottom: 0.5rem;">ยังไม่มีรีวิว</h3>
                    <p>เป็นคนแรกที่รีวิวเส้นทางนี้!</p>
                </div>
            `;
        }

        let html = '';
        reviews.forEach(review => {
            const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
            html += `
                <div class="review-item" style="
                    background: white;
                    padding: 16px;
                    margin-bottom: 12px;
                    border-radius: 8px;
                    border-left: 4px solid #2b8cbe;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                ">
                    <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
                        <strong style="color: #2b8cbe;">${review.name}</strong>
                        <small style="color: #888; font-size: 0.85rem;">${review.date}</small>
                    </div>
                    <div style="color: #ffb400; font-size: 1.1rem; margin-bottom: 8px;">${stars}</div>
                    <div style="color: #333; line-height: 1.5;">${review.text}</div>
                </div>
            `;
        });

        return html;
    }
}

// สร้าง instance ใหม่
const reviewSystem = new ReviewSystem();