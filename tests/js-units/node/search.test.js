import { expect } from 'chai';

import Search from 'assets/src/modules/Search.js';

describe('Search', function () {

    describe('isNominatimAutoSearchQuery', function () {

        it('accepts an address of at least 5 characters', function () {
            expect(Search.isNominatimAutoSearchQuery('Haupt')).to.be.true;
            expect(Search.isNominatimAutoSearchQuery('Webergäßle 2, Bahlingen')).to.be.true;
            expect(Search.isNominatimAutoSearchQuery('  Haupt  ')).to.be.true;
        });

        it('rejects queries shorter than 5 characters', function () {
            expect(Search.isNominatimAutoSearchQuery('')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('Ulm')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('Bonn')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('  Bonn  ')).to.be.false;
        });

        it('rejects queries made of digits only', function () {
            expect(Search.isNominatimAutoSearchQuery('81652')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('8165/2')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('8165/12')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('12 345')).to.be.false;
            expect(Search.isNominatimAutoSearchQuery('1.234-5')).to.be.false;
        });

        it('accepts queries mixing digits and letters', function () {
            expect(Search.isNominatimAutoSearchQuery('8165 Bahlingen')).to.be.true;
            expect(Search.isNominatimAutoSearchQuery('Weg 12a')).to.be.true;
        });
    });
});
