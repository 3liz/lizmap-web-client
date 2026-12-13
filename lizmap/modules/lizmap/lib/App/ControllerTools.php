<?php

/**
 * Controlers tools for Lizmap.
 *
 * @author    3liz
 * @copyright 2024 3liz
 *
 * @see      https://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */

namespace Lizmap\App;

class ControllerTools
{
    /**
     * Check if we are in a browser or an external client.
     */
    public static function clientIsABrowser(): bool
    {
        // In browser, Lizmap UI sends full service URL in referer
        $inBrowser = true;
        $referer = isset($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : '';
        if (!empty($referer)) {
            $referer_parse = parse_url($referer);
            if (array_key_exists('host', $referer_parse)) {
                $referer_domain = $referer_parse['host'];
                $domain = \jApp::coord()->request->getDomainName();
                if (!empty($domain) && $referer_domain != $domain) {
                    $inBrowser = false;
                }
            }
        } else {
            $inBrowser = false;
        }

        return $inBrowser;
    }

    /**
     * Format an entity-tag as required by RFC 9110: an opaque string between double quotes.
     *
     * Web servers like nginx drop the ETag header of a response they compress
     * when its value is not between double quotes.
     *
     * @param string $etag The entity-tag, with or without double quotes
     *
     * @return string The entity-tag between double quotes, a weak entity-tag is kept as is
     */
    public static function quoteEtag(string $etag): string
    {
        // Already a valid strong or weak entity-tag
        if (preg_match('#^(W/)?".*"$#', $etag) === 1) {
            return $etag;
        }

        return '"'.trim($etag, '"').'"';
    }

    /**
     * Check if the value of an If-None-Match request header matches an entity-tag.
     *
     * The weak comparison is used, as required by RFC 9110 for If-None-Match:
     * the weak prefix W/, added by web servers when they compress the response,
     * and the double quotes are ignored. Unquoted entity-tags sent by old Lizmap versions match too.
     *
     * @param null|string $ifNoneMatch The If-None-Match request header value, a list of entity-tags or *
     * @param string      $etag        The current entity-tag of the resource
     *
     * @return bool True if one of the entity-tags of the header matches
     */
    public static function etagMatches(?string $ifNoneMatch, string $etag): bool
    {
        if ($ifNoneMatch === null || trim($ifNoneMatch) === '') {
            return false;
        }

        // Any current representation of the resource matches
        if (trim($ifNoneMatch) === '*') {
            return true;
        }

        // The header can contain a comma separated list of entity-tags
        $opaqueTag = self::opaqueTag($etag);
        foreach (explode(',', $ifNoneMatch) as $candidate) {
            if (self::opaqueTag($candidate) === $opaqueTag) {
                return true;
            }
        }

        return false;
    }

    /**
     * Check if the resource in the client cache is still valid, with its entity-tag.
     *
     * It replaces jResponse::isValidCache() for entity-tags, because Jelix compares
     * the If-None-Match header strictly: a weak entity-tag sent back by the browser never matches.
     * When the client cache is valid, the response becomes a 304 Not Modified response,
     * otherwise the quoted ETag header is added to the response.
     *
     * @param \jResponse $rep  The response
     * @param string     $etag The current entity-tag of the resource, with or without double quotes
     *
     * @return bool True if the client cache is valid
     */
    public static function isValidCache(\jResponse $rep, string $etag): bool
    {
        $ifNoneMatch = \jApp::coord()->request->header('If-None-Match');
        if (self::etagMatches($ifNoneMatch, $etag)) {
            // Jelix compares the header value strictly: give it the header value,
            // so that it builds the 304 Not Modified response
            return $rep->isValidCache(null, $ifNoneMatch);
        }

        // Jelix adds the ETag header and cleans the other cache headers
        return $rep->isValidCache(null, self::quoteEtag($etag));
    }

    /**
     * Check the value of an If-Range request header against an entity-tag.
     *
     * The strong comparison is used, as required by RFC 9110 for If-Range:
     * a weak entity-tag never matches. An unquoted entity-tag sent by old Lizmap versions matches.
     *
     * @param string $ifRange The If-Range request header value
     * @param string $etag    The current entity-tag of the resource, with or without double quotes
     *
     * @return bool True if the header matches the entity-tag
     */
    public static function ifRangeMatches(string $ifRange, string $etag): bool
    {
        $ifRange = trim($ifRange);

        // A weak entity-tag cannot be used for a range request
        if ($ifRange === '' || str_starts_with($ifRange, 'W/')) {
            return false;
        }

        return self::opaqueTag($ifRange) === self::opaqueTag($etag);
    }

    /**
     * Get the opaque part of an entity-tag.
     *
     * @param string $etag The entity-tag
     *
     * @return string The entity-tag without spaces, weak prefix W/ and double quotes
     */
    protected static function opaqueTag(string $etag): string
    {
        $etag = trim($etag);

        // Remove the weak prefix
        if (str_starts_with($etag, 'W/')) {
            $etag = substr($etag, 2);
        }

        return trim($etag, '"');
    }
}
