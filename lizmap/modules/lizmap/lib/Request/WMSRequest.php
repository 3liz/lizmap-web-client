<?php

/**
 * Manage OGC request.
 *
 * @author    3liz
 * @copyright 2015 3liz
 *
 * @see      http://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */

namespace Lizmap\Request;

use Lizmap\App;
use Lizmap\App\WktTools;
use Lizmap\Project\Project;
use Lizmap\Project\Qgis;
use Lizmap\Project\UnknownLizmapProjectException;

/**
 * @see https://en.wikipedia.org/wiki/Web_Map_Service.
 */
class WMSRequest extends OGCRequest
{
    protected $tplExceptions = 'lizmap~wms_exception';

    protected static $regexp_media_urls = '#["\']((\.\./)?media/.+?\.\w{2,10})["\']{1}#';

    private $forceRequest = false;

    public function getForceRequest()
    {
        return $this->forceRequest;
    }

    public function setForceRequest($forced)
    {
        return $this->forceRequest = $forced;
    }

    /**
     * Get the WMS request parameters, with the Lizmap extra parameters.
     *
     * The filter by login is not added to the FILTER parameter: it is applied
     * by the lizmap_server plugin of QGIS Server, with the user and the groups
     * given in the Lizmap extra parameters.
     *
     * @return array the WMS request parameters
     */
    public function parameters()
    {
        return parent::parameters();
    }

    /**
     * @return OGCResponse
     *
     * @see https://en.wikipedia.org/wiki/Web_Map_Service#Requests.
     */
    protected function process_getcapabilities()
    {
        $version = $this->param('version');
        // force version if noy defined
        if (!$version) {
            $this->params['version'] = '1.3.0';
        }
        $result = parent::process_getcapabilities();

        $data = $result->data;
        if (empty($data) or floor($result->code / 100) >= 4) {
            if (empty($data)) {
                \lizmap::getAppContext()->logMessage(
                    'Error in project '.$this->repository->getKey().'/'.$this->project->getKey().': GetCapabilities empty data',
                    'lizmapadmin'
                );
            } else {
                \lizmap::getAppContext()->logMessage(
                    'Error in project '.$this->repository->getKey().'/'.$this->project->getKey().': GetCapabilities result code: '.$result->code,
                    'lizmapadmin'
                );
            }
            \jMessage::add('Server Error !', 'Error');

            return $this->serviceException();
        }

        if (preg_match('#ServiceExceptionReport#i', $data)) {
            return $result;
        }

        // Remove no interoperable elements
        $data = preg_replace('@<GetPrint[^>]*?>.*?</GetPrint>@si', '', $data);
        $data = preg_replace('@<ComposerTemplates[^>]*?>.*?</ComposerTemplates>@si', '', $data);

        // Replace qgis server url in the XML (hide real location)

        if (preg_match('@WMS_Capabilities@i', $data)) {
            // Update namespace and add VERSION to GetSchemaExtension request
            $schemaLocation = 'http://www.opengis.net/wms';
            $schemaLocation .= ' http://schemas.opengis.net/wms/1.3.0/capabilities_1_3_0.xsd';
            $schemaLocation .= ' http://www.opengis.net/sld';
            $schemaLocation .= ' http://schemas.opengis.net/sld/1.1.0/sld_capabilities.xsd';
            $schemaLocation .= ' http://www.qgis.org/wms';

            $sUrl = \jUrl::getFull(
                'lizmap~service:index',
                array(
                    'repository' => $this->repository->getKey(),
                    'project' => $this->project->getKey(),
                    'SERVICE' => 'WMS',
                    'VERSION' => '1.3.0',
                    'REQUEST' => 'GetSchemaExtension',
                )
            );
            $schemaLocation .= ' '.str_replace('&', '&amp;', $sUrl);

            $data = preg_replace('@xsi:schemaLocation=".*?"@si', 'xsi:schemaLocation="'.$schemaLocation.'"', $data);
            if (!preg_match('@xmlns:qgs@i', $data)) {
                $data = preg_replace('@xmlns="http://www.opengis.net/wms"@', 'xmlns="http://www.opengis.net/wms" xmlns:qgs="http://www.qgis.org/wms"', $data);
                $data = preg_replace('@GetStyles@', 'qgs:GetStyles', $data);
            }
            if (!preg_match('@xmlns:sld@i', $data)) {
                $data = preg_replace('@xmlns="http://www.opengis.net/wms"@', 'xmlns="http://www.opengis.net/wms" xmlns:sld="http://www.opengis.net/sld"', $data);
                $data = preg_replace('@GetLegendGraphic@', 'sld:GetLegendGraphic', $data);
            }
        }

        // INSERT MaxWidth and MaxHeight
        $dimensions = array('Width', 'Height');
        foreach ($dimensions as $d) {
            if (!preg_match('@Service>.*?Max'.$d.'.*?</Service@si', $data)) {
                $matches = array();
                if (preg_match('@Service>(.*?)</Service@si', $data, $matches)) {
                    $sUpdate = $matches[1].'<Max'.$d.'>3000</Max'.$d.">\n ";
                    $data = str_replace($matches[1], $sUpdate, $data);
                }
            }
        }

        return new OGCResponse($result->code, $result->mime, $data, $result->cached);
    }

    /**
     * @return OGCResponse
     */
    protected function process_getcontext()
    {
        // Get remote data
        $response = $this->request();

        // Replace qgis server url in the XML (hide real location)
        $sUrl = $this->appContext->getFullUrl(
            'lizmap~service:index',
            array('repository' => $this->repository->getKey(), 'project' => $this->project->getKey())
        );
        $sUrl = str_replace('&', '&amp;', $sUrl);
        $data = $response->data;
        $data = preg_replace('/xlink\:href=".*"/', 'xlink:href="'.$sUrl.'"', $data);

        return new OGCResponse($response->code, $response->mime, $data, $response->cached);
    }

    /**
     * @return OGCResponse
     */
    protected function process_getschemaextension()
    {
        $data = '<?xml version="1.0" encoding="UTF-8"?>
<schema xmlns="http://www.w3.org/2001/XMLSchema" xmlns:wms="http://www.opengis.net/wms" xmlns:qgs="http://www.qgis.org/wms" targetNamespace="http://www.qgis.org/wms" elementFormDefault="qualified" version="1.0.0">
  <import namespace="http://www.opengis.net/wms" schemaLocation="http://schemas.opengis.net/wms/1.3.0/capabilities_1_3_0.xsd"/>
  <element name="GetPrint" type="wms:OperationType" substitutionGroup="wms:_ExtendedOperation" />
  <element name="GetPrintAtlas" type="wms:OperationType" substitutionGroup="wms:_ExtendedOperation" />
  <element name="GetStyles" type="wms:OperationType" substitutionGroup="wms:_ExtendedOperation" />
</schema>';

        return new OGCResponse(200, 'text/xml', $data);
    }

    /**
     * @return OGCResponse
     *
     * @see https://en.wikipedia.org/wiki/Web_Map_Service#Requests.
     */
    protected function process_getmap()
    {
        if (!$this->checkMaximumWidthHeight()) {
            \jMessage::add('The requested map size is too large', 'Size error');

            return $this->serviceException();
        }

        return $this->getMapData($this->project, $this->parameters(), $this->forceRequest);
    }

    /**
     * Check both the height and width values are valid.
     *
     * @return bool
     */
    protected function checkMaximumWidthHeight()
    {
        $max = $this->project->getWMSMaxWidth();
        if (!$max) {
            $max = $this->services->wmsMaxWidth ?: 3000;
        }
        $dim = $this->param('width');
        if ($dim == null || !is_numeric($dim) || intval($dim) > $max) {
            return false;
        }

        $max = $this->project->getWMSMaxHeight();
        if (!$max) {
            $max = $this->services->wmsMaxHeight ?: 3000;
        }
        $dim = $this->param('height');

        return !($dim == null || !is_numeric($dim) || intval($dim) > $max);
    }

    /**
     * @return OGCResponse
     *
     * @see https://en.wikipedia.org/wiki/Web_Map_Service#Requests.
     */
    protected function process_getlegendgraphics()
    {
        // The right request name is GetLegendGraphic not GetLegendGraphics
        $this->params['request'] = 'getlegendgraphic';

        return $this->process_getlegendgraphic();
    }

    protected function process_getlegendgraphic()
    {
        $layers = $this->param('layers', $this->param('layer', ''));
        $layers = explode(',', $layers);
        if (count($layers) == 1) {
            $layerName = $layers[0];
            $layer = $this->project->findLayerByAnyName($layerName);
            if ($layer && property_exists($layer, 'showFeatureCount') && $layer->showFeatureCount == 'True') {
                $this->params['showFeatureCount'] = 'True';
            }
        }
        if ($this->param('format') == 'application/json') {
            if ($this->param('force_qgis', '') == '1') {
                // check if we want to get the QGIS version to make tests
                return $this->request(true);
            }
            // The root response
            $legends = array(
                'nodes' => array(),
                'title' => '',
            );
            // If only one layer do not change the request
            if (count($layers) == 1) {
                $appContext = $this->appContext;
                // Get cached session
                // the cache should be unique between each user/service because the
                // request content depends on rights of the user
                $key = session_id().'-'.$this->param('service');
                $version = $this->param('version');
                if ($version) {
                    $key .= '-'.$version;
                }
                $key .= '-'.$this->param('layers', $this->param('layer', ''));
                $key .= '-'.$this->param('styles', $this->param('style', ''));
                if ($appContext->UserIsConnected()) {
                    $juser = $appContext->getUserSession();
                    $key .= '-'.$juser->login;
                }
                $key = 'getlegendgraphic-'.sha1($key);
                $cached = false;

                try {
                    $cached = $this->project->getCacheHandler()->getProjectRelatedDataCache($key);
                } catch (\Exception $e) {
                    // if qgisprojects profile does not exist, or if there is an
                    // other error about the cache, let's log it
                    \lizmap::getAppContext()->logException($e, 'error');
                }
                // return cached data
                if ($cached !== false) {
                    return new OGCResponse($cached['code'], $cached['mime'], $cached['data'], true);
                }

                $result = $this->request(true);
                if ($result->code == 200) {
                    $layer = $this->project->findLayerByAnyName($layerName);
                    $nodes = json_decode($result->data)->nodes;
                    if (!$nodes) {
                        return $result;
                    }
                    // Rework nodes
                    if ($layer->groupAsLayer == 'True' | $layer->type == 'group') {
                        // Create a dedicated node for group
                        $legends['nodes'] = array(array(
                            'nodes' => $nodes,
                            'type' => 'group',
                            'name' => $layerName,
                            'title' => $layer->title ? $layer->title : $layer->name,
                            'layerName' => $layer->name,
                        ));
                    } else {
                        // Add name to the layer node
                        $node = $nodes[0];
                        $node->name = $layerName;
                        $node->layerName = $layer->name;
                        $legends['nodes'][] = $node;
                    }

                    $cachedContent = array(
                        'code' => 200,
                        'mime' => 'application/json',
                        'data' => json_encode($legends),
                    );
                    $cached = $this->project->getCacheHandler()->setProjectRelatedDataCache($key, $cachedContent, 3600);

                    return new OGCResponse(200, 'application/json', json_encode($legends));
                }

                return $result;
            }
            // Else split the request into 1 request per layer
            $styles = $this->param('styles', $this->param('style', ''));
            $styles = explode(',', $styles);
            // Check styles is well defined
            if (count($styles) != 1 && count($styles) != count($layers)) {
                // if the number of styles and layers is not the same
                // add empty string in styles
                foreach ($layers as $idx => $layerName) {
                    if ($idx + 1 <= count($layers)) {
                        continue;
                    }
                    $styles[] = '';
                }
            }

            // Prepare parameters
            $singleLayerParams = array_merge(array(), $this->params);
            if (array_key_exists('layers', $singleLayerParams)) {
                unset($singleLayerParams['layers']);
            }
            if (array_key_exists('layer', $singleLayerParams)) {
                unset($singleLayerParams['layer']);
            }
            if (array_key_exists('styles', $singleLayerParams)) {
                unset($singleLayerParams['styles']);
            }
            if (array_key_exists('style', $singleLayerParams)) {
                unset($singleLayerParams['style']);
            }

            // The order in the response is the reverse of the parameters
            $layers = array_reverse($layers);
            $styles = array_reverse($styles);

            // Loop through layers
            foreach ($layers as $idx => $layerName) {
                $style = $styles[$idx];
                $singleLayerParams['layer'] = $layerName;
                $singleLayerParams['styles'] = $style;

                // Perform the request
                $singleRequest = Proxy::build($this->project, $singleLayerParams);
                $result = $singleRequest->process();
                if ($result->code != 200) {
                    // The request failed
                    // return the result
                    return $result;
                }
                $nodes = json_decode($result->data)->nodes;
                if ($nodes) {
                    $legends['nodes'][] = $nodes[0];
                }
            }

            return new OGCResponse(200, 'application/json', json_encode($legends));
        }

        // Get remote data
        return $this->request(true);
    }

    /**
     * @return OGCResponse
     *
     * @see https://en.wikipedia.org/wiki/Web_Map_Service#Requests.
     */
    protected function process_getfeatureinfo()
    {
        $queryLayers = $this->param('query_layers');
        // QUERY_LAYERS is mandatory
        if (!$queryLayers) {
            \jMessage::add('The QUERY_LAYERS parameter is missing.', 'MissingParameterValue');

            return $this->serviceException();
        }

        // We split layers in two groups. First contains external WMS, second contains QGIS layers
        $queryLayers = explode(',', $queryLayers);
        $externalWMSConfigLayers = array();
        $qgisQueryLayers = array();
        foreach ($queryLayers as $queryLayer) {
            $configLayer = $this->project->findLayerByAnyName($queryLayer);
            if (!$configLayer) {
                \jMessage::add('The QUERY_LAYERS parameter contain unknown layer.', 'BadRequest');

                return $this->serviceException();
            }
            if (property_exists($configLayer, 'externalAccess')
                && $configLayer->externalAccess != 'False'
                && property_exists($configLayer->externalAccess, 'url')
            ) {
                $externalWMSConfigLayers[] = $configLayer;
            } else {
                $qgisQueryLayers[] = $queryLayer;
            }
        }

        // Query each external WMS layer directly. A failing external server
        // only removes its own popup, it never blocks the other layers.
        $rep = '';
        foreach ($externalWMSConfigLayers as $configLayer) {
            $rep .= $this->getExternalWmsFeatureInfo($configLayer);
        }

        // Only external WMS layers have been queried: QGIS Server must not be
        // requested with an empty QUERY_LAYERS parameter.
        if (count($qgisQueryLayers) == 0) {
            return new OGCResponse(200, 'text/html', $rep, false);
        }

        $toHtml = ($this->param('info_format') == 'text/html');
        if ($toHtml) {
            $this->params['info_format'] = 'text/xml';
        }

        // Request the feature display name only when the client asks for it
        if ($this->param('with_display_name') === 'true') {
            $this->params['with_display_name'] = 'true';
        } else {
            unset($this->params['with_display_name']);
        }

        // force layers
        $this->params['query_layers'] = implode(',', $qgisQueryLayers);
        $this->params['layers'] = implode(',', $qgisQueryLayers);

        // Always request maptip to QGIS server so we can decide if to use it later
        $this->params['with_maptip'] = 'true';
        // Always request geometry to QGIS server so we can decide if to use it later
        $this->params['with_geometry'] = 'true';
        // Starting from LWC 3.10.0, we need to request the maptip with Bootstrap 5
        // TODO, remove later when the lizmapWebClientTargetVersion=30800 because all projects will be migrated.
        $this->params['CSS_FRAMEWORK'] = 'BOOTSTRAP5';

        // Get remote data
        $response = $this->request(true);

        // A cascaded WMS layer (QGIS layer with a remote WMS datasource) can make
        // the whole QGIS Server request fail, for instance when the remote server
        // does not know the layer or when the layer is not queryable.
        // Then query again the other layers only.
        if ($response->code >= 400) {
            $otherQueryLayers = array_values(array_filter(
                $qgisQueryLayers,
                function ($layerName) {
                    return !$this->isCascadedWmsLayer($layerName);
                }
            ));
            if (count($otherQueryLayers) > 0 && count($otherQueryLayers) < count($qgisQueryLayers)) {
                Proxy::getAppContext()->logMessage(
                    'GetFeatureInfo failed with cascaded WMS layers ('
                    .implode(', ', array_diff($qgisQueryLayers, $otherQueryLayers))
                    .'), the request is sent again without them.',
                    'lizmapadmin'
                );
                $this->params['query_layers'] = implode(',', $otherQueryLayers);
                $this->params['layers'] = implode(',', $otherQueryLayers);
                $response = $this->request(true);
            }
        }

        // Do not lose the popups of the external WMS layers if QGIS Server failed
        if ($response->code >= 400 && $rep !== '') {
            Proxy::getAppContext()->logMessage(
                'GetFeatureInfo failed on QGIS Server for the layers '
                .$this->params['query_layers'].' (HTTP code '.$response->code
                .'), only the external WMS popups are returned.',
                'lizmapadmin'
            );

            return new OGCResponse(200, 'text/html', $rep, false);
        }

        $code = $response->code;
        $mime = $response->mime;
        $data = $response->data;

        // Get HTML content if needed
        if ($toHtml and preg_match('#/xml#', $mime)) {
            $rep .= $this->gfiXmlToHtml($data);
            $mime = 'text/html';
        } else {
            $rep .= $data;
        }

        return new OGCResponse($code, $mime, $rep, $response->cached);
    }

    /**
     * @return OGCResponse
     */
    protected function process_getprint()
    {
        // Get remote data
        return $this->request(true);
    }

    /**
     * @return OGCResponse
     */
    protected function process_getprintatlas()
    {
        // Trigger optional actions by other modules
        // For example, cadastre module can create a file
        $eventParams = array(
            'params' => $this->params,
            'repository' => $this->repository->getKey(),
            'project' => $this->project->getKey(),
        );
        $this->appContext->eventNotify('BeforePdfCreation', $eventParams);

        // Get remote data
        return $this->request(true);
    }

    /**
     * @return OGCResponse
     *
     * @see https://en.wikipedia.org/wiki/Web_Map_Service#Requests.
     */
    protected function process_getstyles()
    {

        // Get remote data
        return $this->request(true);
    }

    /**
     * @param mixed $tplName
     * @param mixed $layerName
     * @param mixed $layerId
     * @param mixed $layerTitle
     * @param mixed $params
     *
     * @return string
     */
    protected function getViewTpl($tplName, $layerName, $layerId, $layerTitle, $params = array())
    {
        $tpl = new \jTpl();
        $tpl->assign('layerName', $layerName);
        $tpl->assign('layerId', $layerId);
        $tpl->assign('layerTitle', $layerTitle);
        $tpl->assign('repository', $this->repository->getKey());
        $tpl->assign('project', $this->project->getKey());
        foreach ($params as $key => $value) {
            $tpl->assign($key, $value);
        }

        return $tpl->fetch($tplName, 'html');
    }

    /**
     * gfiXmlToHtml : return HTML for the getFeatureInfo XML.
     *
     * @param string $xmlData XML data from getFeatureInfo
     *
     * @return string feature Info in HTML format
     */
    protected function gfiXmlToHtml($xmlData)
    {
        $xml = $this->loadXmlString($xmlData, 'getFeatureInfoHtml');

        if (!$xml || !$xml->Layer) {
            return '';
        }

        // Get optional parameter fid
        $filterFid = null;
        $fid = $this->param('fid');
        if ($fid) {
            $expFid = explode('.', $fid);
            if (count($expFid) == 2) {
                $filterFid = array();
                $filterFid[$expFid[0]] = $expFid[1];
            }
        }

        // Loop through the layers
        $content = array();

        foreach ($xml->Layer as $layer) {
            $layerName = (string) $layer['name'];
            $configLayer = $this->project->findLayerByAnyName($layerName);
            if ($configLayer == null) {
                continue;
            }

            // Avoid layer if no popup asked by the user for it
            // or if no popup property
            // or if no edition
            $returnPopup = false;
            if (property_exists($configLayer, 'popup') && $configLayer->popup == 'True') {
                $returnPopup = true;
            }

            if (!$returnPopup) {
                $editionLayer = $this->project->findEditionLayerByLayerId($configLayer->id);
                if ($editionLayer != null
                    && ($editionLayer->capabilities->modifyGeometry == 'True'
                    || $editionLayer->capabilities->modifyAttribute == 'True'
                    || $editionLayer->capabilities->deleteFeature == 'True')
                ) {
                    $returnPopup = true;
                }
            }

            if (!$returnPopup) {
                continue;
            }

            // Get layer title
            $layerTitle = $configLayer->title;
            $layerId = $configLayer->id;

            if ($layer->Feature && count($layer->Feature) > 0) {
                $content = array_merge(
                    $content,
                    $this->gfiVectorXmlToHtml($layerId, $layerName, $layerTitle, $layer, $configLayer, $filterFid)
                );
            }

            // Raster Popup
            if ($layer->Attribute && count($layer->Attribute) > 0) {
                $content[] = $this->gfiRasterXmlToHtml($layerId, $layerName, $layerTitle, $layer);
            }
        } // loop layers

        $content = array_reverse($content);

        return implode("\n", $content);
    }

    /**
     * gfiVectorXmlToHtml : return Vector HTML for the getFeatureInfo XML.
     *
     * @param string            $layerId
     * @param string            $layerName
     * @param string            $layerTitle
     * @param \SimpleXmlElement $layer
     * @param object            $configLayer
     * @param array             $filterFid
     *
     * @return array Vector features Info in HTML format
     */
    protected function gfiVectorXmlToHtml($layerId, $layerName, $layerTitle, $layer, $configLayer, $filterFid)
    {
        $content = array();
        $popupClass = $this->appContext->getClassService('view~popup');

        $remoteStorageProfile = RemoteStorageRequest::getProfile('webdav');

        // Fields configured in QGIS with a CheckBox edit widget: rendered as
        // actual checkboxes in the auto popup, mirroring the editing form.
        $checkBoxFields = $this->getCheckBoxFieldsForLayer($layerId);

        // Get the template for the popup content
        $templateConfigured = false;
        $popupTemplate = '';
        if (property_exists($configLayer, 'popupTemplate')) {
            // Get template content
            $popupTemplate = (string) trim($configLayer->popupTemplate);
            // Use it if not empty

            if (!empty($popupTemplate)) {
                $templateConfigured = true;
                // first replace all "media/bla/bla/media.ext" by full url
                $popupTemplate = preg_replace_callback(
                    self::$regexp_media_urls,
                    array($this, 'replaceMediaPathByMediaUrl'),
                    $popupTemplate
                );

                // replace webdav url, if any
                if ($remoteStorageProfile) {
                    $popupTemplate = $this->replaceWebDavPathByMediaUrl($popupTemplate, $remoteStorageProfile['baseUri']);
                }
                // Replace : html encoded chars to let further regexp_replace find attributes
                $popupTemplate = str_replace(array('%24', '%7B', '%7D'), array('$', '{', '}'), $popupTemplate);
            }
        }

        // Loop through the features
        $popupMaxFeatures = 10;
        if (property_exists($configLayer, 'popupMaxFeatures') && is_numeric($configLayer->popupMaxFeatures)) {
            $popupMaxFeatures = $configLayer->popupMaxFeatures + 0;
        }
        $layerFeaturesCounter = 0;
        $allFeatureAttributes = array();
        $allFeatureToolbars = array();

        foreach ($layer->Feature as $feature) {
            $id = (string) $feature['id'];
            // Optionally filter by feature id
            if ($filterFid
                && isset($filterFid[$configLayer->name])
                && $filterFid[$configLayer->name] != $id
            ) {
                continue;
            }

            if ($layerFeaturesCounter == $popupMaxFeatures) {
                break;
            }
            ++$layerFeaturesCounter;

            // Hidden input containing layer id and feature id
            // TODO Deprecated, it will be removed later
            // Use data-attributes in the parent div instead
            $hiddenFeatureId = '<input type="hidden" value="'.$layerId.'.'.$id.'" class="lizmap-popup-layer-feature-id"/>'.PHP_EOL;

            $popupFeatureContent = $this->getViewTpl('view~popupDefaultContent', $layerName, $layerId, $layerTitle, array(
                'featureId' => $id,
                'attributes' => $feature->Attribute,
                'remoteStorageProfile' => $remoteStorageProfile,
                'checkBoxFields' => $checkBoxFields,
            ));
            $autoContent = $popupFeatureContent;
            // Get specific template for the layer has been configured
            $lizmapContent = '';
            if ($templateConfigured) {
                $popupFeatureContent = $popupTemplate;

                // then replace all column data by appropriate content
                foreach ($feature->Attribute as $attribute) {
                    // Replace #col and $col by column name and value
                    $popupFeatureContent = $popupClass->getHtmlFeatureAttribute(
                        $attribute['name'],
                        $attribute['value'],
                        $this->repository->getKey(),
                        $this->project->getKey(),
                        $popupFeatureContent,
                        $remoteStorageProfile
                    );
                }
                $lizmapContent = $popupFeatureContent;
            }

            // Use default template if needed or maptip value if defined
            // Get geometry data
            $hiddenGeometry = '';
            $featureToolbarExtent = '';
            $maptipValue = null;
            $displayName = '';

            foreach ($feature->Attribute as $attribute) {
                if ($attribute['name'] == 'displayName') {
                    $displayName = (string) $attribute['value'];
                } elseif ($attribute['name'] == 'maptip') {
                    // first replace all "media/bla/bla/media.ext" by full url
                    $maptipValue = preg_replace_callback(
                        self::$regexp_media_urls,
                        array($this, 'replaceMediaPathByMediaUrl'),
                        $attribute['value']
                    );

                    if ($remoteStorageProfile) {
                        $maptipValue = $this->replaceWebDavPathByMediaUrl($maptipValue, $remoteStorageProfile['baseUri']);
                    }
                    // Replace : html encoded chars to let further regexp_replace find attributes
                    $maptipValue = str_replace(array('%24', '%7B', '%7D'), array('$', '{', '}'), $maptipValue);
                } elseif ($attribute['name'] == 'geometry') {
                    // Get the BoundingBox data
                    $props = array(
                        'CRS' => 'crs',
                        'minx' => 'bbox-minx',
                        'miny' => 'bbox-miny',
                        'maxx' => 'bbox-maxx',
                        'maxy' => 'bbox-maxy',
                    );
                    if ($feature->BoundingBox) {
                        // Fix geometry by adding space between geometry type and Z, M or ZM
                        $geom = WktTools::fix($attribute['value']);
                        // Insert geometry as an hidden input
                        $hiddenGeometry .= '<input type="hidden" value="'.$geom.'" class="lizmap-popup-layer-feature-geometry"/>'.PHP_EOL;
                        // Insert bounding box data as hidden inputs
                        $bbox = $feature->BoundingBox[0];
                        foreach ($props as $prop => $class) {
                            $hiddenGeometry .= '<input type="hidden" value="'.$bbox[$prop].'" class="lizmap-popup-layer-feature-'.$class.'"/>'.PHP_EOL;
                            $featureToolbarExtent .= $class.'="'.$bbox[$prop].'" ';
                        }
                    }
                }
            }

            // Feature toolbar
            // edition can be restricted on current feature
            $qgisLayer = $this->project->getLayer($layerId);

            // get wfs name
            /** @var \qgisVectorLayer $qgisLayer */
            $typename = $qgisLayer->getWfsTypeName();

            // additional WFS parameter for features filtering
            $wfsParams = array(
                'FEATUREID' => $typename.'.'.$id,
            );

            $editableFeatures = $qgisLayer->editableFeatures($wfsParams);
            $editionRestricted = '';
            if (array_key_exists('status', $editableFeatures) && $editableFeatures['status'] === 'restricted') {
                $editionRestricted = 'edition-restricted="true"';
                foreach ($editableFeatures['features'] as $editableFeature) {
                    $pKeyValue = explode('.', $editableFeature->id)[1];
                    if ($pKeyValue == $id) {
                        $editionRestricted = 'edition-restricted="false"';

                        break;
                    }
                }
            }
            $featureToolbar = '<lizmap-feature-toolbar '.$editionRestricted.' value="'.$layerId.'.'.$id.'" '.$featureToolbarExtent.'></lizmap-feature-toolbar>'.PHP_EOL;

            // New option to choose the popup source : auto (=default), lizmap (=popupTemplate), qgis (=qgis maptip)
            $finalContent = $autoContent;
            if (property_exists($configLayer, 'popupSource')) {
                if (in_array($configLayer->popupSource, array('qgis', 'form')) && $maptipValue) {
                    $finalContent = $this->applyCheckBoxesToFormPopup($maptipValue, $checkBoxFields);
                }
                if ($configLayer->popupSource == 'lizmap' && $templateConfigured) {
                    $finalContent = $lizmapContent;
                }
                if ($configLayer->popupSource == 'auto') {
                    $allFeatureAttributes[] = $feature->Attribute;
                    $allFeatureToolbars[] = $featureToolbar;
                }
            }

            $content[] = $this->getViewTpl('view~popup', $layerName, $layerId, $layerTitle, array(
                'featureId' => $id,
                'featureDisplayName' => $displayName,
                'popupContent' => $hiddenFeatureId.$hiddenGeometry.$featureToolbar.$finalContent,
            ));
        } // loop features

        // Build hidden table containing all features when there are more than one
        if (count($allFeatureAttributes) > 1) {
            list($allFeatureColumns, $allFeatureRows) = self::buildAllFeaturesTableData(
                array_reverse($allFeatureAttributes)
            );
            $content[] = $this->getViewTpl('view~popup_all_features_table', $layerName, $layerId, $layerTitle, array(
                'allFeatureColumns' => $allFeatureColumns,
                'allFeatureRows' => $allFeatureRows,
                'remoteStorageProfile' => $remoteStorageProfile,
                'allFeatureToolbars' => array_reverse($allFeatureToolbars),
                'checkBoxFields' => $checkBoxFields,
            ));
        }

        return $content;
    }

    /**
     * Build the columns and the rows displayed by the popup compact table.
     *
     * A column is kept as soon as at least one feature has a non empty value for
     * it. Every returned row then holds one entry per kept column, an empty string
     * when that feature has no value, so all the rows have the same number of
     * cells. Rows with a varying number of cells break the DataTables instance
     * built on that table.
     *
     * @param array $allFeatureAttributes the attributes of each feature, as given by getFeatureInfo
     *
     * @return array the kept column names and the rows, as array($columns, $rows)
     */
    protected static function buildAllFeaturesTableData($allFeatureAttributes)
    {
        // Keep the fields order given by QGIS Server, and the fields having data
        $columnsOrder = array();
        $columnsWithData = array();
        $featuresValues = array();

        foreach ($allFeatureAttributes as $featureAttributes) {
            $values = array();
            foreach ($featureAttributes as $attribute) {
                $name = (string) $attribute['name'];
                if ($name === 'geometry' || $name === 'maptip' || $name === 'displayName') {
                    continue;
                }
                $value = (string) $attribute['value'];
                $values[$name] = $value;
                $columnsOrder[$name] = true;
                if ($value !== '') {
                    $columnsWithData[$name] = true;
                }
            }
            $featuresValues[] = $values;
        }

        $columns = array();
        foreach (array_keys($columnsOrder) as $name) {
            if (isset($columnsWithData[$name])) {
                $columns[] = $name;
            }
        }

        $rows = array();
        foreach ($featuresValues as $values) {
            $row = array();
            foreach ($columns as $name) {
                $row[$name] = isset($values[$name]) ? $values[$name] : '';
            }
            $rows[] = $row;
        }

        return array($columns, $rows);
    }

    /**
     * gfiRasterXmlToHtml : return Raster HTML for the getFeatureInfo XML.
     *
     * @param string            $layerId
     * @param string            $layerName
     * @param string            $layerTitle
     * @param \SimpleXmlElement $layer
     *
     * @return string Raster feature Info in HTML format
     */
    protected function gfiRasterXmlToHtml($layerId, $layerName, $layerTitle, $layer)
    {
        $popupRasterContent = $this->getViewTpl('view~popupRasterContent', $layerName, $layerId, $layerTitle, array(
            'attributes' => $layer->Attribute,
        ));

        return $this->getViewTpl('view~popup', $layerName, $layerId, $layerTitle, array(
            'popupContent' => $popupRasterContent,
            // Raster features have no ID nor display name, but the template reads them
            'featureId' => null,
            'featureDisplayName' => null,
        ));
    }

    /**
     * replaceMediaPathByMediaUrl : replace all "/media/bla" in a text by the getMedia corresponding URL.
     * This method is used as callback in GetFeatureInfoHtml method for the preg_replace_callback.
     *
     * @param array $matches Array containing the preg matches
     *
     * @return string replaced text
     */
    protected function replaceMediaPathByMediaUrl($matches)
    {
        $appContext = $this->appContext;
        $return = '"';
        $return .= $appContext->getFullUrl(
            'view~media:getMedia',
            array(
                'repository' => $this->repository->getKey(),
                'project' => $this->project->getKey(),
                'path' => $matches[1],
            )
        );
        $return .= '"';

        return $return;
    }

    /**
     * replaceWebDavPathByMediaUrl : replace all webdav remote url to corresponding path for getMedia endpoint.
     *
     * @param string $template         The string to search on
     * @param string $remoteStorageUri The remote baseUri to replace
     *
     * @return string replaced text
     */
    protected function replaceWebDavPathByMediaUrl($template, $remoteStorageUri)
    {
        return preg_replace_callback(
            '#(["\']){1}('.$remoteStorageUri.'){1}(.*?)(["\'])#',
            function ($matches) use ($remoteStorageUri) {
                $appContext = $this->appContext;

                $replaced = preg_replace('#'.$remoteStorageUri.'#', RemoteStorageRequest::$davUrlRootPrefix, $matches[0]);
                $return = '"';
                $return .= $appContext->getFullUrl(
                    'view~media:getMedia',
                    array(
                        'repository' => $this->repository->getKey(),
                        'project' => $this->project->getKey(),
                        'path' => preg_replace('#(["\'])#', '', $replaced),
                    )
                );
                $return .= '"';

                return $return;
            },
            $template
        );
    }

    /**
     * Query an external WMS server for the GetFeatureInfo of one layer.
     *
     * The layer name sent to the external server is the one of the WMS
     * datasource, which can differ from the layer name in the QGIS project.
     * Any error is logged and gives an empty string, so that a failing
     * external server does not block the popups of the other layers.
     *
     * @param object $configLayer The Lizmap layer config, with its externalAccess property
     *
     * @return string The HTML popup content, empty if nothing found or on error
     */
    protected function getExternalWmsFeatureInfo($configLayer)
    {
        $externalAccess = $configLayer->externalAccess;
        $url = $externalAccess->url;

        // Mitigate SSRF: only fetch external WMS layers from safe public URLs.
        // The URL comes from the project configuration, which is not necessarily
        // authored by the server operator.
        if (!Proxy::isAllowedRemoteUrl($url)) {
            Proxy::getAppContext()->logMessage(
                'Refused external WMS GetFeatureInfo access to an unsafe URL: '.$url,
                'lizmapadmin'
            );

            return '';
        }

        // Build external WMS request, without the Lizmap specific parameters
        $params = array_merge(array(), $this->params);
        foreach (array('map', 'filter', 'selection', 'filtertoken', 'legend_on', 'legend_off', 'with_display_name') as $key) {
            unset($params[$key]);
        }

        // Use the layer name and style known by the external server,
        // not the name given to the layer in the QGIS project
        $remoteLayerName = $configLayer->name;
        if (property_exists($externalAccess, 'layers') && $externalAccess->layers !== '') {
            $remoteLayerName = $externalAccess->layers;
        }
        $params['layers'] = $remoteLayerName;
        $params['query_layers'] = $remoteLayerName;
        if (property_exists($externalAccess, 'styles')) {
            $params['styles'] = $externalAccess->styles;
        }

        // We force info_format application/vnd.ogc.gml as default value.
        // TODO let user choose which format he wants in lizmap plugin
        $params['info_format'] = 'application/vnd.ogc.gml';

        // build Query string
        if (!preg_match('/\?/', $url)) {
            $url .= '?';
        } elseif (!preg_match('/&$/', $url)) {
            $url .= '&';
        }
        $querystring = Proxy::constructUrl($params, $this->services, $url);

        // Query external WMS layers (do not follow redirects to avoid SSRF bypass)
        try {
            list($data, $mime, $code) = Proxy::getRemoteData($querystring, array('allow_redirects' => false));
        } catch (\Exception $e) {
            Proxy::getAppContext()->logMessage(
                'External WMS GetFeatureInfo failed for the layer '.$configLayer->name.': '.$e->getMessage(),
                'lizmapadmin'
            );

            return '';
        }

        // Ignore HTTP errors and WMS exceptions returned by the external server
        if ($code >= 400 || stripos($data, 'ServiceException') !== false) {
            Proxy::getAppContext()->logMessage(
                'External WMS GetFeatureInfo failed for the layer '.$configLayer->name
                .' (remote layer '.$remoteLayerName.', HTTP code '.$code.'): '.substr($data, 0, 500),
                'lizmapadmin'
            );

            return '';
        }

        return $this->gfiGmlToHtml($data, $configLayer);
    }

    /**
     * Check if a QGIS project layer is a cascaded WMS layer.
     *
     * A cascaded WMS layer is a raster layer with a WMS datasource, which is
     * requested by QGIS Server to a remote server.
     *
     * @param string $layerName The layer name, short name or title
     *
     * @return bool True if the layer is a raster layer from the WMS provider
     */
    protected function isCascadedWmsLayer($layerName)
    {
        $configLayer = $this->project->findLayerByAnyName($layerName);
        if (!$configLayer || !property_exists($configLayer, 'id')) {
            return false;
        }
        $layerDef = $this->project->getLayerDefinition($configLayer->id);

        return $layerDef
            && $layerDef['type'] == 'raster'
            && $layerDef['provider'] == 'wms';
    }

    /**
     * Extract the features attributes from a GetFeatureInfo GML response.
     *
     * Supports the MapServer output (`<layer>_layer/<layer>_feature`)
     * and the GML feature collections (`gml:featureMember` or `gml:featureMembers`)
     * returned by QGIS Server, GeoServer, etc. Geometries and GML properties are ignored.
     *
     * @param string $gmlData GML data from getFeatureInfo
     *
     * @return array List of features, each one being a list of array('name' => ..., 'value' => ...)
     */
    protected static function gmlFeatureInfoToAttributes($gmlData)
    {
        if (!is_string($gmlData) || trim($gmlData) === '') {
            return array();
        }
        $xml = App\XmlTools::xmlFromString($gmlData);
        if (!is_object($xml)) {
            return array();
        }

        // Find the feature elements, whatever their namespace
        $featureNodes = $xml->xpath(
            '//*[local-name()="featureMember"]/*'
            .' | //*[local-name()="featureMembers"]/*'
            .' | //*[substring(local-name(), string-length(local-name()) - 7) = "_feature"]'
        );
        if (!$featureNodes) {
            return array();
        }

        $features = array();
        foreach ($featureNodes as $featureNode) {
            $attributes = array();
            foreach (dom_import_simplexml($featureNode)->childNodes as $child) {
                // Keep only elements, and ignore GML properties (boundedBy, name, etc.)
                if ($child->nodeType !== XML_ELEMENT_NODE
                    || strpos((string) $child->namespaceURI, 'http://www.opengis.net/gml') === 0) {
                    continue;
                }
                // Ignore complex properties such as geometries
                $isComplex = false;
                foreach ($child->childNodes as $grandChild) {
                    if ($grandChild->nodeType === XML_ELEMENT_NODE) {
                        $isComplex = true;

                        break;
                    }
                }
                if ($isComplex) {
                    continue;
                }
                $attributes[] = array(
                    'name' => $child->localName,
                    'value' => trim($child->textContent),
                );
            }
            if (count($attributes) > 0) {
                $features[] = $attributes;
            }
        }

        return $features;
    }

    /**
     * gfiGmlToHtml : return HTML for the getFeatureInfo GML.
     *
     * The features are displayed with the default popup template,
     * like the features of the QGIS project layers.
     *
     * @param string $gmlData     GML data from getFeatureInfo
     * @param object $configLayer The Lizmap layer config
     *
     * @return string feature Info in HTML format
     */
    protected function gfiGmlToHtml($gmlData, $configLayer)
    {
        $features = self::gmlFeatureInfoToAttributes($gmlData);
        if (count($features) == 0) {
            return '';
        }

        // Respect the maximum number of features of the layer popup
        $popupMaxFeatures = 10;
        if (property_exists($configLayer, 'popupMaxFeatures') && is_numeric($configLayer->popupMaxFeatures)) {
            $popupMaxFeatures = $configLayer->popupMaxFeatures + 0;
        }

        // Build one popup item per feature
        $content = array();
        foreach (array_slice($features, 0, $popupMaxFeatures) as $attributes) {
            $popupContent = $this->getViewTpl('view~popupDefaultContent', $configLayer->name, $configLayer->id, $configLayer->title, array(
                'featureId' => null,
                'attributes' => $attributes,
                'remoteStorageProfile' => null,
                'checkBoxFields' => array(),
            ));
            $content[] = $this->getViewTpl('view~popup', $configLayer->name, $configLayer->id, $configLayer->title, array(
                'popupContent' => $popupContent,
                // External WMS features have no ID nor display name, but the template reads them
                'featureId' => null,
                'featureDisplayName' => null,
            ));
        }

        return implode("\n", $content);
    }

    protected function getVProfileInfos($configLayer, $repository, $project)
    {
        // Set or get tile from the parent project in case of embedded layers
        if ($configLayer
            && property_exists($configLayer, 'sourceRepository')
            && $configLayer->sourceRepository != ''
            && property_exists($configLayer, 'sourceProject')
            && $configLayer->sourceProject != ''
        ) {
            $newRepository = (string) $configLayer->sourceRepository;
            $newProject = (string) $configLayer->sourceProject;
            $repository = $newRepository;
            $project = $newProject;
            $layerRepository = \lizmap::getRepository($repository);
            if (!$layerRepository) {
                \jMessage::add('The repository '.strtoupper($repository).' does not exist !', 'RepositoryNotDefined');

                return array('error', 'text/plain');
            }

            try {
                $layerProject = \lizmap::getProject($repository.'~'.$project);
                if (!$layerProject) {
                    \jMessage::add('The lizmap project '.strtoupper($project).' does not exist !', 'ProjectNotDefined');

                    return array('error', 'text/plain');
                }
            } catch (UnknownLizmapProjectException $e) {
                \lizmap::getAppContext()->logException($e, 'error');
                \jMessage::add('The lizmap project '.strtoupper($project).' does not exist !', 'ProjectNotDefined');

                return array('error', 'text/plain');
            }
        }

        return array($repository, $project);
    }

    protected function useCache($configLayer, $params, $profile)
    {
        // Has the user asked for cache for this layer ?
        $wmsClient = 'web';
        $useCache = false;
        if ($configLayer) {
            $useCache = strtolower($configLayer->cached) == 'true';
        }
        // Avoid using cache for requests concerning not square tiles or too big
        // Focus on real web square tiles
        if ($useCache
            && $params['width'] != $params['height']
            && ($params['width'] > 300 || $params['height'] > 300)
        ) {
            $wmsClient = 'gis';
            $useCache = false;
        }

        // Get the cache Driver, to be sure that we can use the configured cache
        if ($useCache) {
            try {
                $drv = $this->appContext->getCacheDriver($profile);
                if (!$drv) {
                    $useCache = false;
                }
            } catch (\Exception $e) {
                \lizmap::getAppContext()->logException($e, 'error');
                $useCache = false;
            }
        }

        return array($useCache, $wmsClient);
    }

    /**
     * @param array  $params
     * @param string $profile
     * @param bool   $useCache
     * @param bool   $forced
     * @param false  $debug    deprecated
     *
     * @return array|string
     */
    public function getTileCache($params, $profile, $useCache, $forced, $debug = false)
    {
        // Get cache if exists
        $keyParams = $params;
        // Remove keys not necessary for cache
        // MAP parameter has been normalized
        // The user lizmap parameters has not been normalized OGCRequest.php#L92
        if (array_key_exists('map', $keyParams)) {
            unset($keyParams['map']);
        }
        if (array_key_exists('Lizmap_User', $keyParams)) {
            unset($keyParams['Lizmap_User']);
        }
        if (array_key_exists('Lizmap_User_Groups', $keyParams)) {
            unset($keyParams['Lizmap_User_Groups']);
        }
        if (array_key_exists('Lizmap_Override_Filter', $keyParams)) {
            unset($keyParams['Lizmap_Override_Filter']);
        }
        ksort($keyParams);
        $key = md5(serialize($keyParams));
        if ($useCache && !$forced) {
            try {
                $tile = $this->appContext->getCache($key, $profile);
            } catch (\Exception $e) {
                \lizmap::getAppContext()->logException($e, 'error');
                $tile = false;
            }
            if ($tile) {
                $mime = 'image/'.$this->getTileImageType($params['format']);

                \lizmap::logMetric('LIZMAP_PROXY_HIT_CACHE', 'WMS', array(
                    'qgisParams' => $params,
                ));

                return array($tile, $mime, 200, true);
            }
        }

        return $key;
    }

    /**
     * Get the image type of the tiles from the WMS FORMAT parameter.
     *
     * @param string $format The WMS FORMAT parameter, i.e. image/png; mode=8bit
     *
     * @return string png, webp or jpeg
     */
    protected function getTileImageType($format)
    {
        if (preg_match('#png#', $format)) {
            return 'png';
        }
        if (preg_match('#webp#', $format)) {
            return 'webp';
        }

        return 'jpeg';
    }

    /**
     * Check that gd is installed and is able to crop the tiles of the given format.
     *
     * @param string $format The WMS FORMAT parameter
     *
     * @return bool
     */
    protected function canCropTile($format)
    {
        if (!extension_loaded('gd') || !function_exists('gd_info')) {
            return false;
        }

        // The WebP support is optional in gd
        return $this->getTileImageType($format) != 'webp' || function_exists('imagewebp');
    }

    /**
     * @param array  $params
     * @param string $metatileSize
     *
     * @return array(array $params, array $originalParams, int $xFactor, int $yFactor)
     */
    protected function getMetaTileData($params, $metatileSize)
    {
        $metatileBuffer = 5;
        // Metatile Size
        $metatileSizeExp = explode(',', $metatileSize);
        $metatileSizeX = (int) $metatileSizeExp[0];
        $metatileSizeY = (int) $metatileSizeExp[1];

        // Get requested bbox
        $bboxExp = explode(',', $params['bbox']);
        $bbox0 = (float) $bboxExp[0];
        $bbox1 = (float) $bboxExp[1];
        $bbox2 = (float) $bboxExp[2];
        $bbox3 = (float) $bboxExp[3];
        $width = $bbox2 - $bbox0;
        $height = $bbox3 - $bbox1;
        // Calculate factors
        $xFactor = (int) ($metatileSizeX / 2);
        $yFactor = (int) ($metatileSizeY / 2);
        // Calculate the new bbox
        $param_width = (int) $params['width'];
        $param_height = (int) $params['height'];
        $xMin = $bbox0 - $xFactor * $width - $metatileBuffer * $width / $param_width;
        $yMin = $bbox1 - $yFactor * $height - $metatileBuffer * $height / $param_height;
        $xMax = $bbox2 + $xFactor * $width + $metatileBuffer * $width / $param_width;
        $yMax = $bbox3 + $yFactor * $height + $metatileBuffer * $height / $param_height;
        // Replace request bbox by metatile bbox
        $params['bbox'] = "{$xMin},{$yMin},{$xMax},{$yMax}";

        // Keep original param value
        $originalParams = array('width' => $param_width, 'height' => $param_height);
        // Replace width and height before requesting the image from qgis
        $params['width'] = $metatileSizeX * $param_width + 2 * $metatileBuffer;
        $params['height'] = $metatileSizeY * $param_height + 2 * $metatileBuffer;

        return array($params, $originalParams, $xFactor, $yFactor);
    }

    /**
     * @param string $data           string data of the original image
     * @param array  $params         array
     * @param array  $originalParams array
     * @param float  $xFactor        int
     * @param float  $yFactor        int
     * @param false  $debug          bool deprecated
     *
     * @return false|string content of the image
     */
    protected function getImageData($data, $params, $originalParams, $xFactor, $yFactor, $debug = false)
    {
        $metatileBuffer = 5;
        // Save original content into an image var
        $original = imagecreatefromstring($data);

        // crop parameters
        $newWidth = (int) $originalParams['width']; // px
        $newHeight = (int) $originalParams['height']; // px
        $positionX = (int) ($xFactor * $originalParams['width']) + $metatileBuffer; // left translation of 30px
        $positionY = (int) ($yFactor * $originalParams['height']) + $metatileBuffer; // top translation of 20px

        // create new gd image
        $image = imagecreatetruecolor($newWidth, $newHeight);

        $imageType = $this->getTileImageType($params['format']);

        // save transparency if needed
        if ($imageType != 'jpeg') {
            imagesavealpha($original, true);
            imagealphablending($image, false);
            $color = imagecolortransparent($image, imagecolorallocatealpha($image, 0, 0, 0, 127));
            imagefill($image, 0, 0, $color);
            imagesavealpha($image, true);
        }

        // crop image
        imagecopyresampled($image, $original, 0, 0, $positionX, $positionY, $newWidth, $newHeight, $newWidth, $newHeight);

        // Output the image as a string (use PHP buffering)
        ob_start();
        if ($imageType == 'png') {
            imagepng($image, null, 9);
        } elseif ($imageType == 'webp') {
            imagewebp($image, null, 90);
        } else {
            imagejpeg($image, null, 90);
        }
        $data = ob_get_contents(); // read from buffer
        ob_end_clean(); // delete buffer

        // Destroy image handlers
        imagedestroy($original);
        imagedestroy($image);

        \lizmap::logMetric('LIZMAP_PROXY_CROP_METATILE', 'WMS', array(
            'qgisParams' => $params,
        ));

        return $data;
    }

    /**
     * Get data from map service or from the cache.
     *
     * @param Project $project the project
     * @param array   $params  array of parameters
     * @param mixed   $forced
     *
     * @return OGCResponse normalized and filtered response
     */
    protected function getMapData($project, $params, $forced = false)
    {
        $layers = str_replace(',', '_', $params['layers']);
        // The CRS value is provided by the SRS parameter or the CRS parameter for VERSION 1.3.0
        $crs = null;
        if (version_compare($params['version'], '1.3.0') >= 0 && array_key_exists('crs', $params)) {
            $crs = $params['crs'];
        } elseif (array_key_exists('srs', $params)) {
            $crs = $params['srs'];
        }
        if (!$crs) {
            // SRS or CRS is mandatory
            if (version_compare($params['version'], '1.3.0') >= 0) {
                \jMessage::add('The CRS parameter is missing.', 'MissingParameterValue');
            } else {
                \jMessage::add('The SRS parameter is missing.', 'MissingParameterValue');
            }

            return $this->serviceException();
        }
        $crs = preg_replace('#[^a-zA-Z0-9_]#', '_', $crs);

        // Get repository data
        $layerRepository = $project->getRepository();
        $layerProject = $project;
        $project = $layerProject->getKey();
        $repository = $layerRepository->getKey();

        // Read config file for the current project
        $layerName = $params['layers'];
        $configLayer = $layerProject->findLayerByAnyName($layerName);

        list($repository, $project) = $this->getVProfileInfos($configLayer, $repository, $project);

        if ($repository === 'error') {
            return new OGCResponse(404, 'text/plain', 'error', false);
        }

        // Get tile cache virtual profile (tile storage)
        // And get tile if already in cache
        // --> must be done after checking that parent project is involved
        $profile = Proxy::createVirtualProfile($repository, $project, $layers, $crs);

        \lizmap::logMetric('LIZMAP_PROXY_READ_LAYER_CONFIG', 'WMS', array(
            'qgisParams' => $params,
        ));

        list($useCache, $wmsClient) = $this->useCache($configLayer, $params, $profile);

        // Get cache if exists
        $key = $this->getTileCache($params, $profile, $useCache, $forced);
        if (is_array($key)) {
            return new OGCResponse($key[2], $key[1], $key[0], $key[3]);
        }

        // ***************************
        // No cache hit : need to ask the tile from QGIS Server
        // ***************************
        // Add project path into map parameter
        $params['map'] = $layerProject->getRelativeQgisPath();

        // Metatile : if needed, change the bbox
        // Avoid meta-tiling when the cache is not active for the layer
        $metatileSize = '1,1';
        if ($configLayer and property_exists($configLayer, 'metatileSize')) {
            if (preg_match('#^[3579],[3579]$#', $configLayer->metatileSize)) {
                $metatileSize = $configLayer->metatileSize;
            }
        }

        // Also checks if gd is installed and supports the image format
        $originalParams = array();
        $xFactor = -1;
        $yFactor = -1;
        $canCropTile = $this->canCropTile($params['format']);
        if ($metatileSize && $useCache && $wmsClient == 'web' && $canCropTile) {
            list($params, $originalParams, $xFactor, $yFactor) = $this->getMetaTileData($params, $metatileSize);
        }

        // Get data from the map server: use POST to avoid too long URLS
        $options = array('method' => 'POST');
        list($data, $mime, $code) = Proxy::getRemoteData(
            Proxy::constructUrl($params, $this->services),
            $options
        );

        \lizmap::logMetric('LIZMAP_PROXY_REQUEST_QGIS_MAP', 'WMS', array(
            'qgisParams' => $params,
            'qgisResponseCode' => $code,
        ));

        if ($useCache && !preg_match('/^image/', $mime)) {
            $useCache = false;
        }

        // Metatile : if needed, crop the metatile into a single tile
        if ($metatileSize && $useCache && $wmsClient == 'web' && $canCropTile) {
            $data = $this->getImageData($data, $params, $originalParams, $xFactor, $yFactor);
        }

        // Store into cache if needed
        $cached = false;
        if ($useCache) {
            \lizmap::getLogger()->debug(' Store into cache');
            $cacheExpiration = (int) $this->services->cacheExpiration;
            if (property_exists($configLayer, 'cacheExpiration')) {
                $cacheExpiration = (int) $configLayer->cacheExpiration;
            }

            try {
                $this->appContext->setCache($key, $data, $cacheExpiration, $profile);
                $cached = true;

                \lizmap::logMetric('LIZMAP_PROXY_WRITE_CACHE', 'WMS', array(
                    'qgisParams' => $params,
                ));
            } catch (\Exception $e) {
                \lizmap::getAppContext()->logException($e, 'error');
                $cached = false;
            }
        }

        return new OGCResponse($code, $mime, $data, $cached);
    }

    /**
     * Build a map of fields configured with a CheckBox edit widget for the
     * given layer, using the QGIS project's typed XML info (cached per request
     * by ProjectInfo::fromQgisPath).
     *
     * Empty CheckedState/UncheckedState strings are preserved as-is; they
     * signal to matchCheckBoxState() that the field is a boolean DB type (no
     * custom text labels configured) and the boolean-string fallback should
     * be applied.
     *
     * @param string $layerId
     *
     * @return array<string, array{CheckedState: string, UncheckedState: string}>
     */
    private function getCheckBoxFieldsForLayer($layerId)
    {
        $checkBoxFields = array();

        $qgisPath = $this->project->getQgisPath();
        if (!$qgisPath || !file_exists($qgisPath)) {
            return $checkBoxFields;
        }

        try {
            $projectInfo = Qgis\ProjectInfo::fromQgisPath($qgisPath);
        } catch (\Exception $e) {
            return $checkBoxFields;
        }

        $xmlLayer = $projectInfo->getLayerById($layerId);
        if (!$xmlLayer instanceof Qgis\Layer\VectorLayer) {
            return $checkBoxFields;
        }

        foreach ($xmlLayer->fieldConfiguration as $field) {
            $editWidget = $field->editWidget;
            if (strtolower($editWidget->type) !== 'checkbox') {
                continue;
            }
            $config = $editWidget->config;
            if (!$config instanceof Qgis\BaseQgisObject) {
                continue;
            }
            $data = $config->getData();
            $checkBoxFields[(string) $field->name] = array(
                'CheckedState' => array_key_exists('CheckedState', $data) ? (string) $data['CheckedState'] : '',
                'UncheckedState' => array_key_exists('UncheckedState', $data) ? (string) $data['UncheckedState'] : '',
            );
        }

        return $checkBoxFields;
    }

    /**
     * Replace raw CheckBox-widget values in the QGIS drag-and-drop form popup
     * HTML with disabled <input type="checkbox"> elements, mirroring the
     * editing form. Leaves non-matching values untouched.
     *
     * QGIS Server emits each field in the form popup as:
     *   <span id="dd_jforms_view_edition_FIELDNAME" class="jforms-control-input">VALUE</span>
     *
     * @param string $maptipHtml     form popup HTML returned by QGIS Server
     * @param array  $checkBoxFields map fieldName => ['CheckedState' => string, 'UncheckedState' => string]
     *
     * @return string
     */
    protected function applyCheckBoxesToFormPopup($maptipHtml, $checkBoxFields)
    {
        if (!is_string($maptipHtml) || $maptipHtml === '' || !is_array($checkBoxFields) || count($checkBoxFields) === 0) {
            return $maptipHtml;
        }

        return preg_replace_callback(
            '/(<span\s+id="dd_jforms_view_edition_([^"]+)"\s+class="jforms-control-input"\s*>)(.*?)(<\/span>)/us',
            function ($m) use ($checkBoxFields) {
                $fieldName = html_entity_decode($m[2], ENT_QUOTES, 'UTF-8');
                if (!isset($checkBoxFields[$fieldName])) {
                    return $m[0];
                }
                $value = trim(html_entity_decode($m[3], ENT_QUOTES, 'UTF-8'));
                $cfg = $checkBoxFields[$fieldName];
                $state = self::matchCheckBoxState(
                    $value,
                    isset($cfg['CheckedState']) ? (string) $cfg['CheckedState'] : '',
                    isset($cfg['UncheckedState']) ? (string) $cfg['UncheckedState'] : ''
                );
                if ($state === 'checked') {
                    return $m[1].'<input type="checkbox" disabled="disabled" checked="checked" class="lizmap-popup-checkbox-widget">'.$m[4];
                }
                if ($state === 'unchecked') {
                    return $m[1].'<input type="checkbox" disabled="disabled" class="lizmap-popup-checkbox-widget">'.$m[4];
                }

                return $m[0];
            },
            $maptipHtml
        );
    }

    /**
     * Match a raw attribute value against CheckBox widget states.
     *
     * When both $checkedExpected and $uncheckedExpected are empty strings the
     * field has no custom text labels configured in QGIS (boolean DB type).
     * In that case a boolean-string fallback is applied because QGIS Server
     * always serialises boolean fields as 'true'/'false' in WMS responses
     * regardless of any display labels. When either state is non-empty the
     * field uses custom text values, so only an exact match is attempted.
     *
     * @param string $value             raw attribute value
     * @param string $checkedExpected   CheckedState configured in QGIS (empty = no custom label)
     * @param string $uncheckedExpected UncheckedState configured in QGIS (empty = no custom label)
     *
     * @return null|string 'checked', 'unchecked', or null for no match
     */
    protected static function matchCheckBoxState($value, $checkedExpected, $uncheckedExpected)
    {
        if ($checkedExpected !== '' && $value === $checkedExpected) {
            return 'checked';
        }
        if ($uncheckedExpected !== '' && $value === $uncheckedExpected) {
            return 'unchecked';
        }

        // Boolean fallback: only for fields with no custom configured states.
        // If either state is set, the field stores text values — exact match only.
        if ($checkedExpected !== '' || $uncheckedExpected !== '') {
            return null;
        }

        $normalized = strtolower(trim($value));
        if (in_array($normalized, array('true', 't', '1', 'yes', 'on'), true)) {
            return 'checked';
        }
        if (in_array($normalized, array('false', 'f', '0', 'no', 'off'), true)) {
            return 'unchecked';
        }
        // Treat null-like values (NULL, empty, QGIS's "()" for NULL boolean) as unchecked
        if (in_array($normalized, array('', 'null', '()'), true)) {
            return 'unchecked';
        }

        return null;
    }
}
