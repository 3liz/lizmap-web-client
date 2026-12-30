import { expect } from 'chai';
import { buildGeoTiffArrayBuffer } from 'assets/src/modules/GeoTiffExport.js';

/**
 * Read GeoTIFF IFD tags from a little-endian TIFF buffer.
 *
 * @param {ArrayBuffer} buffer - GeoTIFF binary buffer
 * @returns {Map<number, {type: number, count: number, valueOffset: number}>} Parsed IFD entries
 */
function parseIfdEntries(buffer) {
    const view = new DataView(buffer);
    const ifdOffset = view.getUint32(4, true);
    const entryCount = view.getUint16(ifdOffset, true);
    const entries = new Map();

    for (let i = 0; i < entryCount; i++) {
        const base = ifdOffset + 2 + (i * 12);
        const tag = view.getUint16(base, true);
        const type = view.getUint16(base + 2, true);
        const count = view.getUint32(base + 4, true);
        const valueOffset = view.getUint32(base + 8, true);
        entries.set(tag, { type, count, valueOffset });
    }

    return entries;
}

describe('GeoTiffExport', function () {
    describe('buildGeoTiffArrayBuffer', function () {
        it('Builds a valid GeoTIFF buffer for a projected CRS (EPSG:3763)', function () {
            const width = 4;
            const height = 2;
            const rgb = new Uint8Array(width * height * 3);
            rgb[0] = 255;
            rgb[1] = 128;
            rgb[2] = 64;

            const extent = [-10000, -100000, -9600, -99800];
            const buffer = buildGeoTiffArrayBuffer(rgb, width, height, extent, 'EPSG:3763');
            const view = new DataView(buffer);

            // Little-endian TIFF header ("II" + magic number 42)
            expect(view.getUint16(0, true)).to.equal(0x4949);
            expect(view.getUint16(2, true)).to.equal(42);

            const entries = parseIfdEntries(buffer);
            expect(entries.size).to.equal(13);
            expect(entries.get(256).valueOffset).to.equal(width);
            expect(entries.get(257).valueOffset).to.equal(height);
            expect(entries.get(259).valueOffset).to.equal(1); // Uncompressed
            expect(entries.get(262).valueOffset).to.equal(2); // RGB
            expect(entries.get(277).valueOffset).to.equal(3); // SamplesPerPixel

            // ModelPixelScaleTag (33550): [resX, resY, 0]
            const scaleOffset = entries.get(33550).valueOffset;
            expect(view.getFloat64(scaleOffset, true)).to.equal(100);
            expect(view.getFloat64(scaleOffset + 8, true)).to.equal(100);
            expect(view.getFloat64(scaleOffset + 16, true)).to.equal(0);

            // ModelTiepointTag (33922): [0, 0, 0, minX, maxY, 0]
            const tiepointOffset = entries.get(33922).valueOffset;
            expect(view.getFloat64(tiepointOffset + 24, true)).to.equal(-10000);
            expect(view.getFloat64(tiepointOffset + 32, true)).to.equal(-99800);

            // GeoKeyDirectoryTag (34735): GTModelTypeGeoKey = 1 (Projected), ProjectedCSTypeGeoKey = 3763
            const geoKeysOffset = entries.get(34735).valueOffset;
            expect(view.getUint16(geoKeysOffset + 6, true)).to.equal(2); // 2 GeoKeys
            expect(view.getUint16(geoKeysOffset + 8, true)).to.equal(1024); // GTModelTypeGeoKey
            expect(view.getUint16(geoKeysOffset + 14, true)).to.equal(1);
            expect(view.getUint16(geoKeysOffset + 16, true)).to.equal(3072); // ProjectedCSTypeGeoKey
            expect(view.getUint16(geoKeysOffset + 22, true)).to.equal(3763);

            // Pixel payload check
            const stripOffset = entries.get(273).valueOffset;
            const bytes = new Uint8Array(buffer, stripOffset, 3);
            expect(Array.from(bytes)).to.deep.equal([255, 128, 64]);
        });

        it('Sets GeographicTypeGeoKey for geographic CRS (EPSG:4326)', function () {
            const rgb = new Uint8Array(2 * 2 * 3);
            const buffer = buildGeoTiffArrayBuffer(rgb, 2, 2, [-8.0, 38.0, -7.8, 38.2], 'EPSG:4326');
            const view = new DataView(buffer);
            const entries = parseIfdEntries(buffer);

            const geoKeysOffset = entries.get(34735).valueOffset;
            expect(view.getUint16(geoKeysOffset + 8, true)).to.equal(1024); // GTModelTypeGeoKey
            expect(view.getUint16(geoKeysOffset + 14, true)).to.equal(2); // Geographic
            expect(view.getUint16(geoKeysOffset + 16, true)).to.equal(2048); // GeographicTypeGeoKey
            expect(view.getUint16(geoKeysOffset + 22, true)).to.equal(4326);
        });
    });
});
