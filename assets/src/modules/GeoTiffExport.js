/**
 * @module modules/GeoTiffExport.js
 * @name GeoTiffExport
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { get as getProjection } from 'ol/proj.js';
import { Utils } from './Utils.js';

/**
 * Build an uncompressed RGB GeoTIFF ArrayBuffer from raw RGB pixel data and spatial metadata.
 *
 * @param {Uint8Array} rgb - Interleaved RGB byte array (length = width * height * 3)
 * @param {number} width - Image width in pixels
 * @param {number} height - Image height in pixels
 * @param {Array<number>} extent - Map extent [minX, minY, maxX, maxY]
 * @param {string} crsCode - Projection code (e.g. 'EPSG:3763' or 'EPSG:4326')
 * @returns {ArrayBuffer} Binary GeoTIFF file buffer
 */
export function buildGeoTiffArrayBuffer(rgb, width, height, extent, crsCode) {
    const resX = (extent[2] - extent[0]) / width;
    const resY = (extent[3] - extent[1]) / height;

    const epsgMatch = crsCode.match(/EPSG:(\d+)/i);
    const epsg = epsgMatch ? parseInt(epsgMatch[1], 10) : null;
    const isGeographic = getProjection(crsCode)?.getUnits() === 'degrees';

    const geoKeys = [1, 1, 0, epsg !== null ? 2 : 1];
    // GTModelTypeGeoKey (1024): 2 = Geographic, 1 = Projected
    geoKeys.push(1024, 0, 1, isGeographic ? 2 : 1);
    if (epsg !== null) {
        // GeographicTypeGeoKey (2048) or ProjectedCSTypeGeoKey (3072)
        geoKeys.push(isGeographic ? 2048 : 3072, 0, 1, epsg);
    }

    const ifdCount = 13;
    const headerSize = 8;
    const ifdSize = 2 + (ifdCount * 12) + 4;
    const bitsPerSampleOffset = headerSize + ifdSize; // 6 bytes (3 * SHORT)
    const pixelScaleOffset = bitsPerSampleOffset + 6; // 24 bytes (3 * DOUBLE)
    const tiepointOffset = pixelScaleOffset + 24; // 48 bytes (6 * DOUBLE)
    const geoKeysOffset = tiepointOffset + 48; // geoKeys.length * 2 bytes
    const geoKeysByteLength = geoKeys.length * 2;
    const stripOffset = geoKeysOffset + geoKeysByteLength;
    const stripByteCount = rgb.byteLength;

    const buffer = new ArrayBuffer(stripOffset + stripByteCount);
    const view = new DataView(buffer);

    // TIFF Header: little-endian ("II"), magic 42, IFD offset 8
    view.setUint16(0, 0x4949, true);
    view.setUint16(2, 42, true);
    view.setUint32(4, headerSize, true);

    let pos = headerSize;
    view.setUint16(pos, ifdCount, true);
    pos += 2;

    /**
     * Write a 12-byte IFD entry.
     *
     * @param {number} tag - TIFF tag ID
     * @param {number} type - TIFF field type (3 = SHORT, 4 = LONG, 12 = DOUBLE)
     * @param {number} count - Number of values
     * @param {number} valueOrOffset - Immediate value or byte offset
     */
    const writeIfdEntry = (tag, type, count, valueOrOffset) => {
        view.setUint16(pos, tag, true);
        view.setUint16(pos + 2, type, true);
        view.setUint32(pos + 4, count, true);
        view.setUint32(pos + 8, valueOrOffset, true);
        pos += 12;
    };

    // Tags must be written in strictly ascending numeric order
    writeIfdEntry(256, 4, 1, width); // ImageWidth
    writeIfdEntry(257, 4, 1, height); // ImageLength
    writeIfdEntry(258, 3, 3, bitsPerSampleOffset); // BitsPerSample
    writeIfdEntry(259, 3, 1, 1); // Compression: 1 = None
    writeIfdEntry(262, 3, 1, 2); // PhotometricInterpretation: 2 = RGB
    writeIfdEntry(273, 4, 1, stripOffset); // StripOffsets
    writeIfdEntry(277, 3, 1, 3); // SamplesPerPixel
    writeIfdEntry(278, 4, 1, height); // RowsPerStrip
    writeIfdEntry(279, 4, 1, stripByteCount); // StripByteCounts
    writeIfdEntry(284, 3, 1, 1); // PlanarConfiguration: 1 = Chunky
    writeIfdEntry(33550, 12, 3, pixelScaleOffset); // ModelPixelScaleTag
    writeIfdEntry(33922, 12, 6, tiepointOffset); // ModelTiepointTag
    writeIfdEntry(34735, 3, geoKeys.length, geoKeysOffset); // GeoKeyDirectoryTag

    [8, 8, 8].forEach((val, idx) => view.setUint16(bitsPerSampleOffset + (idx * 2), val, true));
    [resX, resY, 0, 0, 0, 0, extent[0], extent[3], 0].forEach(
        (val, idx) => view.setFloat64(pixelScaleOffset + (idx * 8), val, true)
    );

    // GeoKeyDirectoryTag
    geoKeys.forEach((val, idx) => {
        view.setUint16(geoKeysOffset + (idx * 2), val, true);
    });

    // Pixel data
    new Uint8Array(buffer, stripOffset, stripByteCount).set(rgb);

    return buffer;
}

/**
 * Export the current OpenLayers map viewport as a georeferenced GeoTIFF download.
 *
 * @param {object} olMap - OpenLayers Map instance
 * @param {string} [filename='lizmap_map.tif'] - Output download file name
 * @returns {Promise<void>} Resolves once the GeoTIFF download has been triggered
 */
export async function exportMapToGeoTiff(olMap, filename = 'lizmap_map.tif') {
    const view = olMap.getView();
    if (view.getRotation() !== 0) {
        const rotationError = new Error('ROTATED_MAP_VIEW');
        rotationError.name = 'RotatedMapError';
        throw rotationError;
    }

    await Promise.race([
        new Promise((resolve) => {
            olMap.once('rendercomplete', resolve);
            olMap.renderSync();
        }),
        new Promise((resolve) => setTimeout(resolve, 10000)),
    ]);

    const size = olMap.getSize();
    if (!size || size[0] <= 0 || size[1] <= 0) {
        throw new Error('Invalid map size.');
    }

    const extent = view.calculateExtent(size);
    const proj = view.getProjection().getCode();

    const canvases = Array.from(olMap.getViewport().querySelectorAll('canvas')).filter(
        (c) => c.width > 0 && c.height > 0 && c.style.display !== 'none' && c.parentNode?.style?.display !== 'none'
    );
    if (!canvases.length) {
        throw new Error('No rendered map canvas found.');
    }

    const outWidth = canvases[0].width;
    const outHeight = canvases[0].height;
    const out = document.createElement('canvas');
    out.width = outWidth;
    out.height = outHeight;

    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outWidth, outHeight);

    for (const canvas of canvases) {
        ctx.globalAlpha = Number(canvas.parentNode?.style?.opacity || 1);
        ctx.setTransform(new DOMMatrix(canvas.style.transform));
        ctx.drawImage(canvas, 0, 0);
    }

    const imgData = ctx.getImageData(0, 0, outWidth, outHeight);
    const pixelCount = outWidth * outHeight;
    const rgb = new Uint8Array(pixelCount * 3);
    for (let i = 0; i < pixelCount; i++) {
        rgb[i * 3] = imgData.data[i * 4];
        rgb[(i * 3) + 1] = imgData.data[(i * 4) + 1];
        rgb[(i * 3) + 2] = imgData.data[(i * 4) + 2];
    }

    const arrayBuffer = buildGeoTiffArrayBuffer(rgb, outWidth, outHeight, extent, proj);
    Utils.downloadFileFromString(arrayBuffer, 'image/tiff', filename);
}
