/**
 * @module modules/utils/GeometrySplit.js
 * @name GeometrySplit
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

import { Feature } from 'ol';
import GeoJSON from 'ol/format/GeoJSON.js';
import {
    Point,
    LineString,
    LinearRing,
    Polygon,
    MultiPoint,
    MultiLineString,
    MultiPolygon
} from 'ol/geom.js';

let splitModules = null;

/**
 * Load the libraries used to split geometries.
 * They are loaded once, when needed.
 * @returns {Promise<object>} The OL3Parser, UnionOp, Polygonizer and lineSplit libraries
 */
export function loadSplitModules() {
    if (splitModules === null) {
        splitModules = Promise.all([
            import(
                /* webpackChunkName: 'OLparser' */ 'jsts/org/locationtech/jts/io/OL3Parser.js'
            ),
            import(
                /* webpackChunkName: 'UnionOp' */ 'jsts/org/locationtech/jts/operation/union/UnionOp.js'
            ),
            import(
                /* webpackChunkName: 'Polygonizer' */
                'jsts/org/locationtech/jts/operation/polygonize/Polygonizer.js'
            ),
            import(
                /* webpackChunkName: 'lineSplit' */ '@turf/line-split'
            ),
        ]).then(([
            { default: OLparser },
            { default: UnionOp },
            { default: Polygonizer },
            { default: lineSplit }
        ]) => ({ OLparser, UnionOp, Polygonizer, lineSplit }));
    }
    return splitModules;
}

/**
 * Split a polygon or a line string with a line.
 *
 * A polygon is only split if the line cuts it in exactly two parts, its holes are kept.
 * A multi geometry is split part by part: each piece is a multi geometry, the first one keeps the parts not split.
 * @param {Polygon|LineString|MultiPolygon|MultiLineString} geometry - The geometry to split
 * @param {LineString} splitter - The splitting line, in the same projection
 * @returns {Promise<Array<Polygon|LineString|MultiPolygon|MultiLineString>>} The parts, empty if not split
 */
export async function splitGeometry(geometry, splitter) {
    if (!splitter.intersectsExtent(geometry.getExtent())) {
        return [];
    }
    const modules = await loadSplitModules();
    const geometryType = geometry.getType();
    if (geometryType === 'Polygon') {
        return splitPolygon(modules, geometry, splitter);
    }
    if (geometryType === 'LineString') {
        return splitLineString(modules, geometry, splitter);
    }
    if (geometryType === 'MultiPolygon' || geometryType === 'MultiLineString') {
        const isPolygon = geometryType === 'MultiPolygon';
        const Multi = isPolygon ? MultiPolygon : MultiLineString;
        const pieces = [];
        const unsplit = [];
        for (const part of isPolygon ? geometry.getPolygons() : geometry.getLineStrings()) {
            const split = await splitGeometry(part, splitter);
            if (split.length) {
                pieces.push(...split);
            } else {
                unsplit.push(part);
            }
        }
        if (pieces.length === 0) {
            return [];
        }
        return [new Multi([...unsplit, pieces[0]]), ...pieces.slice(1).map(piece => new Multi([piece]))];
    }
    return [];
}

/**
 * Split a polygon with a line
 * @param {object} modules - The split libraries
 * @param {Polygon} polygon - The polygon to split
 * @param {LineString} splitter - The splitting line
 * @returns {Polygon[]} The two parts, empty if the polygon is not split in two
 */
function splitPolygon(modules, polygon, splitter) {
    const { OLparser, UnionOp, Polygonizer } = modules;
    const parser = new OLparser();
    parser.inject(
        Point,
        LineString,
        LinearRing,
        Polygon,
        MultiPoint,
        MultiLineString,
        MultiPolygon
    );

    // Polygonize the rings and the line, then drop the parts inside the holes
    const rings = parser.read(new MultiLineString(polygon.getCoordinates()));
    const polygonizer = new Polygonizer();
    polygonizer.add(UnionOp.union(rings, parser.read(splitter)));
    const parts = polygonizer.getPolygons().array
        .map(geom => new Polygon(parser.write(geom).getCoordinates()))
        .filter(part => polygon.intersectsCoordinate(part.getInteriorPoint().getCoordinates()));

    return parts.length === 2 ? parts : [];
}

/**
 * Split a line string with a line
 * @param {object} modules - The split libraries
 * @param {LineString} line - The line string to split
 * @param {LineString} splitter - The splitting line
 * @returns {LineString[]} The parts, empty if the line string is not split
 */
function splitLineString(modules, line, splitter) {
    const format = new GeoJSON();
    const split = modules.lineSplit(
        format.writeFeatureObject(new Feature(line)),
        format.writeFeatureObject(new Feature(splitter))
    );
    if (split.features.length < 2) {
        return [];
    }
    return split.features.map(part => format.readFeature(part).getGeometry());
}
