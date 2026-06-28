/**
 * Algorithms for Cutting Plan Calculator
 * 1D Bin Packing (Square/Bar) and 2D Bin Packing (Plate/Sheet)
 */

/**
 * Solve 1D Cutting Stock Problem using Best Fit Decreasing (BFD) Heuristic
 * @param {number} stockLength - Length of the standard stock bar
 * @param {number} kerf - Thickness of the blade cut
 * @param {Array} items - Array of { length: number, quantity: number, label: string }
 * @returns {Object} { bins: Array, unfitItems: Array, efficiency: number }
 */
function solve1DCutting(stockLength, kerf, items) {
    // 1. Flatten items by quantity
    let flatItems = [];
    items.forEach((item, index) => {
        const length = parseFloat(item.length);
        const quantity = parseInt(item.quantity);
        const label = item.label || `P${index + 1}`;
        
        if (isNaN(length) || length <= 0 || isNaN(quantity) || quantity <= 0) {
            return;
        }

        for (let q = 0; q < quantity; q++) {
            flatItems.push({
                id: `${index}-${q}`,
                length: length,
                label: label,
                originalIndex: index
            });
        }
    });

    // 2. Separate unfit items (larger than stock)
    let fitItems = [];
    let unfitItems = [];
    flatItems.forEach(item => {
        if (item.length > stockLength) {
            unfitItems.push(item);
        } else {
            fitItems.push(item);
        }
    });

    // 3. Sort fit items in descending order of length
    fitItems.sort((a, b) => b.length - a.length);

    let bins = [];

    // Helper to calculate total used length in a bin, including kerf
    const getBinUsedLength = (binItems) => {
        if (binItems.length === 0) return 0;
        const sumOfLengths = binItems.reduce((sum, item) => sum + item.length, 0);
        const kerfTotal = (binItems.length - 1) * kerf;
        return sumOfLengths + kerfTotal;
    };

    // 4. Place each item into the best fitting bin
    fitItems.forEach(item => {
        let bestBinIndex = -1;
        let minRemainingSpace = Infinity;

        for (let i = 0; i < bins.length; i++) {
            const currentUsed = getBinUsedLength(bins[i].items);
            // Since this bin already has items, placing a new item requires item.length + kerf
            const requiredSpace = item.length + kerf;
            const remainingSpace = stockLength - currentUsed;

            if (requiredSpace <= remainingSpace) {
                const spaceAfterPlacement = remainingSpace - requiredSpace;
                if (spaceAfterPlacement < minRemainingSpace) {
                    minRemainingSpace = spaceAfterPlacement;
                    bestBinIndex = i;
                }
            }
        }

        // If a fitting bin is found, place it there
        if (bestBinIndex !== -1) {
            bins[bestBinIndex].items.push(item);
        } else {
            // Otherwise, create a new bin
            // The first item in a bin does not require kerf addition to itself, 
            // but subsequent ones will.
            bins.push({
                id: bins.length + 1,
                items: [item]
            });
        }
    });

    // 5. Finalize bin statistics
    let totalUsedInAllBins = 0;
    bins.forEach(bin => {
        const used = getBinUsedLength(bin.items);
        bin.usedLength = used;
        bin.freeLength = stockLength - used;
        bin.efficiency = (bin.items.reduce((sum, item) => sum + item.length, 0) / stockLength) * 100;
        totalUsedInAllBins += bin.items.reduce((sum, item) => sum + item.length, 0);
    });

    const totalStock = bins.length * stockLength;
    const efficiency = totalStock > 0 ? (totalUsedInAllBins / totalStock) * 100 : 0;

    return {
        bins: bins,
        unfitItems: unfitItems,
        efficiency: efficiency,
        totalUsedLength: totalUsedInAllBins,
        totalStockUsed: bins.length
    };
}

/**
 * Solve 2D Plate Nesting Problem using Maximal Rectangles Bottom-Left (MaxRects) Heuristic
 * @param {number} sheetW - Standard sheet width
 * @param {number} sheetH - Standard sheet height
 * @param {number} kerf - Blade cut thickness
 * @param {Array} items - Array of { width: number, height: number, quantity: number, label: string, allowRotation: boolean }
 * @returns {Object} { sheets: Array, unfitItems: Array, efficiency: number }
 */
function solve2DCutting(sheetW, sheetH, kerf, items) {
    // We use the padding trick:
    // Padded Sheet: (sheetW + kerf) x (sheetH + kerf)
    // Padded Items: (w + kerf) x (h + kerf)
    const paddedSheetW = sheetW + kerf;
    const paddedSheetH = sheetH + kerf;

    // 1. Flatten and parse items
    let flatItems = [];
    items.forEach((item, index) => {
        const w = parseFloat(item.width);
        const h = parseFloat(item.height);
        const qty = parseInt(item.quantity);
        const label = item.label || `P${index + 1}`;
        const allowRotation = item.allowRotation !== false;

        if (isNaN(w) || w <= 0 || isNaN(h) || h <= 0 || isNaN(qty) || qty <= 0) {
            return;
        }

        for (let q = 0; q < qty; q++) {
            flatItems.push({
                id: `${index}-${q}`,
                w: w,
                h: h,
                label: label,
                allowRotation: allowRotation,
                originalIndex: index
            });
        }
    });

    // 2. Separate unfit items
    // An item fits if (w <= sheetW && h <= sheetH) OR (allowRotation && h <= sheetW && w <= sheetH)
    let fitItems = [];
    let unfitItems = [];
    flatItems.forEach(item => {
        const fitsNormal = item.w <= sheetW && item.h <= sheetH;
        const fitsRotated = item.allowRotation && item.w <= sheetH && item.h <= sheetW;
        
        if (fitsNormal || fitsRotated) {
            fitItems.push(item);
        } else {
            unfitItems.push(item);
        }
    });

    // 3. Sort fit items by area descending (standard heuristic for high efficiency)
    fitItems.sort((a, b) => (b.w * b.h) - (a.w * a.h));

    let sheets = [];

    // Helper to initialize a new sheet
    const createNewSheet = (sheetIndex) => {
        return {
            index: sheetIndex,
            // Initially, one maximal free rectangle covering the whole padded sheet
            freeRects: [{ x: 0, y: 0, w: paddedSheetW, h: paddedSheetH }],
            placedRects: [], // items placed in this sheet
            usedArea: 0
        };
    };

    // Place a single item into the sheets list
    const placeItem = (item) => {
        let bestSheetIndex = -1;
        let bestRectIndex = -1;
        let bestScoreY = Infinity;
        let bestScoreX = Infinity;
        let rotatePlaced = false;

        // Try to place the item in existing sheets
        for (let s = 0; s < sheets.length; s++) {
            const sheet = sheets[s];
            for (let r = 0; r < sheet.freeRects.length; r++) {
                const freeRect = sheet.freeRects[r];
                
                // Normal dimensions (including kerf)
                const pw = item.w + kerf;
                const ph = item.h + kerf;

                // Rotated dimensions (including kerf)
                const prw = item.h + kerf;
                const prh = item.w + kerf;

                // Check normal fit
                if (pw <= freeRect.w && ph <= freeRect.h) {
                    // Bottom-Left score: primary = Y coordinate, secondary = X coordinate
                    const scoreY = freeRect.y + ph;
                    const scoreX = freeRect.x + pw;

                    if (scoreY < bestScoreY || (scoreY === bestScoreY && scoreX < bestScoreX)) {
                        bestScoreY = scoreY;
                        bestScoreX = scoreX;
                        bestSheetIndex = s;
                        bestRectIndex = r;
                        rotatePlaced = false;
                    }
                }

                // Check rotated fit (if allowed)
                if (item.allowRotation && prw <= freeRect.w && prh <= freeRect.h) {
                    const scoreY = freeRect.y + prh;
                    const scoreX = freeRect.x + prw;

                    if (scoreY < bestScoreY || (scoreY === bestScoreY && scoreX < bestScoreX)) {
                        bestScoreY = scoreY;
                        bestScoreX = scoreX;
                        bestSheetIndex = s;
                        bestRectIndex = r;
                        rotatePlaced = true;
                    }
                }
            }
        }

        // If no sheet can accommodate the item, open a new sheet
        if (bestSheetIndex === -1) {
            const newSheet = createNewSheet(sheets.length + 1);
            sheets.push(newSheet);
            bestSheetIndex = sheets.length - 1;

            // Find placement in the new sheet (it must fit since we already filtered unfit items)
            const freeRect = newSheet.freeRects[0];
            const pw = item.w + kerf;
            const ph = item.h + kerf;
            const prw = item.h + kerf;
            const prh = item.w + kerf;

            // Prefer normal placement first, rotate if normal does not fit or if rotated has better BL score
            const normalFits = pw <= freeRect.w && ph <= freeRect.h;
            const rotatedFits = item.allowRotation && prw <= freeRect.w && prh <= freeRect.h;

            if (normalFits) {
                bestRectIndex = 0;
                rotatePlaced = false;
            } else if (rotatedFits) {
                bestRectIndex = 0;
                rotatePlaced = true;
            }
        }

        // Place the item in the selected sheet and rectangle
        const sheet = sheets[bestSheetIndex];
        const freeRect = sheet.freeRects[bestRectIndex];

        const actualW = rotatePlaced ? item.h : item.w;
        const actualH = rotatePlaced ? item.w : item.h;
        const pw = actualW + kerf;
        const ph = actualH + kerf;

        const placedItem = {
            id: item.id,
            label: item.label,
            x: freeRect.x,
            y: freeRect.y,
            w: actualW,
            h: actualH,
            rotated: rotatePlaced,
            originalW: item.w,
            originalH: item.h,
            // Padded bounds for splitting free rects
            px: freeRect.x,
            py: freeRect.y,
            pw: pw,
            ph: ph
        };

        sheet.placedRects.push(placedItem);
        sheet.usedArea += (actualW * actualH);

        // Split free rectangles with the newly placed rectangle
        let newFreeRects = [];
        sheet.freeRects.forEach(r => {
            const splitResult = splitFreeRect(r, placedItem);
            newFreeRects.push(...splitResult);
        });

        // Clean up free rectangles (remove contained or duplicate rects)
        sheet.freeRects = pruneFreeRects(newFreeRects);
    };

    // Process all items
    fitItems.forEach(item => {
        placeItem(item);
    });

    // Calculate final metrics
    const sheetArea = sheetW * sheetH;
    let totalUsedArea = 0;
    sheets.forEach(sheet => {
        sheet.efficiency = (sheet.usedArea / sheetArea) * 100;
        sheet.wasteArea = sheetArea - sheet.usedArea;
        totalUsedArea += sheet.usedArea;
    });

    const totalStockArea = sheets.length * sheetArea;
    const overallEfficiency = totalStockArea > 0 ? (totalUsedArea / totalStockArea) * 100 : 0;

    return {
        sheets: sheets,
        unfitItems: unfitItems,
        efficiency: overallEfficiency,
        totalUsedArea: totalUsedArea,
        totalSheetsUsed: sheets.length
    };
}

/**
 * Split a free rectangle by a placed rectangle into up to 4 smaller rectangles
 */
function splitFreeRect(freeRect, placed) {
    // Check if they overlap
    if (placed.px >= freeRect.x + freeRect.w || placed.px + placed.pw <= freeRect.x ||
        placed.py >= freeRect.y + freeRect.h || placed.py + placed.ph <= freeRect.y) {
        return [freeRect]; // No overlap, return original free rect
    }

    let result = [];

    // Split Top
    if (placed.py < freeRect.y + freeRect.h && placed.py + placed.ph > freeRect.y) {
        if (placed.px > freeRect.x && placed.px < freeRect.x + freeRect.w) {
            // Left split
            result.push({
                x: freeRect.x,
                y: freeRect.y,
                w: placed.px - freeRect.x,
                h: freeRect.h
            });
        }
        if (placed.px + placed.pw < freeRect.x + freeRect.w) {
            // Right split
            result.push({
                x: placed.px + placed.pw,
                y: freeRect.y,
                w: (freeRect.x + freeRect.w) - (placed.px + placed.pw),
                h: freeRect.h
            });
        }
        if (placed.py > freeRect.y && placed.py < freeRect.y + freeRect.h) {
            // Bottom split
            result.push({
                x: freeRect.x,
                y: freeRect.y,
                w: freeRect.w,
                h: placed.py - freeRect.y
            });
        }
        if (placed.py + placed.ph < freeRect.y + freeRect.h) {
            // Top split
            result.push({
                x: freeRect.x,
                y: placed.py + placed.ph,
                w: freeRect.w,
                h: (freeRect.y + freeRect.h) - (placed.py + placed.ph)
            });
        }
    }

    return result;
}

/**
 * Remove redundant free rectangles (contained within another free rectangle)
 */
function pruneFreeRects(rects) {
    let result = [];
    for (let i = 0; i < rects.length; i++) {
        let keep = true;
        for (let j = 0; j < rects.length; j++) {
            if (i === j) continue;
            // Check if rects[i] is completely inside rects[j]
            if (rects[i].x >= rects[j].x &&
                rects[i].y >= rects[j].y &&
                rects[i].x + rects[i].w <= rects[j].x + rects[j].w &&
                rects[i].y + rects[i].h <= rects[j].y + rects[j].h) {
                keep = false;
                break;
            }
        }
        if (keep) {
            result.push(rects[i]);
        }
    }
    return result;
}

// Export for browser environment
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { solve1DCutting, solve2DCutting };
}
