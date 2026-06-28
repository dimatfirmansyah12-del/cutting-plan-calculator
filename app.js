/**
 * Main Application Logic for CutOptima
 */

// Application starts in a clean empty state by default for production use.

// Global states for exports
let lastResult1D = null;
let lastResult2D = null;
let lastInput1D = null;
let lastInput2D = null;

// Tab Navigation Switching
function switchTab(mode) {
    const nav2D = document.getElementById('nav2D');
    const nav1D = document.getElementById('nav1D');
    const panel2D = document.getElementById('panel2D');
    const panel1D = document.getElementById('panel1D');

    if (mode === '2d') {
        nav2D.classList.add('active');
        nav1D.classList.remove('active');
        panel2D.classList.add('active');
        panel1D.classList.remove('active');
    } else {
        nav2D.classList.remove('active');
        nav1D.classList.add('active');
        panel2D.classList.remove('active');
        panel1D.classList.add('active');
    }
}

// Light / Dark Theme Switching
function toggleTheme() {
    const body = document.body;
    const themeIcon = document.getElementById('themeToggleIcon');
    const themeText = document.getElementById('themeToggleText');
    
    body.classList.toggle('light-mode');
    body.classList.toggle('dark-mode');

    const isLight = body.classList.contains('light-mode');

    if (isLight) {
        themeIcon.className = "fas fa-moon";
        themeText.innerText = "Mode Gelap";
    } else {
        themeIcon.className = "fas fa-sun";
        themeText.innerText = "Mode Terang";
    }

    // Emit event for Canvas redraws
    const event = new Event('theme-changed');
    window.dispatchEvent(event);
}

// Delete Row from Input Tables
function deleteRow(button) {
    const row = button.closest('tr');
    const tbody = row.parentNode;
    row.remove();
    
    // Ensure there is at least one row left
    if (tbody.children.length === 0) {
        if (tbody.id === 'tbody2D') {
            addRow2D();
        } else {
            addRow1D();
        }
    }
}

// Clear table, reset metrics, and clear visualizer (wipes the state clean)
function clearTable(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    tbody.innerHTML = '';
    
    if (tbodyId === 'tbody2D') {
        addRow2D(); // Insert one fresh empty row
        
        document.getElementById('sheetWidth').value = 2440;
        document.getElementById('sheetHeight').value = 1220;
        document.getElementById('kerf2D').value = 3;

        document.getElementById('statSheetsUsed').innerText = '0';
        document.getElementById('statEfficiency2D').innerText = '0.0%';
        document.getElementById('statCuts2D').innerText = '0';
        document.getElementById('statWasteArea').innerText = '0.000 m²';
        
        document.getElementById('visualizerContainer2D').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-layer-group"></i>
                <p>Belum ada data untuk divisualisasikan. Masukkan ukuran material dan klik Kalkulasi.</p>
            </div>
        `;
        document.getElementById('unfitAlert2D').style.display = "none";
    } else {
        addRow1D(); // Insert one fresh empty row

        document.getElementById('stockLength').value = 6000;
        document.getElementById('kerf1D').value = 3;

        document.getElementById('statBarsUsed').innerText = '0';
        document.getElementById('statEfficiency1D').innerText = '0.0%';
        document.getElementById('statCuts1D').innerText = '0';
        document.getElementById('statWasteLength').innerText = '0 mm';
        
        document.getElementById('visualizerContainer1D').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-cubes"></i>
                <p>Belum ada data untuk divisualisasikan. Masukkan ukuran material dan klik Kalkulasi.</p>
            </div>
        `;
        document.getElementById('unfitAlert1D').style.display = "none";
    }
}

// Add Row - 2D Plate Table
function addRow2D() {
    const tbody = document.getElementById('tbody2D');
    const rowCount = tbody.children.length + 1;
    const tr = document.createElement('tr');
    
    tr.innerHTML = `
        <td><input type="text" value="Potongan ${String.fromCharCode(65 + rowCount - 1)}" placeholder="Label"></td>
        <td><input type="number" placeholder="P (mm)" min="1"></td>
        <td><input type="number" placeholder="L (mm)" min="1"></td>
        <td><input type="number" value="1" min="1"></td>
        <td style="text-align: center;"><input type="checkbox" checked></td>
        <td>
            <button class="btn-delete-row" onclick="deleteRow(this)"><i class="fas fa-trash-alt"></i></button>
        </td>
    `;
    tbody.appendChild(tr);
}

// Add Row - 1D Bar Table
function addRow1D() {
    const tbody = document.getElementById('tbody1D');
    const rowCount = tbody.children.length + 1;
    const tr = document.createElement('tr');
    
    tr.innerHTML = `
        <td><input type="text" value="Besi ${String.fromCharCode(65 + rowCount - 1)}" placeholder="Label"></td>
        <td><input type="number" placeholder="Panjang (mm)" min="1"></td>
        <td><input type="number" value="1" min="1"></td>
        <td>
            <button class="btn-delete-row" onclick="deleteRow(this)"><i class="fas fa-trash-alt"></i></button>
        </td>
    `;
    tbody.appendChild(tr);
}

// --- Calculators Execution ---

// 1D Calculate Trigger
function calculate1D() {
    const stockLength = parseFloat(document.getElementById('stockLength').value);
    const kerf = parseFloat(document.getElementById('kerf1D').value);
    
    if (isNaN(stockLength) || stockLength <= 0) {
        alert("Mohon masukkan panjang stock batang utama yang valid (lebih dari 0).");
        return;
    }

    const tbody = document.getElementById('tbody1D');
    const rows = tbody.querySelectorAll('tr');
    let items = [];
    
    let hasInvalidInputs = false;

    rows.forEach(row => {
        const inputs = row.querySelectorAll('input');
        const label = inputs[0].value.trim();
        const length = parseFloat(inputs[1].value);
        const qty = parseInt(inputs[2].value);

        if (!label || isNaN(length) || length <= 0 || isNaN(qty) || qty <= 0) {
            hasInvalidInputs = true;
            return;
        }

        items.push({
            label: label,
            length: length,
            quantity: qty
        });
    });

    if (items.length === 0) {
        alert("Mohon masukkan setidaknya satu item potongan dengan ukuran dan jumlah yang valid.");
        return;
    }

    if (hasInvalidInputs) {
        alert("Beberapa input dilewati karena format tidak valid (panjang dan jumlah harus positif).");
    }

    // Execute Algorithm
    const result = solve1DCutting(stockLength, kerf, items);

    // Save states for CSV exports
    lastResult1D = result;
    lastInput1D = { stockLength, kerf };

    // Update Dashboard Metrics
    document.getElementById('statBarsUsed').innerText = result.totalStockUsed;
    document.getElementById('statEfficiency1D').innerText = `${result.efficiency.toFixed(1)}%`;
    
    // Total placed pieces count
    let placedCount = 0;
    let totalWaste = 0;
    result.bins.forEach(bin => {
        placedCount += bin.items.length;
        totalWaste += bin.freeLength;
    });
    
    document.getElementById('statCuts1D').innerText = placedCount;
    document.getElementById('statWasteLength').innerText = `${totalWaste.toFixed(1)} mm`;



    // Render Unfit Items Panel if any
    const unfitPanel = document.getElementById('unfitAlert1D');
    if (result.unfitItems.length > 0) {
        unfitPanel.style.display = "block";
        
        // Group unfit items by original index to show a consolidated list
        const consolidatedUnfit = {};
        result.unfitItems.forEach(item => {
            if (!consolidatedUnfit[item.label]) {
                consolidatedUnfit[item.label] = { length: item.length, qty: 0 };
            }
            consolidatedUnfit[item.label].qty++;
        });

        let alertHTML = `
            <div class="unfit-warning-card">
                <i class="fas fa-exclamation-triangle"></i>
                <div class="unfit-warning-info">
                    <h4>Ada Potongan Terlalu Panjang!</h4>
                    <p>Item berikut memiliki ukuran melebihi panjang batang standard (${stockLength} mm) sehingga tidak dapat dipotong:</p>
                    <ul style="margin-left: 18px; margin-top: 6px; font-size: 0.75rem; color: var(--text-secondary);">
        `;
        for (const [label, data] of Object.entries(consolidatedUnfit)) {
            alertHTML += `<li><strong>${label}</strong>: ${data.length} mm (${data.qty} pcs)</li>`;
        }
        alertHTML += `
                    </ul>
                </div>
            </div>
        `;
        unfitPanel.innerHTML = alertHTML;
    } else {
        unfitPanel.style.display = "none";
    }

    // Draw Visualizations
    const container = document.getElementById('visualizerContainer1D');
    render1DVisualizer(result.bins, stockLength, kerf, container);
}

// 2D Calculate Trigger
function calculate2D() {
    const sheetW = parseFloat(document.getElementById('sheetWidth').value);
    const sheetH = parseFloat(document.getElementById('sheetHeight').value);
    const kerf = parseFloat(document.getElementById('kerf2D').value);

    if (isNaN(sheetW) || sheetW <= 0 || isNaN(sheetH) || sheetH <= 0) {
        alert("Mohon masukkan ukuran plat utama yang valid (Panjang dan Lebar harus lebih dari 0).");
        return;
    }

    const tbody = document.getElementById('tbody2D');
    const rows = tbody.querySelectorAll('tr');
    let items = [];
    
    let hasInvalidInputs = false;

    rows.forEach(row => {
        const inputs = row.querySelectorAll('input');
        const label = inputs[0].value.trim();
        const width = parseFloat(inputs[1].value);
        const height = parseFloat(inputs[2].value);
        const qty = parseInt(inputs[3].value);
        const allowRotation = inputs[4].checked;

        if (!label || isNaN(width) || width <= 0 || isNaN(height) || height <= 0 || isNaN(qty) || qty <= 0) {
            hasInvalidInputs = true;
            return;
        }

        items.push({
            label: label,
            width: width,
            height: height,
            quantity: qty,
            allowRotation: allowRotation
        });
    });

    if (items.length === 0) {
        alert("Mohon masukkan setidaknya satu potongan dengan ukuran dan jumlah yang valid.");
        return;
    }

    if (hasInvalidInputs) {
        alert("Beberapa input dilewati karena format tidak valid (dimensi dan jumlah harus positif).");
    }

    // Execute Nesting Algorithm
    const result = solve2DCutting(sheetW, sheetH, kerf, items);

    // Save states for CSV exports
    lastResult2D = result;
    lastInput2D = { sheetW, sheetH, kerf };

    // Update Dashboard Metrics
    document.getElementById('statSheetsUsed').innerText = result.totalSheetsUsed;
    document.getElementById('statEfficiency2D').innerText = `${result.efficiency.toFixed(1)}%`;
    
    let placedCount = 0;
    let totalWasteArea = 0; // mm2
    result.sheets.forEach(sheet => {
        placedCount += sheet.placedRects.length;
        const sheetArea = sheetW * sheetH;
        const sheetUsedArea = sheet.placedRects.reduce((sum, r) => sum + r.w * r.h, 0);
        totalWasteArea += (sheetArea - sheetUsedArea);
    });

    document.getElementById('statCuts2D').innerText = placedCount;
    // Convert mm² to m²: divided by 1.000.000
    const wasteM2 = totalWasteArea / 1000000;
    document.getElementById('statWasteArea').innerText = `${wasteM2.toFixed(3)} m²`;



    // Render Unfit Items Alert if any
    const unfitPanel = document.getElementById('unfitAlert2D');
    if (result.unfitItems.length > 0) {
        unfitPanel.style.display = "block";

        const consolidatedUnfit = {};
        result.unfitItems.forEach(item => {
            if (!consolidatedUnfit[item.label]) {
                consolidatedUnfit[item.label] = { w: item.w, h: item.h, qty: 0 };
            }
            consolidatedUnfit[item.label].qty++;
        });

        let alertHTML = `
            <div class="unfit-warning-card">
                <i class="fas fa-exclamation-triangle"></i>
                <div class="unfit-warning-info">
                    <h4>Ada Potongan Terlalu Besar!</h4>
                    <p>Potongan berikut melebihi ukuran plat standard (${sheetW} x ${sheetH} mm) bahkan setelah diputar:</p>
                    <ul style="margin-left: 18px; margin-top: 6px; font-size: 0.75rem; color: var(--text-secondary);">
        `;
        for (const [label, data] of Object.entries(consolidatedUnfit)) {
            alertHTML += `<li><strong>${label}</strong>: ${data.w} x ${data.h} mm (${data.qty} pcs)</li>`;
        }
        alertHTML += `
                    </ul>
                </div>
            </div>
        `;
        unfitPanel.innerHTML = alertHTML;
    } else {
        unfitPanel.style.display = "none";
    }

    // Draw Visualizations
    const container = document.getElementById('visualizerContainer2D');
    render2DVisualizer(result.sheets, sheetW, sheetH, kerf, container);
}

// --- Guided Onboarding Tour ---
const TOUR_STEPS_2D = [
    {
        selector: '#sheetWidth',
        title: 'Panjang Plat (W)',
        body: 'Masukkan panjang plat standar di sini (dalam mm). Contoh standar: 2440 mm.'
    },
    {
        selector: '#sheetHeight',
        title: 'Lebar Plat (H)',
        body: 'Masukkan lebar plat standar di sini (dalam mm). Contoh standar: 1220 mm.'
    },
    {
        selector: '#kerf2D',
        title: 'Lebar Potong Pisau (Kerf)',
        body: 'Masukkan ketebalan mata pisau pemotong. Ukuran sisa bahan akan terpotong sebesar lebar pisau ini secara otomatis.'
    },
    {
        selector: '#panel2D .items-table-container',
        title: 'Daftar Potongan Plat',
        body: 'Masukkan daftar ukuran potongan plat kecil yang ingin dihasilkan: Panjang (P), Lebar (L), Jumlah (Qty), dan aktifkan checkbox Rotasi jika potongan boleh diputar 90°.'
    },
    {
        selector: '#panel2D .btn-primary',
        title: 'Tombol Kalkulasi Plat',
        body: 'Klik tombol ini setelah semua ukuran diisi. Program akan menghitung kebutuhan plat optimal Anda.'
    },
    {
        selector: '#panel2D .output-card',
        title: 'Visualisasi Nesting Plat',
        body: 'Hasil penataan plat otomatis akan digambar di sini. Arahkan mouse ke potongan untuk detail letak potongan.'
    }
];

const TOUR_STEPS_1D = [
    {
        selector: '#stockLength',
        title: 'Panjang Standard Batang',
        body: 'Masukkan ukuran panjang total satu batang besi induk standar Anda (mm). Contoh standar: 6000 mm.'
    },
    {
        selector: '#kerf1D',
        title: 'Lebar Pisau (Kerf)',
        body: 'Tentukan lebar potong mata gergaji Anda (dalam mm). Panjang sisa batang akan otomatis terpotong.'
    },
    {
        selector: '#panel1D .items-table-container',
        title: 'Daftar Panjang Pemotongan',
        body: 'Isi ukuran panjang potongan besi yang diinginkan dan jumlah kebutuhannya.'
    },
    {
        selector: '#panel1D .btn-primary',
        title: 'Tombol Kalkulasi Batang',
        body: 'Klik tombol ini untuk menjalankan optimasi pemotongan pipa/batang gergaji.'
    },
    {
        selector: '#panel1D .output-card',
        title: 'Visualisasi Pemotongan Batang',
        body: 'Hasil kalkulasi batang standar yang harus dipotong akan digambar secara horizontal lengkap dengan petunjuk pemotongan.'
    }
];

let currentTourSteps = [];
let currentTourIndex = 0;

function showTutorial() {
    startTour();
}

function startTour() {
    const is2DActive = document.getElementById('panel2D').classList.contains('active');
    currentTourSteps = is2DActive ? TOUR_STEPS_2D : TOUR_STEPS_1D;
    currentTourIndex = 0;

    document.getElementById('tourBackdrop').style.display = 'block';
    document.getElementById('tourTooltip').style.display = 'flex';

    loadTourStep();
}

function endTour() {
    document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
    document.getElementById('tourBackdrop').style.display = 'none';
    document.getElementById('tourTooltip').style.display = 'none';
}

function loadTourStep() {
    // Clear previous highlights
    document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));

    const step = currentTourSteps[currentTourIndex];
    const targetElement = document.querySelector(step.selector);

    if (!targetElement) {
        endTour();
        return;
    }

    // Highlight the closest form group or container layout for nicer UI glow
    const highlightElement = targetElement.closest('.form-group') || 
                             targetElement.closest('.items-table-container') || 
                             targetElement.closest('.output-card') || 
                             targetElement;

    highlightElement.classList.add('tour-highlight');
    highlightElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Update tooltip
    document.getElementById('tourStepIndicator').innerText = `Langkah ${currentTourIndex + 1} dari ${currentTourSteps.length}`;
    document.getElementById('tourTitle').innerText = step.title;
    document.getElementById('tourBody').innerText = step.body;

    // Handle Back button state
    const btnPrev = document.getElementById('btnTourPrev');
    btnPrev.disabled = currentTourIndex === 0;
    btnPrev.style.opacity = currentTourIndex === 0 ? '0.4' : '1';
    btnPrev.style.pointerEvents = currentTourIndex === 0 ? 'none' : 'auto';

    // Handle Next/Finish button state
    const btnNext = document.getElementById('btnTourNext');
    if (currentTourIndex === currentTourSteps.length - 1) {
        btnNext.innerHTML = 'Selesai <i class="fas fa-check-circle"></i>';
    } else {
        btnNext.innerHTML = 'Lanjut <i class="fas fa-chevron-right"></i>';
    }

    // Position tooltip after viewport smooth scrolling finishes
    setTimeout(() => {
        positionTooltip(highlightElement);
    }, 350);
}

function nextTourStep() {
    if (currentTourIndex === currentTourSteps.length - 1) {
        endTour();
    } else {
        currentTourIndex++;
        loadTourStep();
    }
}

function prevTourStep() {
    if (currentTourIndex > 0) {
        currentTourIndex--;
        loadTourStep();
    }
}

function positionTooltip(targetElement) {
    const tooltip = document.getElementById('tourTooltip');
    const targetRect = targetElement.getBoundingClientRect();
    const scrollY = window.scrollY || window.pageYOffset;
    const scrollX = window.scrollX || window.pageXOffset;

    let top = targetRect.top + scrollY;
    let left = targetRect.right + scrollX + 15;

    // Check right screen boundary
    const tooltipWidth = 310;
    if (left + tooltipWidth > window.innerWidth) {
        // Show on the left side of the target instead
        left = targetRect.left + scrollX - tooltipWidth - 15;
    }
    
    // Check left boundary (e.g. mobile view overlays), show below target
    if (left < 0) {
        left = Math.max(10, targetRect.left + scrollX);
        top = targetRect.bottom + scrollY + 15;
    }

    tooltip.style.top = `${top}px`;
    tooltip.style.left = `${left}px`;
}

// Initial triggers on load to populate screen (starts in empty state)
window.addEventListener('DOMContentLoaded', () => {
    clearTable('tbody2D');
    clearTable('tbody1D');


    const splash = document.getElementById('splashScreen');
    const app = document.querySelector('.app-container');

    // Wait for splash animations, then slide splash up and slide app container up
    setTimeout(() => {
        if (splash) splash.classList.add('exit');
        if (app) app.classList.add('reveal');
    }, 2200); // Display splash for 2.2 seconds

    // Clean up splash DOM once transition is fully done
    setTimeout(() => {
        if (splash) splash.style.display = 'none';
    }, 3000); // 2.2s + 0.8s slide transition
});



// --- Export Functions ---
function exportCSV1D() {
    if (!lastResult1D || !lastInput1D) {
        alert("Silakan lakukan kalkulasi terlebih dahulu sebelum mengekspor data.");
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Batang #,Label Potongan,Panjang Potongan (mm),Posisi Mulai (mm),Posisi Selesai (mm)\n";

    lastResult1D.bins.forEach(bin => {
        let currentPos = 0;
        bin.items.forEach(item => {
            const start = currentPos;
            const end = start + item.length;
            csvContent += `Batang #${bin.id},"${item.label}",${item.length},${start.toFixed(1)},${end.toFixed(1)}\n`;
            currentPos = end + lastInput1D.kerf;
        });
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `cutoptima_cutting_report_1d_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportCSV2D() {
    if (!lastResult2D || !lastInput2D) {
        alert("Silakan lakukan kalkulasi terlebih dahulu sebelum mengekspor data.");
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Lembar #,Label Potongan,Lebar (mm),Panjang (mm),Posisi X (mm),Posisi Y (mm),Rotated (90 deg)\n";

    lastResult2D.sheets.forEach(sheet => {
        sheet.placedRects.forEach(rect => {
            csvContent += `Lembar #${sheet.index},"${rect.label}",${rect.w},${rect.h},${rect.x},${rect.y},${rect.rotated ? 'Ya' : 'Tidak'}\n`;
        });
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `cutoptima_nesting_report_2d_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function exportPDF() {
    window.print();
}

