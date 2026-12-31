/**
 * @module modules/ExternalWmsPrint.js
 * @name ExternalWmsPrint
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

/**
 * Convert an ASCII string into a Uint8Array without UTF-8 multi-byte expansion.
 * @param {string} str - ASCII string
 * @returns {Uint8Array} Byte array
 */
export function asciiBytes(str) {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
        out[i] = str.charCodeAt(i) & 0xff;
    }
    return out;
}

/**
 * Wrap raw bytes in a valid RFC 1950 Zlib stream using uncompressed DEFLATE blocks.
 * @param {Uint8Array} data - Raw uncompressed byte stream
 * @returns {Uint8Array} Valid Zlib (RFC 1950) byte stream
 */
export function wrapZlibStored(data) {
    const maxBlock = 65535;
    const numBlocks = Math.max(1, Math.ceil(data.length / maxBlock));
    const out = new Uint8Array(2 + data.length + numBlocks * 5 + 4);
    let p = 0;
    out[p++] = 0x78;
    out[p++] = 0x01;

    let s1 = 1;
    let s2 = 0;
    for (let i = 0; i < data.length; i++) {
        s1 = (s1 + data[i]) % 65521;
        s2 = (s2 + s1) % 65521;
    }

    let offset = 0;
    for (let b = 0; b < numBlocks; b++) {
        const len = Math.min(maxBlock, data.length - offset);
        out[p++] = b === numBlocks - 1 ? 1 : 0;
        out[p++] = len & 0xff;
        out[p++] = (len >>> 8) & 0xff;
        const nlen = ~len & 0xffff;
        out[p++] = nlen & 0xff;
        out[p++] = (nlen >>> 8) & 0xff;
        out.set(data.subarray(offset, offset + len), p);
        p += len;
        offset += len;
    }

    const adler = ((s2 << 16) | s1) >>> 0;
    out[p++] = (adler >>> 24) & 0xff;
    out[p++] = (adler >>> 16) & 0xff;
    out[p++] = (adler >>> 8) & 0xff;
    out[p] = adler & 0xff;
    return out;
}

/**
 * Collect checked external WMS layers from rootMapGroup in bottom-to-top drawing order.
 * @param {object} rootMapGroup - Lizmap state rootMapGroup
 * @returns {Array<{url: string, layers: string, opacity: number}>} Active external WMS descriptors
 */
export function collectActiveExternalWmsLayers(rootMapGroup) {
    const rootChildren = rootMapGroup?.children || [];
    const extGroups = rootChildren.filter((g) => g.type === 'ext-group' && g.checked).reverse();
    const activeExt = [];

    extGroups.forEach((g) => {
        [...(g.children || [])].reverse().forEach((item) => {
            const src = item.olLayer?.getSource?.();
            if (item.checked && item.olLayer?.getVisible?.() && src?.getUrl?.()) {
                activeExt.push({
                    url: src.getUrl(),
                    layers: src.getParams()?.LAYERS,
                    opacity: item.olLayer.getOpacity?.() ?? 1,
                });
            }
        });
    });

    return activeExt;
}

/**
 * Fetch active external WMS GetMap images and composite them onto a transparent canvas.
 * @param {Array<{url: string, layers: string, opacity: number}>} activeLayers - Active external WMS layers
 * @param {Array<number>} extent - Map extent [minx, miny, maxx, maxy]
 * @param {string} crs - Coordinate reference system (e.g. 'EPSG:3763')
 * @param {number} widthPx - Target canvas width in pixels
 * @param {number} heightPx - Target canvas height in pixels
 * @returns {Promise<HTMLCanvasElement | null>} Composited canvas or null if all requests failed
 */
export async function renderExternalWmsCanvas(activeLayers, extent, crs, widthPx, heightPx) {
    const stage = Object.assign(document.createElement('canvas'), { width: widthPx, height: heightPx });
    const ctx = stage.getContext('2d');
    const [minx, miny, maxx, maxy] = extent;
    let drawnCount = 0;

    for (const ext of activeLayers) {
        const sep = ext.url.includes('?') ? '&' : '?';
        const query = new URLSearchParams({
            SERVICE: 'WMS',
            VERSION: '1.3.0',
            REQUEST: 'GetMap',
            LAYERS: ext.layers,
            STYLES: '',
            CRS: crs,
            BBOX: `${minx},${miny},${maxx},${maxy}`,
            WIDTH: String(widthPx),
            HEIGHT: String(heightPx),
            FORMAT: 'image/png',
            TRANSPARENT: 'TRUE',
        });
        const getMapUrl = `${ext.url}${sep}${query.toString()}`;
        try {
            const imgRes = await fetch(getMapUrl);
            if (!imgRes.ok) {
                continue;
            }
            const bmp = await createImageBitmap(await imgRes.blob());
            ctx.globalAlpha = ext.opacity;
            ctx.drawImage(bmp, 0, 0, widthPx, heightPx);
            bmp.close();
            drawnCount++;
        } catch {
            // Skip unreachable external WMS layer without breaking the print job
        }
    }

    return drawnCount > 0 ? stage : null;
}

/**
 * Inject a transparent RGBA canvas into the first page of a vector PDF using an incremental update.
 * Preserves all vector fonts, grids, legends, and layout elements from QGIS Server.
 * @param {ArrayBuffer} pdfBuffer - Original PDF bytes from QGIS Server
 * @param {HTMLCanvasElement} canvas - Composited external WMS canvas
 * @param {number} xMm - Map frame left offset in mm
 * @param {number} yMm - Map frame top offset in mm
 * @param {number} wMm - Map frame width in mm
 * @param {number} hMm - Map frame height in mm
 * @returns {Uint8Array} Updated PDF bytes
 */
export function injectWmsIntoVectorPdf(pdfBuffer, canvas, xMm, yMm, wMm, hMm) {
    const w = canvas.width;
    const h = canvas.height;
    const rgba = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    const rgb = new Uint8Array(w * h * 3);
    const alpha = new Uint8Array(w * h);

    for (let i = 0, j = 0, k = 0; i < rgba.length; i += 4) {
        rgb[j++] = rgba[i];
        rgb[j++] = rgba[i + 1];
        rgb[j++] = rgba[i + 2];
        alpha[k++] = rgba[i + 3];
    }

    const zRgb = wrapZlibStored(rgb);
    const zAlpha = wrapZlibStored(alpha);
    const orig = new Uint8Array(pdfBuffer);
    const fullText = new TextDecoder('latin1').decode(orig);

    const tailText = fullText.slice(Math.max(0, fullText.length - 1024));
    const prevXref = Number((tailText.match(/startxref\s+(\d+)/) || [])[1]);
    const trailerBody = (tailText.match(/trailer\s*<<([\s\S]*?)>>/) || [])[1] || '';
    const rootRef = (trailerBody.match(/\/Root\s+(\d+\s+\d+\s+R)/) || [])[1] || '3 0 R';
    const infoRef = (trailerBody.match(/\/Info\s+(\d+\s+\d+\s+R)/) || [])[1];
    const sizeMatches = [...fullText.matchAll(/\/Size\s+(\d+)/g)];
    const maxObj = Math.max(...sizeMatches.map((m) => Number(m[1])));

    const objRegex = /(\d+)\s+0\s+obj\b((?:(?!endobj)[\s\S])*?\/Type\s*\/Page\b(?!s)(?:(?!endobj)[\s\S])*?)endobj/g;
    let pageMatch = null;
    let m;
    while ((m = objRegex.exec(fullText)) !== null) {
        pageMatch = m;
    }
    if (!pageMatch) {
        return orig;
    }

    const pageObjNum = Number(pageMatch[1]);
    let pageBody = pageMatch[2].trim();

    const mediaBox = pageBody.match(/\/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*\]/);
    const pageHpt = mediaBox ? Number(mediaBox[2]) : 842;
    const mmToPt = 72 / 25.4;
    const xPt = xMm * mmToPt;
    const wPt = wMm * mmToPt;
    const hPt = hMm * mmToPt;
    const yPt = pageHpt - (yMm * mmToPt) - hPt;

    const smaskNum = maxObj;
    const imgNum = maxObj + 1;
    const preContNum = maxObj + 2;
    const postContNum = maxObj + 3;
    const xref = [];
    const chunks = [orig];
    let offset = orig.length;

    const pushBytes = (b) => {
        chunks.push(b);
        offset += b.length;
    };
    const pushStr = (s) => pushBytes(asciiBytes(s));

    const resIndirect = pageBody.match(/\/Resources\s+(\d+)\s+0\s+R/);
    if (resIndirect) {
        const resObjNum = Number(resIndirect[1]);
        const resRegex = new RegExp(`\\b${resObjNum}\\s+0\\s+obj\\b([\\s\\S]*?)endobj`, 'g');
        let resMatch = null;
        let rm;
        while ((rm = resRegex.exec(fullText)) !== null) {
            resMatch = rm;
        }
        if (resMatch) {
            let resBody = resMatch[1].trim();
            resBody = /\/XObject\s*<</.test(resBody)
                ? resBody.replace(/\/XObject\s*<</, `/XObject << /ExtWmsImg ${imgNum} 0 R `)
                : resBody.replace(/^<<\s*/, `<< /XObject << /ExtWmsImg ${imgNum} 0 R >> `);
            xref.push({ num: resObjNum, off: offset });
            pushStr(`\n${resObjNum} 0 obj\n${resBody}\nendobj\n`);
        }
    } else if (/\/XObject\s*<</.test(pageBody)) {
        pageBody = pageBody.replace(/\/XObject\s*<</, `/XObject << /ExtWmsImg ${imgNum} 0 R `);
    } else if (/\/Resources\s*<</.test(pageBody)) {
        pageBody = pageBody.replace(/\/Resources\s*<</, `/Resources << /XObject << /ExtWmsImg ${imgNum} 0 R >> `);
    }

    if (/\/Contents\s*\[([^\]]*)\]/.test(pageBody)) {
        pageBody = pageBody.replace(/\/Contents\s*\[([^\]]*)\]/, `/Contents [${preContNum} 0 R $1 ${postContNum} 0 R]`);
    } else if (/\/Contents\s+(\d+\s+0\s+R)/.test(pageBody)) {
        pageBody = pageBody.replace(/\/Contents\s+(\d+\s+0\s+R)/, `/Contents [${preContNum} 0 R $1 ${postContNum} 0 R]`);
    }

    xref.push({ num: smaskNum, off: offset });
    pushStr(`\n${smaskNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${zAlpha.length} >>\nstream\n`);
    pushBytes(zAlpha);
    pushStr(`\nendstream\nendobj\n`);

    xref.push({ num: imgNum, off: offset });
    pushStr(`${imgNum} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${smaskNum} 0 R /Filter /FlateDecode /Length ${zRgb.length} >>\nstream\n`);
    pushBytes(zRgb);
    pushStr(`\nendstream\nendobj\n`);

    const preCmd = asciiBytes('q\n');
    xref.push({ num: preContNum, off: offset });
    pushStr(`${preContNum} 0 obj\n<< /Length ${preCmd.length} >>\nstream\n`);
    pushBytes(preCmd);
    pushStr(`\nendstream\nendobj\n`);

    const postCmd = asciiBytes(`Q\nq ${wPt.toFixed(3)} 0 0 ${hPt.toFixed(3)} ${xPt.toFixed(3)} ${yPt.toFixed(3)} cm /ExtWmsImg Do Q\n`);
    xref.push({ num: postContNum, off: offset });
    pushStr(`${postContNum} 0 obj\n<< /Length ${postCmd.length} >>\nstream\n`);
    pushBytes(postCmd);
    pushStr('\nendstream\nendobj\n');

    xref.push({ num: pageObjNum, off: offset });
    pushStr(`${pageObjNum} 0 obj\n${pageBody}\nendobj\n`);

    xref.sort((a, b) => a.num - b.num);
    const xrefStart = offset;
    pushStr('xref\n0 1\n0000000000 65535 f \n');
    for (const item of xref) {
        pushStr(`${item.num} 1\n${String(item.off).padStart(10, '0')} 00000 n \n`);
    }
    const infoPart = infoRef ? `/Info ${infoRef} ` : '';
    pushStr(`trailer\n<< /Size ${postContNum + 1} /Root ${rootRef} ${infoPart}/Prev ${prevXref} >>\nstartxref\n${xrefStart}\n%%EOF\n`);

    const out = new Uint8Array(offset);
    let pos = 0;
    for (const c of chunks) {
        out.set(c, pos);
        pos += c.length;
    }
    return out;
}

/**
 * Composite the external WMS canvas onto a raster (PNG or JPEG) print output blob.
 * @param {Blob} baseBlob - Original raster image blob from QGIS Server
 * @param {HTMLCanvasElement} wmsCanvas - Composited external WMS canvas
 * @param {number} xPx - Map frame left offset in pixels
 * @param {number} yPx - Map frame top offset in pixels
 * @param {number} wPx - Map frame width in pixels
 * @param {number} hPx - Map frame height in pixels
 * @param {string} format - Output format ('png' or 'jpg'/'jpeg')
 * @returns {Promise<Blob>} Composited raster blob
 */
export async function compositeWmsIntoRaster(baseBlob, wmsCanvas, xPx, yPx, wPx, hPx, format) {
    const baseBmp = await createImageBitmap(baseBlob);
    const outCanvas = Object.assign(document.createElement('canvas'), {
        width: baseBmp.width,
        height: baseBmp.height,
    });
    const ctx = outCanvas.getContext('2d');
    if (format === 'jpg' || format === 'jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    }
    ctx.drawImage(baseBmp, 0, 0);
    baseBmp.close();
    ctx.drawImage(wmsCanvas, xPx, yPx, wPx, hPx);
    const mime = (format === 'jpg' || format === 'jpeg') ? 'image/jpeg' : 'image/png';
    return new Promise((resolve) => outCanvas.toBlob(resolve, mime, 0.92));
}
