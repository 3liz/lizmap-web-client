import { expect } from 'chai';

import { closestPrintScale } from 'assets/src/modules/printScale.js';

const PRINT_SCALES = [250000, 100000, 50000, 25000, 10000, 5000];

describe('closestPrintScale', function () {
    it('keeps the defined scale that matches the map scale', function () {
        expect(closestPrintScale(100000, PRINT_SCALES)).to.eq(100000);
        expect(closestPrintScale(250000, PRINT_SCALES)).to.eq(250000);
        expect(closestPrintScale(10000, PRINT_SCALES)).to.eq(10000);
        expect(closestPrintScale(5000, PRINT_SCALES)).to.eq(5000);
    });

    it('does not skip a defined scale when the map scale is slightly off', function () {
        expect(closestPrintScale(99999.4, PRINT_SCALES)).to.eq(100000);
        expect(closestPrintScale(100000.6, PRINT_SCALES)).to.eq(100000);
        expect(closestPrintScale(24999.2, PRINT_SCALES)).to.eq(25000);
    });

    it('follows the map when the most zoomed-in scale is reached', function () {
        expect(closestPrintScale(10000, PRINT_SCALES)).to.eq(10000);
        expect(closestPrintScale(10000, PRINT_SCALES)).to.not.eq(25000);
    });
});
