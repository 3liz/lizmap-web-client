<?php

use Lizmap\Request;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
class ProxyTest extends TestCase
{
    public function setUp(): void
    {
        $appContext = new ContextForTests();
        Request\Proxy::setServices(new lizmapServices(array(), (object) array(), false, '', $appContext));
        Request\Proxy::setAppContext($appContext);
    }

    public static function getBuildData()
    {
        $requestXmlWMS = '  <getcapabilities service="wms"></getcapabilities>';
        $requestXmlWFS = '  <getcapabilities service="wfs"></getcapabilities>';
        $requestXmlWMTS = '  <getcapabilities service="wmts"></getcapabilities>';
        $paramsService = array(
            'service' => 'wms',
        );
        $paramsRequest = array(
            'request' => 'getcapabilities',
        );

        return array(
            array(null, $requestXmlWMS, Request\WMSRequest::class),
            array(null, $requestXmlWFS, Request\WFSRequest::class),
            array(null, $requestXmlWMTS, Request\WMTSRequest::class),
            array(array_merge($paramsRequest, $paramsService), null, Request\WMSRequest::class),
            array($paramsRequest, $requestXmlWMS, Request\WMSRequest::class),
            array($paramsService, $requestXmlWFS, Request\WFSRequest::class),
            array($paramsRequest, null, null),
            array($paramsService, null, Request\WMSRequest::class),
            array(null, null, null),
        );
    }

    /**
     * @dataProvider getBuildData
     *
     * @param mixed $params
     * @param mixed $requestXml
     * @param mixed $expectedClass
     */
    #[DataProvider('getBuildData')]
    public function testBuild($params, $requestXml, $expectedClass): void
    {
        $project = new ProjectForOGCForTests();
        $requestObj = Request\Proxy::build($project, $params, $requestXml);
        if (!$expectedClass) {
            $this->assertNull($requestObj);
        } else {
            $this->assertInstanceOf($expectedClass, $requestObj);
        }
    }

    public static function getNormalizeParamsData()
    {
        $paramsNormal = array(
            'service' => 'WMS',
            'request' => 'getcapabilities',
        );
        $expectedNormal = array(
            'request' => 'getcapabilities',
            'service' => 'WMS',
        );
        $paramsBlock = array(
            'service' => 'WMS',
            'action' => 'select',
            'repository' => 'montpellier',
        );
        $expectedBlock = array(
            'service' => 'WMS',
        );
        $paramsBbox = array(
            'service' => 'WMS',
            'bbox' => '0.0123456,1.654321,6.6543211,4.424242',
        );
        $expectedBbox = array(
            'bbox' => '0.012346,1.654321,6.654321,4.424242',
            'service' => 'WMS',
        );

        return array(
            array($paramsNormal, $expectedNormal),
            array($paramsBlock, $expectedBlock),
            array($paramsBbox, $expectedBbox),
        );
    }

    /**
     * @dataProvider getNormalizeParamsData
     *
     * @param mixed $params
     * @param mixed $expectedData
     */
    #[DataProvider('getNormalizeParamsData')]
    public function testNormalizeParams($params, $expectedData): void
    {
        $data = Request\Proxy::normalizeParams($params);
        $this->assertEquals($expectedData, $data);
    }

    public static function getConstructUrlData()
    {
        $paramsNormal = array(
            'service' => 'WMS',
            'request' => 'getmap',
        );
        $resultNormal = 'https://localhost?service=WMS&request=getmap';
        $paramsReplace = array(
            'service' => 'WMS',
            'request' => 'getmap',
            'test_replace' => 'other replace',
        );
        $resultReplace = 'https://localhost?service=WMS&request=getmap&test%5Freplace=other%20replace';
        $resultUrl = 'https://google.com?service=WMS&request=getmap';

        return array(
            array($paramsNormal, $resultNormal, null),
            array($paramsReplace, $resultReplace, null),
            array($paramsNormal, $resultUrl, 'https://google.com'),
        );
    }

    /**
     * @dataProvider getConstructUrlData
     *
     * @param mixed $params
     * @param mixed $expectedUrl
     * @param mixed $url
     */
    #[DataProvider('getConstructUrlData')]
    public function testConstructUrl($params, $expectedUrl, $url): void
    {
        $services = (object) array(
            'wmsServerURL' => 'https://localhost',
        );
        $result = Request\Proxy::constructUrl($params, $services, $url);
        $this->assertEquals($expectedUrl, $result);
    }

    public static function getIsAllowedRemoteUrlData()
    {
        return array(
            // Allowed: public and private (RFC1918) hosts over http(s).
            // Private ranges stay allowed because internal WMS servers are legitimate.
            array('https://8.8.8.8/wms', true),
            array('http://10.0.0.5/wms', true),
            array('https://192.168.1.10/ows', true),
            array('http://172.16.5.5/', true),
            // Refused scheme
            array('file:///etc/passwd', false),
            array('ftp://8.8.8.8/', false),
            array('gopher://8.8.8.8/', false),
            // Refused: loopback, link-local (cloud metadata), unspecified
            array('http://127.0.0.1/', false),
            array('http://[::1]/', false),
            array('http://169.254.169.254/latest/meta-data/', false),
            array('http://0.0.0.0/', false),
            // Malformed input
            array('not a url', false),
            array('', false),
        );
    }

    /**
     * @dataProvider getIsAllowedRemoteUrlData
     *
     * @param mixed $url
     * @param mixed $expected
     */
    #[DataProvider('getIsAllowedRemoteUrlData')]
    public function testIsAllowedRemoteUrl($url, $expected): void
    {
        $this->assertSame($expected, Request\Proxy::isAllowedRemoteUrl($url));
    }

    public static function getBuildOptionsData()
    {
        $optionsStr = 'proxyHttp';
        $options = array(
            'method' => 'POST',
            'referer' => 'referer',
        );
        $expectedStr = array(
            'method' => 'POST',
            'referer' => '',
            'headers' => array(),
            'proxyHttpBackend' => 'proxyHttp',
            'debug' => 'on',
            'body' => '',
        );
        $expectedNull = array(
            'method' => 'POST',
            'referer' => '',
            'headers' => array(),
            'proxyHttpBackend' => 'proxy',
            'debug' => 'on',
            'body' => '',
        );
        $expectedArray = array(
            'method' => 'POST',
            'referer' => 'referer',
            'headers' => array(),
            'proxyHttpBackend' => 'proxy',
            'debug' => 'off',
            'body' => '',
        );

        return array(
            array($optionsStr, 'post', 'on', $expectedStr),
            array(null, 'post', 'on', $expectedNull),
            array($options, 'post', 'on', $expectedArray),
        );
    }

    /**
     * @dataProvider getBuildOptionsData
     *
     * @param mixed $options
     * @param mixed $method
     * @param mixed $debug
     * @param mixed $expectedResult
     */
    #[DataProvider('getBuildOptionsData')]
    public function testBuildOptions($options, $method, $debug, $expectedResult): void
    {
        $services = (object) array(
            'proxyHttpBackend' => 'proxy',
            'debugMode' => 'off',
        );
        ProxyForTests::setServices($services);
        $result = ProxyForTests::buildOptionsForTest($options, $method, $debug);
        $this->assertEquals($expectedResult, $result);
    }

    public static function getBuildHeadersData()
    {
        $options1 = array(
            'method' => 'get',
            'headers' => array(),
            'body' => '',
        );
        $expectedHeaders1 = array(
            'Connection' => 'close',
            'User-Agent' => ini_get('user_agent') ?: 'Lizmap',
            'Accept' => '*/*',
            'X-Lizmap-User' => '',
            'X-Lizmap-User-Groups' => '',
        );
        $options2 = array(
            'method' => 'post',
            'headers' => array('test' => 'test'),
            'body' => '',
        );
        $expectedHeaders2 = array(
            'Connection' => 'close',
            'User-Agent' => ini_get('user_agent') ?: 'Lizmap',
            'Accept' => '*/*',
            'Content-type' => 'application/x-www-form-urlencoded',
            'test' => 'test',
            'X-Lizmap-User' => '',
            'X-Lizmap-User-Groups' => '',
        );
        $options3 = array(
            'method' => 'post',
            'headers' => array(),
            'body' => 'not empty',
            'loginFilteredOverride' => 'test login filter',
        );
        $expectedHeaders3 = array(
            'Connection' => 'close',
            'User-Agent' => ini_get('user_agent') ?: 'Lizmap',
            'Accept' => '*/*',
            'Content-type' => 'application/x-www-form-urlencoded',
            'X-Lizmap-Override-Filter' => 'test login filter',
            'X-Lizmap-User' => '',
            'X-Lizmap-User-Groups' => '',
        );
        $options4 = array(
            'method' => 'post',
            'headers' => array(),
            'body' => 'not empty',
            'loginFilteredOverride' => true,
        );
        $expectedHeaders4 = array(
            'Connection' => 'close',
            'User-Agent' => ini_get('user_agent') ?: 'Lizmap',
            'Accept' => '*/*',
            'Content-type' => 'application/x-www-form-urlencoded',
            'X-Lizmap-Override-Filter' => 'true',
            'X-Lizmap-User' => '',
            'X-Lizmap-User-Groups' => '',
        );
        $options5 = array(
            'method' => 'post',
            'headers' => array(),
            'body' => 'not empty',
            'loginFilteredOverride' => 0,
        );
        $expectedHeaders5 = array(
            'Connection' => 'close',
            'User-Agent' => ini_get('user_agent') ?: 'Lizmap',
            'Accept' => '*/*',
            'Content-type' => 'application/x-www-form-urlencoded',
            'X-Lizmap-Override-Filter' => '0',
            'X-Lizmap-User' => '',
            'X-Lizmap-User-Groups' => '',
        );

        return array(
            array($options1, $expectedHeaders1, ''),
            array($options2, $expectedHeaders2, 'test=test', 'http://localhost'),
            array($options3, $expectedHeaders3, 'not empty'),
            array($options4, $expectedHeaders4, 'not empty'),
            array($options5, $expectedHeaders5, 'not empty'),
        );
    }

    /**
     * @dataProvider getBuildHeadersData
     *
     * @param mixed      $options
     * @param mixed      $expectedHeaders
     * @param mixed      $expectedBody
     * @param null|mixed $expectedUrl
     */
    #[DataProvider('getBuildHeadersData')]
    public function testBuildHeaders($options, $expectedHeaders, $expectedBody, $expectedUrl = null): void
    {
        $url = 'http://localhost?test=test';
        ProxyForTests::setServices((object) array('wmsServerURL' => 'http://localhost', 'wmsServerHeaders' => array()));
        list($url, $result) = ProxyForTests::buildHeadersForTests($url, $options);
        foreach ($expectedHeaders as $header => $value) {
            $this->assertArrayHasKey($header, $result['headers']);
            $this->assertEquals($value, $result['headers'][$header]);
        }
        $this->assertArrayHasKey('X-Request-Id', $result['headers']);
        $this->assertStringStartsWith('cli', $result['headers']['X-Request-Id']);
        $this->assertEquals($expectedBody, $result['body']);
        if ($expectedUrl) {
            $this->assertEquals($expectedUrl, $url);
        }
    }

    /**
     * Provide POST options with a Content-Type header, whatever its case, and the expected Content-Type.
     *
     * @return array the options, the expected Content-Type and the expected body
     */
    public static function getBuildHeadersContentTypeData()
    {
        return array(
            // OGC XML request: the Content-Type is kept
            array(
                array('method' => 'post', 'headers' => array('Content-Type' => 'text/xml'), 'body' => '<xml/>'),
                'text/xml',
                '<xml/>',
            ),
            array(
                array('method' => 'post', 'headers' => array('content-type' => 'text/xml'), 'body' => '<xml/>'),
                'text/xml',
                '<xml/>',
            ),
            // Without body, the parameters of the URL are sent as a form
            array(
                array('method' => 'post', 'headers' => array('Content-Type' => 'text/xml'), 'body' => ''),
                'application/x-www-form-urlencoded',
                'test=test',
            ),
        );
    }

    /**
     * The Content-Type header is never sent twice, whatever the case of its name.
     *
     * @param array  $options             The request options
     * @param string $expectedContentType The expected Content-Type
     * @param string $expectedBody        The expected body
     */
    #[DataProvider('getBuildHeadersContentTypeData')]
    public function testBuildHeadersContentType($options, $expectedContentType, $expectedBody): void
    {
        $url = 'http://localhost?test=test';
        ProxyForTests::setServices((object) array('wmsServerURL' => 'http://localhost', 'wmsServerHeaders' => array()));
        list($url, $result) = ProxyForTests::buildHeadersForTests($url, $options);

        // Only one Content-Type header, with the expected value
        $contentTypes = array_filter(
            $result['headers'],
            fn ($name): bool => strcasecmp($name, 'Content-Type') === 0,
            ARRAY_FILTER_USE_KEY
        );
        $this->assertCount(1, $contentTypes);
        $this->assertEquals($expectedContentType, reset($contentTypes));
        $this->assertEquals($expectedBody, $result['body']);
    }

    public static function getUserHttpHeadersData()
    {
        return array(
            array(false, null, null, '', ''),
            array(true, array('login' => 'alagroy-'), array('admin'), 'alagroy-', 'admin'),
            array(true, array('login' => 'alagroy-'), array('admin', 'users'), 'alagroy-', 'admin, users'),
        );
    }

    /**
     * @dataProvider getUserHttpHeadersData
     *
     * @param mixed $connected
     * @param mixed $userSession
     * @param mixed $userGroups
     * @param mixed $expectedUser
     * @param mixed $expectedGroups
     */
    #[DataProvider('getUserHttpHeadersData')]
    public function testUserHttpHeader($connected, $userSession, $userGroups, $expectedUser, $expectedGroups): void
    {
        $contextResult = array(
            'userIsConnected' => $connected,
            'userSession' => (object) $userSession,
            'groups' => $userGroups,
        );
        $testContext = new ContextForTests();
        $testContext->setResult($contextResult);
        ProxyForTests::setAppContext($testContext);
        $userHeaders = ProxyForTests::userHttpHeadersForTests();
        $this->assertEquals($expectedUser, $userHeaders['X-Lizmap-User']);
        $this->assertEquals($expectedGroups, $userHeaders['X-Lizmap-User-Groups']);
    }
}
