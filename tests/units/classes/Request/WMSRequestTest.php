<?php

use Lizmap\Project\Repository;
use Lizmap\Request\OGCResponse;
use Lizmap\Request\WMSRequest;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
class WMSRequestTest extends TestCase
{
    protected function tearDown(): void
    {
        $this->setLizmapServices(null);
    }

    /**
     * Set the services used by the WMS request to log the metrics.
     *
     * @param null|lizmapServices $services
     */
    protected function setLizmapServices($services): void
    {
        $instance = new ReflectionProperty(lizmap::class, 'lizmapServicesInstance');
        $instance->setValue(null, $services);
    }

    public function testParameters(): void
    {
        $params = array(
            'request' => 'falseRequest',
            'service' => 'WMS',
        );
        $expectedParams = array(
            'request' => 'falseRequest',
            'service' => 'WMS',
            'map' => null,
            'Lizmap_User' => '',
            'Lizmap_User_Groups' => '',
        );
        $wms = new WMSRequest(new ProjectForOGCForTests(), $params, null);
        $this->assertEquals($expectedParams, $wms->parameters());
        $params = array(
            'request' => 'getmap',
            'service' => 'WMS',
        );
        $expectedParams = array(
            'request' => 'getmap',
            'service' => 'WMS',
            'map' => null,
            'Lizmap_User' => '',
            'Lizmap_User_Groups' => '',
        );
        $proj = new ProjectForOGCForTests();
        $proj->setRepo(new Repository('key', array(), '', null, new ContextForTests()));
        $wms = new WMSRequest($proj, $params, null);
        $this->assertEquals($expectedParams, $wms->parameters());
    }

    public static function getParametersWithFilterData()
    {
        $loginFilters = array(
            'layer1' => array(
                'filter' => 'test',
            ),
            'layer2' => array(
                'filter' => 'other test',
            ),
        );

        // The filter by login is not added to the FILTER parameter:
        // it is applied by the lizmap_server plugin
        return array(
            array(array(), null, null),
            array($loginFilters, null, null),
            array(array('layer' => array('filter' => '')), 'layer:filter', 'layer:filter'),
            array($loginFilters, 'layer1:filter;layer:dontExists', 'layer1:filter;layer:dontExists'),
        );
    }

    /**
     * @dataProvider getParametersWithFilterData
     *
     * @param mixed $loginFilter
     * @param mixed $filter
     * @param mixed $expectedFilter
     */
    #[DataProvider('getParametersWithFilterData')]
    public function testParametersWithFilters($loginFilter, $filter, $expectedFilter): void
    {
        $testContext = new ContextForTests();
        $testContext->setResult(array('lizmap.tools.loginFilteredLayers.override' => false));

        $proj = new ProjectForOGCForTests($testContext);
        $proj->setRepo(new Repository('key', array(), '', null, $testContext));
        $proj->loginFilters = $loginFilter;
        $params = array(
            'request' => 'getmap',
            'service' => 'WMS',
        );
        if ($filter) {
            $params['filter'] = $filter;
        }
        $wms = new WMSRequest($proj, $params, null);
        $parameters = $wms->parameters();
        if ($expectedFilter) {
            $this->assertEquals($expectedFilter, $parameters['filter']);
        } else {
            $this->assertArrayNotHasKey('filter', $parameters);
        }
    }

    public static function getGetContextData()
    {
        $responseNoUrl = new OGCResponse(
            200,
            'text/xml',
            '<whatever><nourl/></whatever>'
        );

        $expectedResponseNoUrl = (object) array(
            'code' => 200,
            'mime' => 'text/xml',
            'data' => '<whatever><nourl/></whatever>',
        );

        $responseSimpleUrl = new OGCResponse(
            200,
            'text/xml',
            '<whatever><location xlink:href="test.google.com"/></whatever>',
        );

        $expectedResponseSimpleUrl = (object) array(
            'code' => 200,
            'mime' => 'text/xml',
            'data' => '<whatever><location xlink:href="http://localhost?repo=test&amp;project=test"/></whatever>',
        );

        $responseMultiplesUrl = new OGCResponse(
            200,
            'text/xml',
            '<xml>
            <tagtest xlink:href="http://localhost?test=test&otherTest=test"/>
            <otherTagTest>
            <just to=see if=itsworking xlink:href=""/>
            </otherTagTest>
            </xml>',
        );

        $expectedResponseMultiplesUrl = (object) array(
            'code' => 200,
            'mime' => 'text/xml',
            'data' => '<xml>
            <tagtest xlink:href="http://localhost?repo=test&amp;project=test"/>
            <otherTagTest>
            <just to=see if=itsworking xlink:href="http://localhost?repo=test&amp;project=test"/>
            </otherTagTest>
            </xml>',
        );

        return array(
            array($responseNoUrl, 'http://localhost?repo=test&project=test', $expectedResponseNoUrl),
            array($responseSimpleUrl, 'http://localhost?repo=test&project=test', $expectedResponseSimpleUrl),
            array($responseSimpleUrl, 'http://localhost?repo=test&project=test', $expectedResponseSimpleUrl),
        );
    }

    /**
     * @dataProvider getGetContextData
     *
     * @param mixed $response
     * @param mixed $url
     * @param mixed $expectedResponse
     */
    #[DataProvider('getGetContextData')]
    public function testGetContext($response, $url, $expectedResponse): void
    {
        $testContext = new ContextForTests();
        $testContext->setResult(array('fullUrl' => $url));

        $proj = new ProjectForOGCForTests($testContext);
        $proj->setKey('proj');
        $proj->setRepo(new Repository('key', array(), '', null, $testContext));
        $wmsMock = $this->getMockBuilder(WMSRequestForTests::class)
            ->onlyMethods(array('request'))
            ->setConstructorArgs(array($proj, array(), null))
            ->getMock()
        ;
        $wmsMock->method('request')->willReturn($response);
        $newResponse = $wmsMock->getContextForTests();
        foreach ($expectedResponse as $prop => $value) {
            $this->assertEquals($value, $newResponse->{$prop});
        }
    }

    public static function getCheckMaximumWidthHeightData()
    {
        return array(
            array(50, 25, 50, 25, false, false),
            array(50, 25, 50, 25, true, false),
            array(50, 25, 50, 55, false, false),
            array(50, 55, 50, 25, true, false),
            array(50, 55, 50, '', true, true),
            array(50, 55, 50, '', false, true),
        );
    }

    /**
     * @dataProvider getCheckMaximumWidthHeightData
     *
     * @param mixed $width
     * @param mixed $maxWidth
     * @param mixed $height
     * @param mixed $maxHeight
     * @param mixed $useServices
     * @param mixed $expectedBool
     */
    #[DataProvider('getCheckMaximumWidthHeightData')]
    public function testCheckMaximumWidthHeight($width, $maxWidth, $height, $maxHeight, $useServices, $expectedBool): void
    {
        $params = array(
            'width' => $width,
            'height' => $height,
        );
        $proj = new ProjectForOGCForTests();
        $proj->setWMSMaxWidthHeight(
            $useServices ? '' : $maxWidth,
            $useServices ? '' : $maxHeight
        );
        $services = (object) array(
            'wmsMaxWidth' => $useServices ? $maxWidth : '',
            'wmsMaxHeight' => $useServices ? $maxHeight : '',
        );
        $wms = new WMSRequestForTests($proj, $params, $services);
        $this->assertEquals($expectedBool, $wms->checkMaximumWidthHeightForTests());
    }

    public static function getUseCacheData()
    {
        return array(
            array(array(), null, false, false, 'web'),
            array(array('width' => 50, 'height' => 50), null, 'true', false, 'web'),
            array(array('width' => 50, 'height' => 50), 'not null', 'true', true, 'web'),
            array(array('width' => 50, 'height' => 51), null, 'true', false, 'web'),
            array(array('width' => 50, 'height' => 51), 'not null', 'true', true, 'web'),
            array(array('width' => 50, 'height' => 351), 'not null', 'true', false, 'gis'),
            array(array('width' => 50, 'height' => 351), null, 'true', false, 'gis'),
        );
    }

    /**
     * @dataProvider getUseCacheData
     *
     * @param mixed $params
     * @param mixed $cacheDriver
     * @param mixed $cached
     * @param mixed $expectedUseCache
     * @param mixed $expectedWmsClient
     */
    #[DataProvider('getUseCacheData')]
    public function testUseCache($params, $cacheDriver, $cached, $expectedUseCache, $expectedWmsClient): void
    {
        $testContext = new ContextForTests();
        $testContext->setResult(array('cacheDriver' => $cacheDriver));
        $wms = new WMSRequestForTests(new ProjectForOGCForTests($testContext), array(), null);
        $configLayer = (object) array('cached' => $cached);
        list($useCache, $wmsClient) = $wms->useCacheForTests($configLayer, $params, '');
        $this->assertEquals($expectedUseCache, $useCache);
        $this->assertEquals($expectedWmsClient, $wmsClient);
    }

    public static function getTileCacheMimeData()
    {
        return array(
            array('image/png', 'image/png'),
            array('image/png; mode=8bit', 'image/png'),
            array('image/webp', 'image/webp'),
            array('image/jpeg', 'image/jpeg'),
        );
    }

    /**
     * @dataProvider getTileCacheMimeData
     *
     * @param mixed $format
     * @param mixed $expectedMime
     */
    #[DataProvider('getTileCacheMimeData')]
    public function testGetTileCacheMime($format, $expectedMime): void
    {
        $this->setLizmapServices(new lizmapServices(array(), (object) array(), false, '', null));
        $testContext = new ContextForTests();
        $wms = new WMSRequestForTests(new ProjectForOGCForTests($testContext), array(), null);
        $params = array('service' => 'WMS', 'request' => 'GetMap', 'format' => $format);

        // The tile is not in cache: the cache key is returned
        $key = $wms->getTileCache($params, 'tiles', true, false);
        $this->assertIsString($key);

        $testContext->setCache($key, 'tile content', null, 'tiles');
        $this->assertEquals(
            array('tile content', $expectedMime, 200, true),
            $wms->getTileCache($params, 'tiles', true, false)
        );
    }

    public static function getImageDataData()
    {
        return array(
            array('image/png', 'image/png', true),
            array('image/png; mode=8bit', 'image/png', true),
            array('image/webp', 'image/webp', true),
            array('image/jpeg', 'image/jpeg', false),
        );
    }

    /**
     * @dataProvider getImageDataData
     *
     * @param mixed $format
     * @param mixed $expectedMime
     * @param mixed $expectedTransparency
     */
    #[DataProvider('getImageDataData')]
    public function testGetImageData($format, $expectedMime, $expectedTransparency): void
    {
        if (!extension_loaded('gd') || ($expectedMime == 'image/webp' && !function_exists('imagewebp'))) {
            $this->markTestSkipped('gd is not able to handle '.$expectedMime);
        }

        // The image returned by QGIS Server: a tile of 256px with a buffer of 5px,
        // fully transparent except an opaque square in the top left corner
        $metatile = imagecreatetruecolor(266, 266);
        imagealphablending($metatile, false);
        imagesavealpha($metatile, true);
        imagefill($metatile, 0, 0, imagecolorallocatealpha($metatile, 0, 0, 0, 127));
        imagefilledrectangle($metatile, 0, 0, 132, 132, imagecolorallocate($metatile, 255, 0, 0));
        ob_start();
        if ($expectedMime == 'image/png') {
            imagepng($metatile);
        } elseif ($expectedMime == 'image/webp') {
            imagewebp($metatile);
        } else {
            imagejpeg($metatile);
        }
        $data = ob_get_clean();

        $this->setLizmapServices(new lizmapServices(array(), (object) array(), false, '', null));
        $wms = new WMSRequestForTests(new ProjectForOGCForTests(new ContextForTests()), array(), null);
        $tile = $wms->getImageDataForTests(
            $data,
            array('format' => $format),
            array('width' => 256, 'height' => 256),
            0,
            0
        );

        // The tile is cropped and keeps the requested image format
        $tileInfo = getimagesizefromstring($tile);
        $this->assertEquals($expectedMime, $tileInfo['mime']);
        $this->assertEquals(256, $tileInfo[0]);
        $this->assertEquals(256, $tileInfo[1]);

        // The transparency is kept if the image format supports it
        $image = imagecreatefromstring($tile);
        $this->assertEquals(0, (imagecolorat($image, 10, 10) >> 24) & 0x7F);
        $this->assertEquals($expectedTransparency ? 127 : 0, (imagecolorat($image, 200, 200) >> 24) & 0x7F);
    }

    public function testRegexpMediaUrls(): void
    {
        $testContext = new ContextForTests();
        $wms = new WMSRequestForTests(new ProjectForOGCForTests($testContext), array(), null);

        // src attribute for media directory
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/foo.bar"',
            $matches,
        );
        $this->assertCount(2, $matches);
        $this->assertEquals(
            'media/foo.bar',
            $matches[1],
        );
        // href attribute for media directory
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'href="media/foo.bar"',
            $matches,
        );
        $this->assertCount(2, $matches);
        $this->assertEquals(
            'media/foo.bar',
            $matches[1],
        );

        // src attribute for parent media directory
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="../media/foo.bar"',
            $matches,
        );
        $this->assertCount(3, $matches);
        $this->assertEquals(
            '../media/foo.bar',
            $matches[1],
        );

        // href attribute for parent media directory
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'href="../media/foo.bar"',
            $matches,
        );
        $this->assertCount(3, $matches);
        $this->assertEquals(
            '../media/foo.bar',
            $matches[1],
        );

        // multiple attributes like in a maptip
        $maptipValue = preg_replace_callback(
            $wms->getRegexpMediaUrlsForTests(),
            array($wms, 'replaceMediaPathByMediaUrlForTests'),
            '<a href="media/foo.bar"><img src="media/foo.bar"></a>',
        );
        $this->assertEquals(
            '<a href="getMedia?path=media/foo.bar"><img src="getMedia?path=media/foo.bar"></a>',
            $maptipValue,
        );

        // Accepted extensions with 2 characters
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/foobar.7z"',
            $matches,
        );
        $this->assertCount(2, $matches);
        $this->assertEquals(
            'media/foobar.7z',
            $matches[1],
        );

        // does not match directory
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/"',
            $matches,
        );
        $this->assertCount(0, $matches);
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/foo/bar/"',
            $matches,
        );
        $this->assertCount(0, $matches);
        // does not match no extension
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/foo/bar"',
            $matches,
        );
        $this->assertCount(0, $matches);
        // does not match only extension
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/.bar"',
            $matches,
        );
        $this->assertCount(0, $matches);
        // does not match extension with 1 character
        preg_match(
            $wms->getRegexpMediaUrlsForTests(),
            'src="media/foobar.z"',
            $matches,
        );
        $this->assertCount(0, $matches);
    }

    public static function matchCheckBoxStateData()
    {
        // getCheckBoxFieldsForLayer() stores the raw values from the .qgs file.
        // Empty strings signal a boolean DB field (no custom labels configured);
        // non-empty strings are user-configured text labels (exact match only).
        return array(
            // ── Exact match against user-configured states ─────────────────
            array('t', 't', 'f', 'checked'),
            array('f', 't', 'f', 'unchecked'),
            // ── Boolean fallback: both states empty → boolean DB field ──────
            // QGIS WMS serialises boolean fields as 'true'/'false'
            array('true', '', '', 'checked'),
            array('TRUE', '', '', 'checked'),
            array('t', '', '', 'checked'),
            array('1', '', '', 'checked'),
            array('yes', '', '', 'checked'),
            array('on', '', '', 'checked'),
            array('false', '', '', 'unchecked'),
            array('f', '', '', 'unchecked'),
            array('0', '', '', 'unchecked'),
            array('no', '', '', 'unchecked'),
            array('off', '', '', 'unchecked'),
            // Null-like (boolean field, no value stored)
            array('', '', '', 'unchecked'),
            array('null', '', '', 'unchecked'),
            array('()', '', '', 'unchecked'),
            // ── Fallback suppressed when custom states are configured ───────
            // A boolean-like value must NOT match when the field has text labels
            array('true', 't', 'f', null),
            array('t', 'Yes', 'No', null),
            array('1', 'on', 'off', null),
            // ── Unknown value with no configured states ─────────────────────
            array('maybe', '', '', null),
            array('2', '', '', null),
        );
    }

    /**
     * @dataProvider matchCheckBoxStateData
     *
     * @param mixed       $value
     * @param mixed       $checked
     * @param mixed       $unchecked
     * @param null|string $expected
     */
    #[DataProvider('matchCheckBoxStateData')]
    public function testMatchCheckBoxState($value, $checked, $unchecked, $expected): void
    {
        $result = WMSRequestForTests::matchCheckBoxStateForTests($value, $checked, $unchecked);
        $this->assertSame($expected, $result);
    }

    public static function applyCheckBoxesToFormPopupData()
    {
        // getCheckBoxFieldsForLayer() stores empty strings for boolean DB fields
        // (no custom text labels configured in QGIS). QGIS WMS serialises boolean
        // fields as 'true'/'false'; the boolean fallback in matchCheckBoxState()
        // handles this when both configured states are empty.
        $boolFields = array(
            'has_photo' => array('CheckedState' => '', 'UncheckedState' => ''),
            'bool_field' => array('CheckedState' => '', 'UncheckedState' => ''),
        );
        // Custom text labels: exact match only, boolean-like values must not match.
        $textFields = array(
            'status' => array('CheckedState' => 'Yes', 'UncheckedState' => 'No'),
        );

        $spanTrue = '<span id="dd_jforms_view_edition_has_photo" class="jforms-control-input">true</span>';
        $spanFalse = '<span id="dd_jforms_view_edition_has_photo" class="jforms-control-input">false</span>';
        $spanBoolTrue = '<span id="dd_jforms_view_edition_bool_field" class="jforms-control-input">true</span>';
        $spanCustomYes = '<span id="dd_jforms_view_edition_status" class="jforms-control-input">Yes</span>';
        $spanCustomFallback = '<span id="dd_jforms_view_edition_status" class="jforms-control-input">true</span>';
        $spanUnknownField = '<span id="dd_jforms_view_edition_other" class="jforms-control-input">true</span>';
        $spanUnknownValue = '<span id="dd_jforms_view_edition_has_photo" class="jforms-control-input">maybe</span>';

        $checkedHtml = '<input type="checkbox" disabled="disabled" checked="checked" class="lizmap-popup-checkbox-widget">';
        $uncheckedHtml = '<input type="checkbox" disabled="disabled" class="lizmap-popup-checkbox-widget">';

        return array(
            'WMS true → checked' => array(
                $spanTrue, $boolFields,
                '<span id="dd_jforms_view_edition_has_photo" class="jforms-control-input">'.$checkedHtml.'</span>',
            ),
            'WMS false → unchecked' => array(
                $spanFalse, $boolFields,
                '<span id="dd_jforms_view_edition_has_photo" class="jforms-control-input">'.$uncheckedHtml.'</span>',
            ),
            'bool_field true → checked' => array(
                $spanBoolTrue, $boolFields,
                '<span id="dd_jforms_view_edition_bool_field" class="jforms-control-input">'.$checkedHtml.'</span>',
            ),
            'custom Yes → checked' => array(
                $spanCustomYes, $textFields,
                '<span id="dd_jforms_view_edition_status" class="jforms-control-input">'.$checkedHtml.'</span>',
            ),
            'fallback suppressed for text field' => array(
                $spanCustomFallback, $textFields,
                $spanCustomFallback,
            ),
            'field not in checkBoxFields' => array(
                $spanUnknownField, $boolFields,
                $spanUnknownField,
            ),
            'value not recognised' => array(
                $spanUnknownValue, $boolFields,
                $spanUnknownValue,
            ),
            'empty html passthrough' => array('', $boolFields, ''),
            'empty fields passthrough' => array($spanTrue, array(), $spanTrue),
        );
    }

    /**
     * @dataProvider applyCheckBoxesToFormPopupData
     *
     * @param mixed $html
     * @param mixed $fields
     * @param mixed $expected
     */
    #[DataProvider('applyCheckBoxesToFormPopupData')]
    public function testApplyCheckBoxesToFormPopup($html, $fields, $expected): void
    {
        $wms = new WMSRequestForTests(new ProjectForOGCForTests(), array(), null);
        $result = $wms->applyCheckBoxesToFormPopupForTests($html, $fields);
        $this->assertSame($expected, $result);
    }

    public function testBuildAllFeaturesTableDataRowsAreRectangular(): void
    {
        // The features do not have the same empty fields: every row must still
        // hold one cell per column, otherwise DataTables raises
        // "Requested unknown parameter" on the popup compact table.
        $allFeatureAttributes = self::featureAttributes(array(
            array('idu' => '1', 'commune' => 'Weingarten', 'remark' => 'first', 'geometry' => 'POLYGON((0 0))'),
            array('idu' => '2', 'commune' => 'Weingarten', 'remark' => '', 'geometry' => 'POLYGON((1 1))'),
            array('idu' => '3', 'commune' => '', 'remark' => '', 'geometry' => 'POLYGON((2 2))'),
        ));

        list($columns, $rows) = WMSRequestForTests::buildAllFeaturesTableDataForTests($allFeatureAttributes);

        $this->assertSame(array('idu', 'commune', 'remark'), $columns);
        foreach ($rows as $row) {
            $this->assertSame($columns, array_keys($row));
        }
        $this->assertSame(array('idu' => '1', 'commune' => 'Weingarten', 'remark' => 'first'), $rows[0]);
        $this->assertSame(array('idu' => '2', 'commune' => 'Weingarten', 'remark' => ''), $rows[1]);
        $this->assertSame(array('idu' => '3', 'commune' => '', 'remark' => ''), $rows[2]);
    }

    public function testBuildAllFeaturesTableDataColumnsComeFromAllFeatures(): void
    {
        // The columns used to be read from the first feature only, so a value
        // only set on a following feature ended up in the wrong column.
        $allFeatureAttributes = self::featureAttributes(array(
            array('idu' => '1', 'remark' => ''),
            array('idu' => '2', 'remark' => 'only here'),
        ));

        list($columns, $rows) = WMSRequestForTests::buildAllFeaturesTableDataForTests($allFeatureAttributes);

        $this->assertSame(array('idu', 'remark'), $columns);
        $this->assertSame(array('idu' => '1', 'remark' => ''), $rows[0]);
        $this->assertSame(array('idu' => '2', 'remark' => 'only here'), $rows[1]);
    }

    public function testBuildAllFeaturesTableDataDiscardsEmptyAndInternalColumns(): void
    {
        // 'geometry' and 'maptip' are never displayed, and a field which is empty
        // for every feature is still dropped.
        $allFeatureAttributes = self::featureAttributes(array(
            array('idu' => '1', 'unused' => '', 'geometry' => 'POLYGON((0 0))', 'maptip' => '<p>tip</p>'),
            array('idu' => '2', 'unused' => '', 'geometry' => 'POLYGON((1 1))', 'maptip' => '<p>tip</p>'),
        ));

        list($columns, $rows) = WMSRequestForTests::buildAllFeaturesTableDataForTests($allFeatureAttributes);

        $this->assertSame(array('idu'), $columns);
        $this->assertSame(array(array('idu' => '1'), array('idu' => '2')), $rows);
    }

    /**
     * Data provider for testGmlFeatureInfoToAttributes.
     *
     * @return array GML responses of external WMS servers and the expected attributes
     */
    public static function getGmlFeatureInfoData(): array
    {
        $expected = array(
            array(
                array('name' => 'id', 'value' => '1'),
                array('name' => 'name', 'value' => 'Zone UA'),
            ),
        );

        // QGIS Server GML 2 feature collection, with a geometry and a layer name
        // which is not the one of the layer in the Lizmap project
        $qgis = '<?xml version="1.0" encoding="utf-8"?>
<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml" xmlns:qgs="http://qgis.org/gml">
  <gml:boundedBy><gml:Box srsName="EPSG:2154"><gml:coordinates>0,0 1,1</gml:coordinates></gml:Box></gml:boundedBy>
  <gml:featureMember>
    <qgs:Zonages_PLU fid="zonages.1">
      <gml:boundedBy><gml:Box><gml:coordinates>0,0 1,1</gml:coordinates></gml:Box></gml:boundedBy>
      <qgs:geometry><gml:Polygon><gml:outerBoundaryIs/></gml:Polygon></qgs:geometry>
      <qgs:id>1</qgs:id>
      <qgs:name>Zone UA</qgs:name>
    </qgs:Zonages_PLU>
  </gml:featureMember>
</wfs:FeatureCollection>';

        // MapServer output
        $mapserver = '<?xml version="1.0" encoding="UTF-8"?>
<msGMLOutput xmlns:gml="http://www.opengis.net/gml">
  <zonages_layer>
    <gml:name>zonages</gml:name>
    <zonages_feature>
      <gml:boundedBy><gml:Box><gml:coordinates>0,0 1,1</gml:coordinates></gml:Box></gml:boundedBy>
      <id>1</id>
      <name>Zone UA</name>
    </zonages_feature>
  </zonages_layer>
</msGMLOutput>';

        // GML 3.2 feature members (GeoServer like)
        $gml32 = '<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0" xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:plu="http://plu">
  <gml:featureMembers>
    <plu:zonages gml:id="zonages.1"><plu:id>1</plu:id><plu:name>Zone UA</plu:name></plu:zonages>
  </gml:featureMembers>
</wfs:FeatureCollection>';

        // WMS exception of an external server which does not know the layer
        $exception = '<?xml version="1.0" encoding="UTF-8"?>
<ServiceExceptionReport version="1.3.0" xmlns="http://www.opengis.net/ogc">
  <ServiceException code="LayerNotDefined">Could not find layer Zonages PLU</ServiceException>
</ServiceExceptionReport>';

        return array(
            'qgis' => array($qgis, $expected),
            'mapserver' => array($mapserver, $expected),
            'gml32' => array($gml32, $expected),
            'exception' => array($exception, array()),
            'empty collection' => array('<msGMLOutput xmlns:gml="http://www.opengis.net/gml"></msGMLOutput>', array()),
            'not xml' => array('<html><body>Internal error', array()),
            'empty' => array('', array()),
        );
    }

    /**
     * Test the extraction of the features from an external WMS GetFeatureInfo GML response.
     *
     * @param string $gml      The GML response
     * @param array  $expected The expected features attributes
     */
    #[DataProvider('getGmlFeatureInfoData')]
    public function testGmlFeatureInfoToAttributes($gml, $expected): void
    {
        $this->assertSame($expected, WMSRequestForTests::gmlFeatureInfoToAttributesForTests($gml));
    }

    /**
     * Build the feature attribute lists the way getFeatureInfo provides them.
     *
     * @param array $features list of arrays of fieldName => value
     *
     * @return array one SimpleXMLElement attribute list per feature
     */
    private static function featureAttributes($features)
    {
        $xml = '<GetFeatureInfoResponse>';
        foreach ($features as $index => $attributes) {
            $xml .= '<Feature id="'.$index.'">';
            foreach ($attributes as $name => $value) {
                $xml .= '<Attribute name="'.$name.'" value="'.htmlspecialchars($value, ENT_QUOTES).'"/>';
            }
            $xml .= '</Feature>';
        }
        $xml .= '</GetFeatureInfoResponse>';

        $allFeatureAttributes = array();
        foreach (new SimpleXMLElement($xml) as $feature) {
            $allFeatureAttributes[] = $feature->Attribute;
        }

        return $allFeatureAttributes;
    }
}
