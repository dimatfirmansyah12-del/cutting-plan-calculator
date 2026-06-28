/**
 * Visualizer for Cutting Plan Calculator
 * Renders 1D bars and 2D sheets
 */

// A palette of premium vibrant HSL colors for cut items
const COLOR_PALETTE = [
    { h: 210, s: 80, l: 55 }, // Blue
    { h: 140, s: 70, l: 48 }, // Green
    { h: 280, s: 75, l: 60 }, // Purple
    { h: 25, s: 90, l: 55 },  // Orange
    { h: 340, s: 80, l: 55 }, // Red/Pink
    { h: 180, s: 75, l: 45 }, // Teal
    { h: 45, s: 90, l: 50 },  // Gold
    { h: 230, s: 75, l: 60 }, // Indigo
    { h: 100, s: 60, l: 50 }, // Lime
    { h: 300, s: 70, l: 50 }  // Magenta
];

// Get HSL color string by index
function getItemColor(index, alpha = 1) {
    const color = COLOR_PALETTE[index % COLOR_PALETTE.length];
    return `hsla(${color.h}, ${color.s}%, ${color.l}%, ${alpha})`;
}

/**
 * Render 1D Bar Cutting Results
 * @param {Array} bins - Resulting bins from solve1DCutting
 * @param {number} stockLength - Length of the stock bar
 * @param {number} kerf - Kerf size
 * @param {HTMLElement} container - DOM Element to append results to
 */
function render1DVisualizer(bins, stockLength, kerf, container) {
    container.innerHTML = '';
    
    if (bins.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-cubes"></i>
                <p>Belum ada data untuk divisualisasikan. Masukkan ukuran material dan klik Kalkulasi.</p>
            </div>
        `;
        return;
    }

    bins.forEach((bin, bIdx) => {
        const barCard = document.createElement('div');
        barCard.className = 'bar-card fade-in';
        
        // Header
        const header = document.createElement('div');
        header.className = 'bar-card-header';
        header.innerHTML = `
            <h3>Batang #${bin.id}</h3>
            <span class="bar-badge" style="background-color: var(--accent-gradient-start)">
                Efisiensi: ${bin.efficiency.toFixed(1)}%
            </span>
        `;
        barCard.appendChild(header);

        // Subtitle details
        const details = document.createElement('div');
        details.className = 'bar-card-details';
        details.innerHTML = `
            <span><strong>Terpakai:</strong> ${bin.usedLength.toFixed(1)} mm</span>
            <span><strong>Sisa (Scrap):</strong> ${bin.freeLength.toFixed(1)} mm</span>
            <span><strong>Potongan:</strong> ${bin.items.length} pcs</span>
        `;
        barCard.appendChild(details);

        // Visual Bar Container
        const barVisualContainer = document.createElement('div');
        barVisualContainer.className = 'bar-visual-container';
        
        // The actual visual bar
        const barVisual = document.createElement('div');
        barVisual.className = 'bar-visual';

        let currentPosition = 0;

        bin.items.forEach((item, iIdx) => {
            // Cut piece block
            const piecePercent = (item.length / stockLength) * 100;
            const pieceBlock = document.createElement('div');
            pieceBlock.className = 'bar-piece';
            pieceBlock.style.width = `${piecePercent}%`;
            pieceBlock.style.backgroundColor = getItemColor(item.originalIndex);
            
            // Text label
            const label = document.createElement('span');
            label.className = 'bar-piece-label';
            label.innerText = `${item.label}\n(${item.length}mm)`;
            pieceBlock.appendChild(label);

            // Tooltip info
            const start = currentPosition;
            const end = start + item.length;
            pieceBlock.setAttribute('data-tooltip', `${item.label}: ${item.length} mm (Posisi: ${start.toFixed(1)} - ${end.toFixed(1)} mm)`);
            barVisual.appendChild(pieceBlock);

            currentPosition = end;

            // Kerf block (draw only if it's not the last item in the bin)
            if (iIdx < bin.items.length - 1 && kerf > 0) {
                const kerfPercent = (kerf / stockLength) * 100;
                const kerfBlock = document.createElement('div');
                kerfBlock.className = 'bar-kerf';
                kerfBlock.style.width = `${kerfPercent}%`;
                kerfBlock.setAttribute('data-tooltip', `Kerf (Lebar Potong Pisau): ${kerf} mm`);
                barVisual.appendChild(kerfBlock);
                currentPosition += kerf;
            }
        });

        // Remaining free space at the end
        if (bin.freeLength > 0.01) {
            const freePercent = (bin.freeLength / stockLength) * 100;
            const freeBlock = document.createElement('div');
            freeBlock.className = 'bar-free-space';
            freeBlock.style.width = `${freePercent}%`;
            freeBlock.setAttribute('data-tooltip', `Sisa Material: ${bin.freeLength.toFixed(1)} mm`);
            barVisual.appendChild(freeBlock);
        }

        barVisualContainer.appendChild(barVisual);
        barCard.appendChild(barVisualContainer);
        container.appendChild(barCard);
    });
}

/**
 * Render 2D Plate Cutting Results (Canvas Based)
 * @param {Array} sheets - Resulting sheets from solve2DCutting
 * @param {number} sheetW - Standard sheet width
 * @param {number} sheetH - Standard sheet height
 * @param {number} kerf - Blade cut thickness
 * @param {HTMLElement} container - DOM Element to append results to
 */
function render2DVisualizer(sheets, sheetW, sheetH, kerf, container) {
    container.innerHTML = '';

    if (sheets.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-layer-group"></i>
                <p>Belum ada data untuk divisualisasikan. Masukkan ukuran material dan klik Kalkulasi.</p>
            </div>
        `;
        return;
    }

    // Create the grid container
    const sheetsGrid = document.createElement('div');
    sheetsGrid.className = 'sheets-grid';
    
    // Set dynamic grid columns: up to 6 per row.
    const colCount = Math.min(sheets.length, 6);
    sheetsGrid.style.gridTemplateColumns = `repeat(${colCount}, 1fr)`;
    
    container.appendChild(sheetsGrid);

    sheets.forEach((sheet, sIdx) => {
        const sheetCard = document.createElement('div');
        sheetCard.className = 'sheet-card fade-in';

        // Header
        const header = document.createElement('div');
        header.className = 'sheet-card-header';
        header.innerHTML = `
            <h3>#${sheet.index}</h3>
        `;
        sheetCard.appendChild(header);

        // Canvas container (allows responsive fitting)
        const canvasWrapper = document.createElement('div');
        canvasWrapper.className = 'canvas-wrapper';
        
        const canvas = document.createElement('canvas');
        canvas.className = 'sheet-canvas';
        canvasWrapper.appendChild(canvas);
        sheetCard.appendChild(canvasWrapper);
        
        // Add custom tooltip element
        const tooltip = document.createElement('div');
        tooltip.className = 'canvas-tooltip';
        canvasWrapper.appendChild(tooltip);

        sheetsGrid.appendChild(sheetCard);

        // Setup drawing context
        initSheetCanvas(canvas, sheet, sheetW, sheetH, kerf, tooltip);
    });
}

/**
 * Initialize and draw a single sheet canvas with interactivity
 */
function initSheetCanvas(canvas, sheet, sheetW, sheetH, kerf, tooltip) {
    const ctx = canvas.getContext('2d');
    
    // Determine scaling factor
    const wrapper = canvas.parentElement;
    const maxDisplayWidth = wrapper.clientWidth || 800;
    
    // Fit canvas aspect ratio to vertical sheet orientation
    // Vertical axis = sheetW (Panjang), Horizontal axis = sheetH (Lebar)
    const displayHeight = Math.min(500, maxDisplayWidth * (sheetW / sheetH));
    const scale = displayHeight / sheetW;
    const displayWidth = sheetH * scale;

    // Set canvas dimensions with high-DPI scaling
    const dpi = window.devicePixelRatio || 1;
    canvas.width = displayWidth * dpi;
    canvas.height = displayHeight * dpi;
    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;
    
    ctx.scale(dpi, dpi);

    // Redraw function
    function draw(hoveredPieceId = null) {
        // Theme sensing
        const isDark = document.body.classList.contains('dark-mode');
        const bgColor = isDark ? '#1e293b' : '#f8fafc';
        const gridColor = isDark ? '#334155' : '#e2e8f0';
        const outlineColor = isDark ? '#64748b' : '#94a3b8';

        // Clear canvas
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, displayWidth, displayHeight);

        // Draw grids (every 50mm)
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 0.5;
        const gridInterval = 50; // 50mm
        ctx.beginPath();
        // Vertical grid lines (along sheetH)
        for (let y = gridInterval; y < sheetH; y += gridInterval) {
            ctx.moveTo(y * scale, 0);
            ctx.lineTo(y * scale, displayHeight);
        }
        // Horizontal grid lines (along sheetW)
        for (let x = gridInterval; x < sheetW; x += gridInterval) {
            ctx.moveTo(0, x * scale);
            ctx.lineTo(displayWidth, x * scale);
        }
        ctx.stroke();

        // Draw plate border outline
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = 2.0;
        ctx.strokeRect(0, 0, displayWidth, displayHeight);

        // Draw placed rectangles
        sheet.placedRects.forEach(rect => {
            // Map coordinates vertically:
            // rx = horizontal coordinate (rect.y)
            // ry = vertical coordinate (rect.x)
            // rw = horizontal dimension (rect.h)
            // rh = vertical dimension (rect.w)
            const rx = rect.y * scale;
            const ry = rect.x * scale;
            const rw = rect.h * scale;
            const rh = rect.w * scale;

            const baseIndex = parseInt(rect.id.split('-')[0]) || 0;
            const isHovered = rect.id === hoveredPieceId;

            // Fill color
            ctx.fillStyle = getItemColor(baseIndex, isHovered ? 0.95 : 0.8);
            ctx.fillRect(rx, ry, rw, rh);

            // Border stroke
            ctx.strokeStyle = isHovered ? '#ffffff' : (isDark ? 'rgba(15, 23, 42, 0.4)' : 'rgba(255, 255, 255, 0.5)');
            ctx.lineWidth = isHovered ? 2.5 : 1.5;
            ctx.strokeRect(rx, ry, rw, rh);

            // Draw Kerf outline (padded bounds)
            if (kerf > 0) {
                ctx.strokeStyle = isDark ? 'rgba(239, 68, 68, 0.25)' : 'rgba(225, 29, 72, 0.35)';
                ctx.lineWidth = 0.75;
                ctx.setLineDash([2, 2]);
                ctx.strokeRect(rx, ry, (rect.h + kerf) * scale, (rect.w + kerf) * scale);
                ctx.setLineDash([]);
            }

            // Draw Label and Sizes
            if (rw > 30 && rh > 20) {
                ctx.fillStyle = (isHovered && isDark) ? '#ffffff' : '#000000'; // Make text legible
                ctx.font = `600 ${Math.max(10, Math.min(13, rw / 6))}px Inter, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                
                // Label string
                const labelText = rect.label;
                const dimText = `${Math.round(rect.originalW)}x${Math.round(rect.originalH)}`;
                
                if (rh > 35) {
                    ctx.fillText(labelText, rx + rw / 2, ry + rh / 2 - 7);
                    ctx.font = `400 ${Math.max(8, Math.min(10, rw / 8))}px Inter, sans-serif`;
                    ctx.fillStyle = (isHovered && isDark) ? '#e2e8f0' : '#475569';
                    ctx.fillText(dimText + (rect.rotated ? ' ↻' : ''), rx + rw / 2, ry + rh / 2 + 8);
                } else {
                    ctx.fillText(`${labelText} (${dimText})`, rx + rw / 2, ry + rh / 2);
                }
            }
        });
    }

    // Initial draw
    draw();

    // Mouse interactive events
    canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        // Mouse coordinate in CSS pixels
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Convert mouse coordinate back to sheet millimeters scale
        const sheetY = mouseX / scale;
        const sheetX = mouseY / scale;

        // Detect if mouse is over any placed piece
        let hoveredPiece = null;
        for (let i = sheet.placedRects.length - 1; i >= 0; i--) {
            const piece = sheet.placedRects[i];
            if (sheetX >= piece.x && sheetX <= piece.x + piece.w &&
                sheetY >= piece.y && sheetY <= piece.y + piece.h) {
                hoveredPiece = piece;
                break;
            }
        }

        if (hoveredPiece) {
            // Update tooltip text and show
            tooltip.style.display = 'block';
            tooltip.style.left = `${mouseX + 15}px`;
            tooltip.style.top = `${mouseY + 15}px`;
            
            tooltip.innerHTML = `
                <div class="tip-title">${hoveredPiece.label}</div>
                <div class="tip-row"><strong>Ukuran:</strong> ${Math.round(hoveredPiece.originalW)} x ${Math.round(hoveredPiece.originalH)} mm</div>
                <div class="tip-row"><strong>Rotasi:</strong> ${hoveredPiece.rotated ? 'Ya (Diputar 90°)' : 'Tidak'}</div>
                <div class="tip-row"><strong>Posisi X:</strong> ${Math.round(hoveredPiece.x)} mm</div>
                <div class="tip-row"><strong>Posisi Y:</strong> ${Math.round(hoveredPiece.y)} mm</div>
            `;
            
            // Redraw with highlight
            draw(hoveredPiece.id);
            canvas.style.cursor = 'pointer';
        } else {
            tooltip.style.display = 'none';
            draw(null);
            canvas.style.cursor = 'default';
        }
    });

    canvas.addEventListener('mouseleave', () => {
        tooltip.style.display = 'none';
        draw(null);
        canvas.style.cursor = 'default';
    });

    // Handle theme toggle redrawing
    window.addEventListener('theme-changed', () => {
        draw();
    });
}
