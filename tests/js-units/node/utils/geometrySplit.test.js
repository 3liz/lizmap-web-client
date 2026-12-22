import { expect } from 'chai';

import { LineString, Point, Polygon } from 'ol/geom.js';

import { splitGeometry } from 'assets/src/modules/utils/GeometrySplit.js';

describe('GeometrySplit', function () {

    const square = () => new Polygon([[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]);

    it('splits a polygon in two', async function () {
        const parts = await splitGeometry(square(), new LineString([[5, -1], [5, 11]]));
        expect(parts).to.have.length(2);
        for (const part of parts) {
            expect(part).to.be.instanceOf(Polygon);
            expect(part.getArea()).to.be.closeTo(50, 1e-9);
        }
        const extents = parts.map(part => part.getExtent()).sort((a, b) => a[0] - b[0]);
        expect(extents[0]).to.deep.eq([0, 0, 5, 10]);
        expect(extents[1]).to.deep.eq([5, 0, 10, 10]);
    });

    it('does not split a polygon with a line that does not cut it through', async function () {
        // The line enters the polygon but stops inside
        let parts = await splitGeometry(square(), new LineString([[5, -1], [5, 5]]));
        expect(parts).to.have.length(0);

        // The line is outside the polygon extent
        parts = await splitGeometry(square(), new LineString([[20, -1], [20, 11]]));
        expect(parts).to.have.length(0);
    });

    it('does not split a polygon cut in more than two parts', async function () {
        const parts = await splitGeometry(square(), new LineString([[3, -1], [3, 11], [7, 11], [7, -1]]));
        expect(parts).to.have.length(0);
    });

    it('splits a line string', async function () {
        const line = new LineString([[0, 0], [10, 0], [10, 10]]);
        const parts = await splitGeometry(line, new LineString([[5, -5], [5, 5]]));
        expect(parts).to.have.length(2);
        for (const part of parts) {
            expect(part).to.be.instanceOf(LineString);
        }
        const coordinates = parts.map(part => part.getCoordinates());
        expect(coordinates).to.deep.include([[0, 0], [5, 0]]);
        expect(coordinates).to.deep.include([[5, 0], [10, 0], [10, 10]]);
    });

    it('does not split a line string the line does not cross', async function () {
        const line = new LineString([[0, 0], [10, 0]]);
        const parts = await splitGeometry(line, new LineString([[5, 1], [5, 5]]));
        expect(parts).to.have.length(0);
    });

    it('does not split other geometry types', async function () {
        const parts = await splitGeometry(new Point([5, 5]), new LineString([[0, 0], [10, 10]]));
        expect(parts).to.have.length(0);
    });
});
