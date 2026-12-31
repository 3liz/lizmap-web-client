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
 * A polygon is split along its exterior ring, so its holes are lost.
 * It is only split if the line cuts it in exactly two parts.
 * @param {Polygon|LineString} geometry - The geometry to split
 * @param {LineString} splitter - The splitting line, in the same projection
 * @returns {Promise<Array<Polygon|LineString>>} The parts, empty if the geometry is not split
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

    // Union of the exterior ring and the line, then polygonize it to get the parts
    const union = UnionOp.union(parser.read(polygon).getExteriorRing(), parser.read(splitter));
    const polygonizer = new Polygonizer();
    polygonizer.add(union);
    const polygons = polygonizer.getPolygons();

    if (polygons.array.length !== 2) {
        return [];
    }
    return polygons.array.map(geom => new Polygon(parser.write(geom).getCoordinates()));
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
