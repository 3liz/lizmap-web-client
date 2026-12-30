/**
 * @module modules/printScale.js
 * @name PrintScale
 * @copyright 2026 3Liz
 * @license MPL-2.0
 */

/**
 * Return the defined print scale closest to the current map scale.
 *
 * Print scales are rounded from map resolutions. A strict comparison against
 * those rounded values skips a defined scale when the map scale is equal to it
 * or slightly smaller, and leaves the previous print scale unchanged when the
 * map reaches the most zoomed-in scale.
 *
 * @param {number} mapScale - Current map scale denominator
 * @param {number[]} printScales - Defined print scales
 * @returns {number} The closest defined print scale, or the map scale when none are defined
 */
export function closestPrintScale(mapScale, printScales) {
    if (!printScales?.length) {
        return mapScale;
    }

    const roundedMapScale = Math.round(mapScale);
    let closest = printScales[0];
    let bestDiff = Math.abs(roundedMapScale - closest);

    for (const printScale of printScales) {
        const diff = Math.abs(roundedMapScale - printScale);
        if (diff < bestDiff) {
            closest = printScale;
            bestDiff = diff;
        }
    }

    return closest;
}
