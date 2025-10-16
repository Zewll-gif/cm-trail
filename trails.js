// trails.js - สำหรับหน้า trails.html
const q = document.getElementById('q');
const diff = document.getElementById('diff');
const cards = document.getElementById('cards');
const emptyState = document.getElementById('empty-state');

let trails = [];

// Load trails data
fetch('data/trails.json')
  .then(r => r.json())
  .then(d => {
    trails = d.trails || [];
    console.log('✅ โหลดเส้นทางสำเร็จ:', trails.length);
    render(trails);
  })
  .catch(err => {
    console.error('❌ โหลดเส้นทางไม่สำเร็จ:', err);
    showError();
  });

// Event listeners
[q, diff].forEach(el => el.addEventListener('input', filter));

function filter() {
  const term = (q.value || '').toLowerCase();
  const diffv = diff.value;

  const f = trails.filter(t => {
    const okName = (t.name_th || '').toLowerCase().includes(term) ||
      (t.name_en || '').toLowerCase().includes(term);
    const okDiff = diffv === 'all' || t.difficulty === diffv;
    return okName && okDiff;
  });

  render(f);
}

function render(list) {
  cards.innerHTML = '';

  if (list.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  list.forEach((t, index) => {
    const badgeClass = t.difficulty === 'hard' ? 'badge-hard' :
      t.difficulty === 'moderate' ? 'badge-moderate' : 'badge-easy';

    const badgeText = t.difficulty === 'hard' ? 'ยาก' :
      t.difficulty === 'moderate' ? 'ปานกลาง' : 'ง่าย';

    const el = document.createElement('article');
    el.className = 'trail-card';

    el.innerHTML = `
            <div class="trail-img">
                <img src="${t.cover}" alt="${t.name_th}" onerror="this.src='https://images.unsplash.com/photo-1544551763-46a013bb70d5?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80'">
                <div class="trail-badge ${badgeClass}">${badgeText}</div>
            </div>
            <div class="trail-content">
                <h3 class="trail-title">${t.name_th || t.name_en}</h3>
                <p class="trail-distance">
                    <i class="fas fa-route"></i>
                    ${(t.distance_km || 0).toFixed(1)} กม.
                </p>
                <div class="trail-actions">
                    <a href="route.html?id=${t.id}" class="btn btn-primary">
                        <i class="fas fa-map-marked-alt"></i>
                        ดูแผนที่
                    </a>
                    <a href="route.html?all=1" class="btn btn-secondary">
                        <i class="fas fa-mountain"></i>
                        แผนที่รวม
                    </a>
                </div>
            </div>
        `;

    cards.appendChild(el);

    // Add animation
    setTimeout(() => {
      el.classList.add('fade-in');
    }, index * 100);
  });
}

function showError() {
  cards.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">
                <i class="fas fa-exclamation-triangle"></i>
            </div>
            <h3>ไม่สามารถโหลดข้อมูลได้</h3>
            <p>กรุณาลองใหม่อีกครั้ง</p>
        </div>
    `;
}