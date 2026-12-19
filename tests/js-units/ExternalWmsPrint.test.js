import { expect } from 'chai';
import {
    asciiBytes,
    wrapZlibStored,
    collectActiveExternalWmsLayers,
} from '../../assets/src/modules/ExternalWmsPrint.js';

describe('ExternalWmsPrint', function () {
    it('encodes ASCII strings without multi-byte expansion', function () {
        const bytes = asciiBytes('%PDF-1.4\n');
        expect(bytes).to.be.an.instanceof(Uint8Array);
        expect(bytes.length).to.equal(9);
        expect(bytes[0]).to.equal(0x25);
    });

    it('wraps raw data into a valid RFC 1950 Zlib stream', function () {
        const raw = new Uint8Array([10, 20, 30, 40]);
        const zlib = wrapZlibStored(raw);
        expect(zlib.length).to.equal(15);
        expect(zlib[0]).to.equal(0x78);
        expect(zlib[1]).to.equal(0x01);
        expect((zlib[0] * 256 + zlib[1]) % 31).to.equal(0);
    });

    it('collects checked external WMS layers in bottom-to-top order', function () {
        const mockRoot = {
            children: [
                { type: 'group', checked: true, children: [] },
                {
                    type: 'ext-group',
                    checked: true,
                    children: [
                        {
                            checked: true,
                            olLayer: {
                                getVisible: () => true,
                                getOpacity: () => 0.8,
                                getSource: () => ({
                                    getUrl: () => 'https://example.com',
                                    getParams: () => ({ LAYERS: 'top_layer' }),
                                }),
                            },
                        },
                        {
                            checked: true,
                            olLayer: {
                                getVisible: () => true,
                                getOpacity: () => 1,
                                getSource: () => ({
                                    getUrl: () => 'https://example.com',
                                    getParams: () => ({ LAYERS: 'bottom_layer' }),
                                }),
                            },
                        },
                    ],
                },
            ],
        };

        const result = collectActiveExternalWmsLayers(mockRoot);
        expect(result).to.have.lengthOf(2);
        expect(result[0].layers).to.equal('bottom_layer');
        expect(result[1].layers).to.equal('top_layer');
        expect(result[1].opacity).to.equal(0.8);
    });
});
