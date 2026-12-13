<?php

use Lizmap\App\ControllerTools;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Tests of the entity-tag helpers used by the controllers for the HTTP cache.
 *
 * @internal
 */
#[CoversNothing]
class ControllerToolsTest extends TestCase
{
    /**
     * Entity-tags given to quoteEtag() and the expected result.
     *
     * @return array<string, array{string, string}> label => [entity-tag, expected entity-tag]
     */
    public static function quoteEtagProvider(): array
    {
        return array(
            'unquoted sha1' => array('7f2380c6fd65a1239997658bcabcdf80b62c54b0', '"7f2380c6fd65a1239997658bcabcdf80b62c54b0"'),
            'unquoted Lizmap' => array('56-7f23', '"56-7f23"'),
            'already quoted' => array('"56-7f23"', '"56-7f23"'),
            'weak kept' => array('W/"56-7f23"', 'W/"56-7f23"'),
            'quote on one side' => array('"56-7f23', '"56-7f23"'),
        );
    }

    /**
     * The entity-tag is always returned between double quotes.
     *
     * @param string $etag     The entity-tag to format
     * @param string $expected The expected entity-tag
     */
    #[DataProvider('quoteEtagProvider')]
    public function testQuoteEtag(string $etag, string $expected): void
    {
        $this->assertEquals($expected, ControllerTools::quoteEtag($etag));
    }

    /**
     * If-None-Match header values compared to the entity-tag "56-7f23" or 56-7f23.
     *
     * @return array<string, array{null|string, bool}> label => [If-None-Match value, expected match]
     */
    public static function etagMatchesProvider(): array
    {
        return array(
            'no header' => array(null, false),
            'empty header' => array('', false),
            'strong' => array('"56-7f23"', true),
            'weak, added by a compressing web server' => array('W/"56-7f23"', true),
            'unquoted, sent by old Lizmap versions' => array('56-7f23', true),
            'list' => array('"other", W/"56-7f23"', true),
            'any' => array('*', true),
            'other' => array('"56-0000"', false),
            'other weak' => array('W/"56-0000"', false),
            'prefix only' => array('"56-7f2"', false),
        );
    }

    /**
     * The If-None-Match header is compared with the weak comparison.
     *
     * @param null|string $ifNoneMatch The If-None-Match header value
     * @param bool        $expected    True if the header must match
     */
    #[DataProvider('etagMatchesProvider')]
    public function testEtagMatches(?string $ifNoneMatch, bool $expected): void
    {
        $this->assertEquals($expected, ControllerTools::etagMatches($ifNoneMatch, '"56-7f23"'));
        $this->assertEquals($expected, ControllerTools::etagMatches($ifNoneMatch, '56-7f23'));
    }

    /**
     * If-Range header values compared to the entity-tag "7f23" or 7f23.
     *
     * @return array<string, array{string, bool}> label => [If-Range value, expected match]
     */
    public static function ifRangeMatchesProvider(): array
    {
        return array(
            'empty header' => array('', false),
            'strong' => array('"7f23"', true),
            'unquoted, sent by old Lizmap versions' => array('7f23', true),
            'weak' => array('W/"7f23"', false),
            'other' => array('"0000"', false),
            'date' => array('Wed, 09 Dec 2026 14:40:36 GMT', false),
        );
    }

    /**
     * The If-Range header is compared with the strong comparison.
     *
     * @param string $ifRange  The If-Range header value
     * @param bool   $expected True if the header must match
     */
    #[DataProvider('ifRangeMatchesProvider')]
    public function testIfRangeMatches(string $ifRange, bool $expected): void
    {
        $this->assertEquals($expected, ControllerTools::ifRangeMatches($ifRange, '"7f23"'));
        $this->assertEquals($expected, ControllerTools::ifRangeMatches($ifRange, '7f23'));
    }
}
