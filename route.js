// ================== CONFIG ==================
const params = new URLSearchParams(location.search);
const SHOW_ALL = params.get('all') === '1';
const ROUTE_ID = params.get('id');

const MAPTILER_STYLE = 'https://api.maptiler.com/maps/landscape/style.json?key=QcH5sAeCUv5rMXKrnJms';
const NSO_WMS = 'https://wms.nso.go.th/geoserver/NSOWMS/wms';

// ================== INIT MAP ==================
console.log('🗺️ กำลังโหลดแผนที่...');

if (typeof L === 'undefined') {
    console.error('❌ Leaflet โหลดไม่สำเร็จ!');
    document.getElementById('meta').innerHTML = '<p style="color: red; padding: 20px; text-align: center;">⚠️ ไม่สามารถโหลดแผนที่ได้</p>';
} else {
    console.log('✅ Leaflet โหลดสำเร็จ');
}

const map = L.map('map', {
    center: [18.79, 98.98],
    zoom: 10,
    zoomControl: true
});

L.control.zoom({ position: 'topright' }).addTo(map);

// ================== BASEMAPS ==================
const basemapOSM = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
});

const basemapTopo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenTopoMap'
});

const basemapSatellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: '© Esri, Maxar, Earthstar Geographics',
    maxZoom: 19
});

const basemapEsriTopo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
    attribution: '© Esri',
    maxZoom: 19
});

const basemapEsriStreet = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    attribution: '© Esri',
    maxZoom: 19
});

const basemapThai = L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
});

let basemapMapTiler = null;

function getMapTiler() {
    if (typeof L.maplibreGL !== 'function') {
        console.warn('⚠️ MapLibre ไม่พร้อมใช้งาน');
        return null;
    }
    if (!basemapMapTiler) {
        try {
            basemapMapTiler = L.maplibreGL({
                style: MAPTILER_STYLE,
                interactive: false
            });
        } catch (error) {
            console.error('❌ สร้าง MapTiler ไม่ได้:', error);
            return null;
        }
    }
    return basemapMapTiler;
}

function clearBasemap() {
    [basemapOSM, basemapTopo, basemapSatellite, basemapEsriTopo, basemapEsriStreet, basemapThai, basemapMapTiler]
        .forEach(layer => {
            if (layer && map.hasLayer(layer)) map.removeLayer(layer);
        });
}

function setBasemap(name) {
    console.log('🔄 เปลี่ยนแผนที่พื้นหลังเป็น:', name);
    clearBasemap();

    switch (name) {
        case 'satellite':
            basemapSatellite.addTo(map); break;
        case 'esritopo':
            basemapEsriTopo.addTo(map); break;
        case 'esristreet':
            basemapEsriStreet.addTo(map); break;
        case 'thai':
            basemapThai.addTo(map); break;
        case 'terrain':
            basemapTopo.addTo(map); break;
        case 'maptiler':
            const gl = getMapTiler();
            (gl ? gl : basemapOSM).addTo(map); break;
        default:
            basemapOSM.addTo(map); break;
    }
}

// เริ่มต้นด้วยภาพดาวเทียม
setBasemap('satellite');

// Event listener สำหรับเปลี่ยนแผนที่
const basemapSelect = document.getElementById('basemap');
if (basemapSelect) {
    basemapSelect.addEventListener('change', e => setBasemap(e.target.value));
}

// ================== WMS LAYER ==================
const wmsLayer = L.tileLayer.wms(NSO_WMS, {
    layers: 'NSOWMS:province',
    format: 'image/png',
    transparent: true,
    opacity: 0.6
});

const wmsToggle = document.getElementById('wmsToggle');
if (wmsToggle) {
    wmsToggle.addEventListener('change', e => {
        if (e.target.checked) {
            wmsLayer.addTo(map);
        } else {
            map.removeLayer(wmsLayer);
        }
    });
}

// ================== LOAD TRAILS & POINTS ==================
const trailsGroup = L.layerGroup().addTo(map);
const pointsGroup = L.layerGroup().addTo(map);
let currentTrailGeoJSON = null;

console.log('🔍 พารามิเตอร์ URL:', { SHOW_ALL, ROUTE_ID });

// ฟังก์ชันสร้าง icon จุดเดินป่า
function createPointIcon(type, color) {
    const icons = {
        'summit': '🏔️',
        'waterfall': '🌊',
        'temple': '🛕',
        'nature_trail': '🥾',
        'canyon': '🏞️',
        'trail': '🟢',
        'default': '📍'
    };

    return L.divIcon({
        className: 'point-marker',
        html: `<div style="
            background: ${color}; 
            color: white; 
            border-radius: 50%; 
            width: 32px; 
            height: 32px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            font-size: 16px;
            border: 3px solid white;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        ">${icons[type] || icons['default']}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
    });
}

// โหลดจุดเดินป่า
function loadHikingPoints() {
    return fetch('data/points.json')
        .then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status} loading points.json`);
            return r.json();
        })
        .then(data => {
            const points = data.points || [];
            console.log('✅ โหลดจุดเดินป่าสำเร็จ:', points.length, 'จุด');
            renderPoints(points);
            return points;
        })
        .catch(err => {
            console.error('❌ โหลดจุดเดินป่าไม่สำเร็จ:', err);
            return [];
        });
}

// วาดจุดบนแผนที่
function renderPoints(points) {
    pointsGroup.clearLayers();

    points.forEach(point => {
        if (point.coordinates && point.coordinates.lat && point.coordinates.lng) {
            const marker = L.marker(
                [point.coordinates.lat, point.coordinates.lng],
                {
                    icon: createPointIcon(point.icon, point.color || '#e34a33')
                }
            ).bindPopup(`
                <div class="point-popup">
                    <h4>${point.name}</h4>
                    <p><strong>อุทยาน:</strong> ${point.park || 'ไม่ระบุ'}</p>
                    <p><strong>ที่ตั้ง:</strong> ${point.location || 'ไม่ระบุ'}</p>
                    ${point.distance_km ? `<p><strong>ระยะทาง:</strong> ${point.distance_km} กม.</p>` : ''}
                    ${point.elevation_m ? `<p><strong>ความสูง:</strong> ${point.elevation_m} ม.</p>` : ''}
                    <p><strong>ประเภท:</strong> ${getPointTypeText(point.type)}</p>
                </div>
            `);

            pointsGroup.addLayer(marker);
        }
    });
}

function getPointTypeText(type) {
    const typeMap = {
        'summit': 'ยอดเขา',
        'waterfall': 'น้ำตก',
        'temple': 'วัด',
        'nature_trail': 'เส้นทางธรรมชาติ',
        'canyon': 'ออบ/ช่องเขา',
        'trail': 'เส้นทางเดินป่า',
        'default': 'จุดเดินป่า'
    };
    return typeMap[type] || typeMap['default'];
}

// โหลดเส้นทาง
function loadTrails() {
    return fetch('data/trails.json')
        .then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status} loading trails.json`);
            return r.json();
        })
        .then(data => {
            const trails = data.trails || [];
            console.log('✅ โหลดเส้นทางสำเร็จ:', trails.length, 'เส้นทาง');

            // โหลดจุดเดินป่าพร้อมกัน
            loadHikingPoints();

            if (SHOW_ALL) {
                console.log('🔄 แสดงแผนที่รวมทั้งหมด');
                renderAll(trails);
                fillMetaAll(trails);
            } else if (ROUTE_ID) {
                console.log('🔍 ค้นหาเส้นทาง ID:', ROUTE_ID);
                const t = trails.find(x => x.id === ROUTE_ID);
                console.log('✅ พบเส้นทาง:', t);

                if (!t) {
                    document.getElementById('meta').innerHTML = `
                        <div style="padding: 20px; text-align: center;">
                            <h3>❌ ไม่พบเส้นทาง</h3>
                            <p>ไม่พบเส้นทางด้วย ID: <strong>${ROUTE_ID}</strong></p>
                            <a href="route.html?all=1" class="btn-primary" style="display: inline-block; margin-top: 10px;">ดูแผนที่รวมทั้งหมด</a>
                        </div>
                    `;
                    return;
                }
                renderOne(t);
            } else {
                document.getElementById('meta').innerHTML = `
                    <div style="padding: 20px; text-align: center;">
                        <h3>🗺️ ยินดีต้อนรับสู่ CM Trail</h3>
                        <p>เลือกเส้นทางจากรายการหรือดูแผนที่รวมทั้งหมด</p>
                        <a href="route.html?all=1" class="btn-primary" style="display: inline-block; margin: 10px;">ดูแผนที่รวมทั้งหมด</a>
                        <a href="index.html" class="btn-secondary" style="display: inline-block; margin: 10px;">กลับไปหน้าหลัก</a>
                    </div>
                `;
            }
        })
        .catch(err => {
            console.error('❌ โหลดเส้นทางไม่สำเร็จ:', err);
            document.getElementById('meta').innerHTML = `
                <div style="padding: 20px; text-align: center;">
                    <h3>⚠️ เกิดข้อผิดพลาด</h3>
                    <p>ไม่สามารถโหลดข้อมูลเส้นทางได้</p>
                    <a href="index.html" class="btn-primary" style="display: inline-block; margin-top: 10px;">กลับไปหน้าหลัก</a>
                </div>
            `;
        });
}

// วาดแผนที่รวมทั้งหมด
function renderAll(list) {
    console.log('🔄 วาดเส้นทางทั้งหมด:', list.length, 'เส้นทาง');
    trailsGroup.clearLayers();

    if (list.length === 0) {
        document.getElementById('meta').innerHTML = '<p style="padding: 20px; text-align: center;">ไม่มีข้อมูลเส้นทาง</p>';
        return;
    }

    const layers = [];
    const jobs = list.map((t, index) => {
        return fetch(t.geojson)
            .then(r => {
                if (!r.ok) throw new Error(`HTTP ${r.status} for ${t.geojson}`);
                return r.json();
            })
            .then(gj => {
                const layer = L.geoJSON(gj, {
                    style: {
                        color: getRandomColor(index),
                        weight: 4,
                        opacity: 0.8
                    }
                }).bindPopup(`
                    <div class="popup-content">
                        <h4>${t.name_th || t.name_en}</h4>
                        <p>ระยะทาง: ${(t.distance_km || 0).toFixed(1)} กม.</p>
                        <p>ความยาก: ${getDifficultyText(t.difficulty)}</p>
                        <p>⭐ คะแนน: ${reviewSystem.getAverageRating(t.id)}/5</p>
                        <a href="route.html?id=${t.id}" class="btn-primary" style="display: block; text-align: center; margin-top: 8px;">
                            ดูรายละเอียดเส้นทาง
                        </a>
                    </div>
                `);
                trailsGroup.addLayer(layer);
                layers.push(layer);
            })
            .catch(err => {
                console.error(`❌ โหลด ${t.geojson} ไม่สำเร็จ:`, err);
                const marker = L.marker([18.79 + (index * 0.01), 98.98 + (index * 0.01)])
                    .bindPopup(`
                        <div class="popup-content">
                            <h4>${t.name_th || t.name_en}</h4>
                            <p style="color: red;">⚠️ ไม่สามารถโหลดข้อมูลเส้นทางได้</p>
                            <a href="route.html?id=${t.id}" class="btn-primary" style="display: block; text-align: center; margin-top: 8px;">
                                ดูรายละเอียด
                            </a>
                        </div>
                    `);
                trailsGroup.addLayer(marker);
                layers.push(marker);
            });
    });

    Promise.allSettled(jobs).then(() => {
        console.log('✅ โหลดเส้นทางเสร็จสิ้น');
        if (layers.length > 0) {
            const g = L.featureGroup(layers);
            map.fitBounds(g.getBounds(), { padding: [30, 30] });
        }
    });
}

// วาดเส้นทางเดียว
function renderOne(t) {
    console.log('🔄 วาดเส้นทางเดียว:', t.name_th);

    fetch(t.geojson)
        .then(r => {
            if (!r.ok) throw new Error(`HTTP ${r.status} for ${t.geojson}`);
            return r.json();
        })
        .then(gj => {
            currentTrailGeoJSON = gj;

            trailsGroup.clearLayers();

            const layer = L.geoJSON(gj, {
                style: {
                    color: '#2b8cbe',
                    weight: 6,
                    opacity: 0.9
                }
            }).addTo(map);

            trailsGroup.addLayer(layer);

            map.fitBounds(layer.getBounds(), { padding: [50, 50] });
            console.log('✅ ปรับแผนที่ให้เหมาะกับเส้นทาง');

            let km = t.distance_km || 0;
            try {
                if (typeof turf !== 'undefined') {
                    km = turf.length(gj, { units: 'kilometers' });
                }
            } catch (e) {
                console.error('❌ คำนวณระยะทางไม่สำเร็จ:', e);
            }

            buildMetaTrail(t, km);
        })
        .catch(err => {
            console.error('❌ โหลดเส้นทางไม่สำเร็จ:', err);
            document.getElementById('meta').innerHTML = `
                <div style="padding: 20px;">
                    <h2>${t.name_th || t.name_en}</h2>
                    <p style="color: red;">❌ ไม่สามารถโหลดข้อมูลเส้นทางได้</p>
                    <p>ไฟล์: ${t.geojson}</p>
                    <a href="route.html?all=1" class="btn-primary" style="display: inline-block; margin-top: 10px;">ดูแผนที่รวมทั้งหมด</a>
                </div>
            `;
        });
}

// ================== HELPER FUNCTIONS ==================
function getRandomColor(index) {
    const colors = ['#2b8cbe', '#e6550d', '#31a354', '#756bb1', '#fd8d3c', '#8c6d31', '#bd9e39', '#e7ba52'];
    return colors[index % colors.length];
}

function getDifficultyText(difficulty) {
    const diffMap = {
        'easy': 'ง่าย',
        'moderate': 'ปานกลาง',
        'hard': 'ยาก'
    };
    return diffMap[difficulty] || 'ไม่ระบุ';
}

// ================== META / REVIEW ==================
function fillMetaAll(list) {
    const box = document.getElementById('meta');
    box.innerHTML = `
        <div style="padding: 20px;">
            <h3>🗺️ แผนที่รวมเส้นทางเดินป่า</h3>
            <p style="color: #666; margin-bottom: 16px;">มีเส้นทาง ${list.length} เส้นทาง และจุดเดินป่าที่น่าสนใจ</p>
            <p style="color: #666; margin-bottom: 20px;">
                <span style="color:#2b8cbe">▬</span> เส้นทางเดินป่า · 
                <span style="color:#e34a33">📍</span> จุดเดินป่า
            </p>
            
            <div style="margin: 16px 0; padding: 12px; background: #f8f9fa; border-radius: 8px;">
                <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; margin-bottom: 8px;">
                    <input type="checkbox" id="toggleTrails" checked> แสดงเส้นทาง
                </label>
                <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                    <input type="checkbox" id="togglePoints" checked> แสดงจุดเดินป่า
                </label>
            </div>
            
            <div style="margin-top: 20px;">
                <h4 style="margin: 0 0 12px;">เส้นทางเดินป่า</h4>
                <div style="max-height: 400px; overflow-y: auto;">
                    ${list.map(t => `
                        <div style="margin-bottom: 8px;">
                            <a href="route.html?id=${t.id}" style="
                                display: block; 
                                padding: 12px; 
                                background: white; 
                                border-radius: 6px; 
                                text-decoration: none; 
                                color: #333;
                                border: 1px solid #e0e0e0;
                                transition: all 0.3s ease;
                            " 
                            onmouseover="this.style.borderColor='#2b8cbe'; this.style.transform='translateX(4px)'"
                            onmouseout="this.style.borderColor='#e0e0e0'; this.style.transform='translateX(0)'">
                                <strong>${t.name_th || t.name_en}</strong>
                                <span style="float: right; color: #666; font-size: 0.9em;">
                                    ${(t.distance_km || 0).toFixed(1)} กม. · 
                                    ${getDifficultyText(t.difficulty)} ·
                                    ⭐ ${reviewSystem.getAverageRating(t.id)}/5
                                </span>
                            </a>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
                <a href="index.html" style="color: #2b8cbe; text-decoration: none;">← กลับไปหน้าหลัก</a>
            </div>
        </div>
    `;

    // Toggle controls
    document.getElementById('toggleTrails').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(trailsGroup);
        } else {
            map.removeLayer(trailsGroup);
        }
    });

    document.getElementById('togglePoints').addEventListener('change', function (e) {
        if (e.target.checked) {
            map.addLayer(pointsGroup);
        } else {
            map.removeLayer(pointsGroup);
        }
    });
}

// ฟังก์ชันสร้างหน้าเส้นทางเดียว (มีระบบรีวิว)
function buildMetaTrail(t, lengthKm) {
    const box = document.getElementById('meta');
    const finalDistance = (t.distance_km || lengthKm || 0).toFixed(1);
    const averageRating = reviewSystem.getAverageRating(t.id);

    box.innerHTML = `
        <div style="padding: 20px;">
            <img src="${t.cover}" 
                 style="width:100%;height:160px;object-fit:cover;border-radius:12px;margin-bottom:16px" 
                 alt="${t.name_th}"
                 onerror="this.src='https://via.placeholder.com/400x200/2b8cbe/ffffff?text=CM+Trail'">
            
            <h2 style="margin:0 0 8px; color: #2b8cbe;">${t.name_th || t.name_en}</h2>
            <p style="margin:0 0 16px; color: #666;">
                📏 ${finalDistance} กม. · 
                🏔️ ${getDifficultyText(t.difficulty)} · 
                ⭐ ${averageRating}/5
            </p>

            <div style="margin: 16px 0;">
                <button class="btn-secondary" id="near1km" style="margin-right: 8px;">
                    🎯 วาดรัศมี 1 กม. รอบตัวฉัน
                </button>
            </div>
            <div id="meInfo" style="margin:8px 0 16px; color: #666; font-size: 14px;"></div>

            <!-- ฟอร์มรีวิว -->
            <div style="background: #f8f9fa; padding: 20px; border-radius: 12px; margin: 20px 0;">
                <h3 style="margin:0 0 12px; color: #2b8cbe;">⭐ ให้คะแนนเส้นทางนี้</h3>
                <div id="stars" style="margin-bottom: 12px;"></div>
                <input id="revName" 
                       placeholder="ชื่อของคุณ (ไม่บังคับ)" 
                       style="width:100%; padding: 12px; margin:8px 0; border: 1px solid #ddd; border-radius: 6px; font-family: inherit;">
                <textarea id="revText" 
                          placeholder="เล่าประสบการณ์ เช่น สภาพเส้นทาง น้ำ จุดชมวิว ฯลฯ"
                          style="width:100%; min-height:100px; padding: 12px; border: 1px solid #ddd; border-radius: 6px; font-family: inherit; resize:vertical"></textarea>
                <button id="revSubmit" class="btn-primary" style="margin-top:12px; width: 100%; padding: 12px;">
                    📤 ส่งรีวิว
                </button>
            </div>
            
            <!-- แสดงรีวิว -->
            <div style="margin-top:24px">
                <h3 style="margin:0 0 12px; color: #2b8cbe;">💬 รีวิวล่าสุด</h3>
                <div id="revList">
                    ${reviewSystem.renderReviews(t.id)}
                </div>
            </div>
            
            <div style="margin-top:20px; padding-top:16px; border-top:1px solid #e0e0e0;">
                <a href="route.html?all=1" style="color: #2b8cbe; text-decoration: none;">← ดูแผนที่รวมทั้งหมด</a>
            </div>
        </div>
    `;

    // ดาวรีวิว
    const starsEl = document.getElementById('stars');
    let rating = 0;

    // สร้างดาว
    for (let i = 1; i <= 5; i++) {
        const s = document.createElement('span');
        s.textContent = '★';
        s.className = 'star';
        s.style.cssText = 'cursor:pointer; font-size:24px; margin-right:4px; color:#ddd; transition:color 0.2s;';
        s.onclick = () => {
            rating = i;
            updateStars();
        };
        starsEl.appendChild(s);
    }

    function updateStars() {
        starsEl.querySelectorAll('.star').forEach((el, idx) => {
            el.style.color = idx < rating ? '#ffb400' : '#ddd';
        });
    }

    // ส่งรีวิว
    document.getElementById('revSubmit').onclick = async () => {
        const name = document.getElementById('revName').value.trim();
        const text = document.getElementById('revText').value.trim();

        if (!rating) {
            alert('⚠️ กรุณาให้คะแนน 1–5 ดาวก่อนส่งรีวิว');
            return;
        }
        if (!text) {
            alert('⚠️ กรุณาเขียนรีวิวสั้น ๆ');
            return;
        }

        // ใช้ระบบรีวิวใหม่
        await reviewSystem.addReview(t.id, name, text, rating);

        // อัพเดทการแสดงผล
        document.getElementById('revList').innerHTML = reviewSystem.renderReviews(t.id);

        // รีเซ็ตฟอร์ม
        document.getElementById('revName').value = '';
        document.getElementById('revText').value = '';
        rating = 0;
        updateStars();

        alert('✅ ขอบคุณสำหรับรีวิว!\nสามารถดาวน์โหลดไฟล์รีวิวได้ที่ปุ่มมุมล่างขวา');
    };

    updateStars();

    // ปุ่มรัศมี 1 กม.
    let ringLayer = null;
    document.getElementById('near1km').onclick = () => {
        if (!lastPos) {
            alert('📍 กรุณากดปุ่ม "ตำแหน่งของฉัน" ก่อน');
            return;
        }

        if (ringLayer) {
            map.removeLayer(ringLayer);
            ringLayer = null;
        }

        try {
            const pt = turf.point([lastPos.lng, lastPos.lat]);
            const buf = turf.buffer(pt, 1, { units: 'kilometers' });
            ringLayer = L.geoJSON(buf, {
                style: {
                    color: '#e6550d',
                    weight: 2,
                    fillOpacity: 0.1,
                    fillColor: '#e6550d'
                }
            }).addTo(map);

            map.fitBounds(ringLayer.getBounds(), { padding: [20, 20] });

            if (currentTrailGeoJSON) {
                const nearest = turf.nearestPointOnLine(currentTrailGeoJSON, pt, { units: 'kilometers' });
                const distKm = nearest.properties.dist || 0;
                document.getElementById('meInfo').innerHTML =
                    `📍 คุณอยู่ห่างจากเส้นทางประมาณ <strong>${distKm.toFixed(2)} กม.</strong> (วาดรัศมี 1 กม. รอบตัวคุณแล้ว)`;
            } else {
                document.getElementById('meInfo').innerHTML =
                    `📍 วาดรัศมี 1 กม. รอบตำแหน่งคุณแล้ว`;
            }
        } catch (error) {
            console.error('❌ วาดรัศมีไม่สำเร็จ:', error);
            alert('⚠️ เกิดข้อผิดพลาดในการวาดรัศมี');
        }
    };
}

// ================== GEOLOCATION ==================
let meMarker = null, meCircle = null, lastPos = null;

const locateBtn = document.getElementById('locate');
if (locateBtn) {
    locateBtn.addEventListener('click', () => {
        console.log('📍 กำลังค้นหาตำแหน่ง...');
        map.locate({
            setView: true,
            maxZoom: 16,
            watch: false,
            enableHighAccuracy: true,
            timeout: 10000
        });
    });
}

map.on('locationfound', e => {
    console.log('✅ พบตำแหน่ง:', e.latlng);
    lastPos = e.latlng;

    if (!meMarker) {
        meMarker = L.marker(e.latlng, {
            title: 'คุณอยู่ที่นี่',
            icon: L.divIcon({
                className: 'current-location-marker',
                html: '📍',
                iconSize: [24, 24]
            })
        }).addTo(map);

        meCircle = L.circle(e.latlng, {
            radius: e.accuracy,
            color: '#31a354',
            fillColor: '#31a354',
            fillOpacity: 0.2,
            weight: 2
        }).addTo(map);
    } else {
        meMarker.setLatLng(e.latlng);
        meCircle.setLatLng(e.latlng);
    }
});

map.on('locationerror', e => {
    console.error('❌ ไม่สามารถระบุตำแหน่งได้:', e.message);
    alert('❌ ไม่สามารถระบุตำแหน่งได้: ' + e.message);
});

// ================== INITIALIZE ==================
// โหลด trails เมื่อหน้าเว็บโหลดเสร็จ
document.addEventListener('DOMContentLoaded', function () {
    console.log('🚀 เริ่มโหลดข้อมูล...');
    loadTrails();
});

// Fallback ถ้า DOMContentLoaded เกิดไปแล้ว
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadTrails);
} else {
    loadTrails();
}