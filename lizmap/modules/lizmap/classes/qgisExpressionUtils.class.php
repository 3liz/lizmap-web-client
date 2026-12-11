<?php

use Lizmap\App\AppContextInterface;
use Lizmap\App\SqlTools;
use Lizmap\App\WktTools;
use Lizmap\Project\Project;
use Lizmap\Request\Proxy;

/**
 * @author    3liz
 * @copyright 2020 3liz
 *
 * @see      http://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */
class qgisExpressionUtils
{
    /**
     * Returns criteria dependencies (fields) for a QGIS expression.
     *
     * @param string $exp A QGIS expression string
     *
     * @return array The list of criteria dependencies
     */
    public static function getCriteriaFromExpression($exp)
    {
        if ($exp === null || trim($exp) === '') {
            return array();
        }
        $preg = preg_match_all('/"([^"]+)"/', $exp, $matches);
        if ($preg == false) {
            return array();
        }

        return array_values(array_unique($matches[1]));
    }

    /**
     * Returns criteria dependencies (fields) for QGIS expressions.
     *
     * @param array $expressions list of QGIS expressions
     *
     * @return array The list of criteria dependencies
     */
    public static function getCriteriaFromExpressions($expressions)
    {
        $criteriaFrom = array();
        foreach ($expressions as $exp) {
            if ($exp === null || trim($exp) === '') {
                continue;
            }
            $criteriaFrom = array_merge($criteriaFrom, self::getCriteriaFromExpression($exp));
        }

        return array_values(array_unique($criteriaFrom));
    }

    /**
     * Returns criteria dependencies (fields) in current_value() for QGIS
     * expression.
     *
     * @param string $exp A QGIS expression string
     *
     * @return array The list of criteria dependencies
     */
    public static function getCurrentValueCriteriaFromExpression($exp)
    {
        $preg = preg_match_all('/\bcurrent_value\(\s*\'([^)]*)\'\s*\)/', $exp, $matches);
        if ($preg !== false) {
            return array_values(array_unique($matches[1]));
        }

        return array();
    }

    /**
     * Returns true if @current_geometry is in the QGIS expression.
     *
     * @param string $exp A QGIS expression string
     *
     * @return bool @current_geometry is in the QGIS expression
     */
    public static function hasCurrentGeometry($exp)
    {
        return preg_match('/\B@current_geometry\b/', $exp) === 1;
    }

    /**
     * Returns the expression used to filter by login the layer.
     *
     * This method combines the attribute and the spatial filter expressions.
     *
     * @param qgisVectorLayer $layer   A QGIS vector layer
     * @param bool            $edition It's for editing
     *
     * @return string the expression to filter by login the layer
     */
    public static function getExpressionByUser($layer, $edition = false)
    {
        $project = $layer->getProject();
        $repository = $project->getRepository();
        // No filter data by login rights
        if (jAcl2::check('lizmap.tools.loginFilteredLayers.override', $repository->getKey())) {
            return '';
        }

        // get login filter
        $loginFilterObj = $project->getLoginFilter($layer->getName(), $edition);
        $loginFilter = '';
        if (!empty($loginFilterObj) && array_key_exists('filter', $loginFilterObj)) {
            $loginFilter = $loginFilterObj['filter'];
        }
        // get polygon filter
        $polygonFilter = $layer->getPolygonFilterExpression($edition);

        // filters are empty
        if (empty($loginFilter) && empty($polygonFilter)) {
            return '';
        }
        // login filter is empty and not the polygon filter
        if (!empty($loginFilter) && empty($polygonFilter)) {
            return $loginFilter;
        }
        // polygon filter is empty and not the login filter
        if (empty($loginFilter)) {
            return $polygonFilter;
        }

        // Combine filters
        return '('.$loginFilter.') AND ('.$polygonFilter.')';
    }

    /**
     * Returns the expression updated if filter by login is applied for the layer.
     *
     * @param qgisVectorLayer $layer      A QGIS vector layer
     * @param string          $expression The expression to update
     * @param bool            $edition    It's for edition
     *
     * @return string the expression updated or not
     */
    public static function updateExpressionByUser($layer, $expression, $edition = false)
    {
        $expByUser = self::getExpressionByUser($layer, $edition);

        if ($expByUser === '') {
            return $expression;
        }

        return '('.$expression.') AND ('.$expByUser.')';
    }

    /**
     * Replace the atlas variables of a QGIS expression for a single atlas feature.
     *
     * The lizmap plugin evaluates expressions with the feature in the context
     * but without the atlas scope, so the atlas variables are replaced by their
     * equivalents for an atlas of one feature. Text in string literals and
     * quoted field names is kept as is.
     *
     * @param string $expression         A QGIS expression using atlas variables
     * @param string $pageNameExpression The atlas page name expression
     * @param string $layerId            The atlas coverage layer id
     * @param string $layerName          The atlas coverage layer name
     *
     * @return string The expression without atlas variables
     */
    public static function replaceAtlasVariables($expression, $pageNameExpression, $layerId, $layerName)
    {
        $quote = function ($value) {
            return SqlTools::quoteFilterString((string) $value);
        };
        $replacements = array(
            'feature' => '@feature',
            'featureid' => '@id',
            'geometry' => '@geometry',
            // QGIS uses the page number when the page name expression is empty
            'pagename' => $pageNameExpression ? '('.$pageNameExpression.')' : "'1'",
            'featurenumber' => '1',
            'totalfeatures' => '1',
            'layerid' => $quote($layerId),
            'layername' => $quote($layerName),
        );

        return preg_replace_callback(
            '/\'(?:[^\'\\\]|\\\.)*\'|"(?:[^"\\\]|\\\.)*"|@atlas_(\w+)/',
            function ($matches) use ($replacements) {
                if (isset($matches[1]) && array_key_exists($matches[1], $replacements)) {
                    return $replacements[$matches[1]];
                }

                return $matches[0];
            },
            $expression
        );
    }

    /**
     * Request QGIS Server and the lizmap plugin calculate virtual fields
     * for the features of a given vector layer.
     *
     * A filter can be used to retrieve the virtual fields values only
     * for a subset of features.
     *
     * @param qgisVectorLayer $layer             A QGIS vector layer
     * @param array           $virtualFields     The expressions' list to evaluate as key
     * @param string          $filter            A filter to restrict virtual fields creation
     * @param string          $withGeometry      'true' to get geometries of features
     * @param string          $fields            A list of field names separated by comma. E.g. 'name,code'
     * @param int             $limit             The maximum number of features to return
     * @param null|string     $sortingField      The field to sort by E.g. 'desc'
     * @param null|string     $sortingOrder      The order to sort by E.g. 'name'
     * @param null|array      $safeVirtualFields List of expressions to be evaluated carefully
     *
     * @return null|array the features with virtual fields
     */
    public static function virtualFields(
        $layer,
        $virtualFields,
        $filter = null,
        $withGeometry = 'true',
        $fields = '',
        $limit = 1000,
        $sortingField = null,
        $sortingOrder = 'asc',
        $safeVirtualFields = null,
    ) {
        // Evaluate the expression by qgis
        $project = $layer->getProject();
        $params = array(
            'service' => 'EXPRESSION',
            'request' => 'VirtualFields',
            'map' => $project->getRelativeQgisPath(),
            'layer' => $layer->getName(),
            'virtuals' => json_encode($virtualFields),
            'with_geometry' => $withGeometry,
            'fields' => $fields,
            'limit' => $limit,
        );
        if ($filter) {
            $params['filter'] = $filter;
        }
        if ($sortingField) {
            $params['sorting_field'] = $sortingField;
            $params['sorting_order'] = in_array(strtolower($sortingOrder), array('asc', 'desc')) ? $sortingOrder : 'asc';
        }

        if ($safeVirtualFields) {
            $params['safe_virtuals'] = json_encode($safeVirtualFields);
        }

        // Request virtual fields
        $json = self::request($params, $project);
        if (!$json) {
            return null;
        }
        if (property_exists($json, 'type')
            && $json->type == 'FeatureCollection'
            && property_exists($json, 'features')) {
            // Get results
            return $json->features;
        }

        return null;
    }

    /**
     * Request QGIS Server and the lizmap plugin to evaluate QGIS expressions.
     *
     * @param qgisVectorLayer $layer        A QGIS vector layer
     * @param array           $expressions  The expressions' list to evaluate
     * @param array           $form_feature A feature to add to the evaluation context
     *
     * @return null|object the results of expressions' evaluation
     */
    public static function evaluateExpressions($layer, $expressions, $form_feature = null)
    {
        // Evaluate the expression by qgis
        $project = $layer->getProject();
        $params = array(
            'service' => 'EXPRESSION',
            'request' => 'Evaluate',
            'map' => $project->getRelativeQgisPath(),
            'layer' => $layer->getName(),
            'expressions' => json_encode($expressions),
        );
        if ($form_feature) {
            $params['feature'] = json_encode($form_feature);
            $params['form_scope'] = 'true';
        }

        // Request evaluate expression
        $json = self::request($params, $project);
        if (!$json) {
            return null;
        }
        if (property_exists($json, 'status')
            && $json->status == 'success'
            && property_exists($json, 'results')) {
            // Get results
            return $json->results[0];
        }

        if (property_exists($json, 'data')) {
            // TODO parse errors
            // if (property_exists($json, 'errors')) {
            // }
            jLog::log($json->data, 'error');
        } else {
            // Data not well formed
            jLog::log(json_encode($json), 'error');
        }

        return null;
    }

    /**
     * Request QGIS Server and the lizmap plugin to replace QGIS expressions text.
     *
     * The strings with an expression in error are null, and the errors are
     * listed in the response: they are logged for the administrator, returned
     * in $errors and removed from the returned GeoJSON, as an older plugin does
     * not send them.
     *
     * @param qgisVectorLayer            $layer        A QGIS vector layer
     * @param array                      $expressions  The expressions text to replace
     * @param array                      $form_feature A feature to add to the evaluation context
     * @param null|array<string, string> $errors       Filled with the error message of each string in error
     *
     * @return null|object the results of expressions text replacement, null on error
     */
    public static function replaceExpressionText($layer, $expressions, $form_feature = null, &$errors = null)
    {
        $errors = array();

        // Evaluate the expression by qgis
        $project = $layer->getProject();
        $params = array(
            'service' => 'EXPRESSION',
            'request' => 'REPLACEEXPRESSIONTEXT',
            'map' => $project->getRelativeQgisPath(),
            'layer' => $layer->getName(),
            'strings' => json_encode($expressions),
            'format' => 'GeoJSON',
        );
        if ($form_feature) {
            $params['feature'] = json_encode($form_feature);
            $params['form_scope'] = 'true';
        } else {
            $params['features'] = 'ALL';
        }

        // Request replace expression text
        $json = self::request($params, $project);
        $appContext = $project->getAppContext();
        $layerInfo = 'layer "'.$layer->getName().'" of the project "'.$project->getKey().'"';

        // No response or the request has been rejected, e.g. a forbidden expression function:
        // all the strings are in error
        if (!$json || !property_exists($json, 'type')) {
            $message = 'No valid response from QGIS Server';
            if ($json && property_exists($json, 'message')) {
                $message = $json->message;
            }
            $appContext->logMessage('Replace expression text error for the '.$layerInfo.': '.$message, 'lizmapadmin');
            foreach (array_keys($expressions) as $key) {
                $errors[(string) $key] = $message;
            }

            return null;
        }

        $errors = self::logReplaceExpressionTextErrors($json, $layerInfo, $appContext);

        return $json;
    }

    /**
     * Log the expressions in error of a replace expression text response, and remove them.
     *
     * Since lizmap_server 2.16, the response has a status, "success" or "partial",
     * and the list of the expressions in error, whose strings are null in the results.
     * The status and the errors are removed from the response, so that it is the
     * same, whatever the version of the plugin.
     *
     * @param object              $json       The GeoJSON response of the replace expression text request
     * @param string              $layerInfo  The layer and the project, for the log message
     * @param AppContextInterface $appContext The application context, to log the errors
     *
     * @return array<string, string> the first error message of each string in error, by key
     */
    public static function logReplaceExpressionTextErrors($json, $layerInfo, AppContextInterface $appContext)
    {
        // Count each error: the same expression may fail for many features
        $messages = array();
        $errorsByKey = array();
        if (property_exists($json, 'errors') && is_array($json->errors)) {
            foreach ($json->errors as $error) {
                $message = is_object($error) && property_exists($error, 'error') ? (string) $error->error : json_encode($error);
                $messages[$message] = ($messages[$message] ?? 0) + 1;

                // Keep the first error of each string
                if (is_object($error) && property_exists($error, 'key') && !isset($errorsByKey[(string) $error->key])) {
                    $errorsByKey[(string) $error->key] = $message;
                }
            }
        }

        // Log each distinct error once for the administrator
        foreach ($messages as $message => $count) {
            $times = $count > 1 ? ' ('.$count.' times)' : '';
            $appContext->logMessage('Replace expression text error for the '.$layerInfo.': '.$message.$times, 'lizmapadmin');
        }

        // The response is the same, whatever the version of the plugin
        unset($json->status, $json->errors);

        return $errorsByKey;
    }

    /**
     * Build the message shown to the user for an expression error.
     *
     * The administrators and the publishers (rights to update the repositories
     * or to view the projects list in the administration) get the error message.
     * The other users get a generic message, asking them to contact the administrator.
     *
     * @param AppContextInterface $appContext The application context, to check the rights
     * @param string              $localeKey  The locale key of the generic message, with the label as variable.
     *                                        The detailed message key adds the ".details" suffix and the error
     * @param string              $label      The label of what could not be computed, e.g. a form widget
     * @param string              $error      The error message
     *
     * @return string the message for the current user
     */
    public static function expressionErrorMessage(AppContextInterface $appContext, $localeKey, $label, $error)
    {
        // The QGIS messages can be on several lines
        $error = trim(preg_replace('/\s+/', ' ', $error));

        if ($appContext->aclCheck('lizmap.admin.repositories.update')
            || $appContext->aclCheck('lizmap.admin.project.list.view')) {
            return $appContext->getLocale($localeKey.'.details', array($label, $error));
        }

        return $appContext->getLocale($localeKey, array($label));
    }

    /**
     * Request QGIS Server to provide features with a form scope used for drilling down select.
     *
     * @param qgisVectorLayer $layer        A QGIS vector layer
     * @param string          $expression   The expressions' list to evaluate
     * @param array           $form_feature The feature in the form
     * @param array           $fields       List of requested fields
     * @param bool            $edition      It's for edition
     * @param mixed           $expression
     *
     * @return array the features filtered with a form scope
     */
    public static function getFeatureWithFormScope($layer, $expression, $form_feature, $fields, $edition = false)
    {
        $project = $layer->getProject();
        // build parameters
        $params = array(
            'service' => 'EXPRESSION',
            'request' => 'getFeatureWithFormScope',
            'map' => $project->getRelativeQgisPath(),
            'layer' => $layer->getName(),
            'filter' => self::updateExpressionByUser($layer, $expression, $edition),
            'form_feature' => json_encode($form_feature),
            'fields' => implode(',', $fields),
        );

        // Request getFeatureWithFormsScope
        $json = self::request($params, $project);
        if (!$json || !property_exists($json, 'features')) {
            return array();
        }

        return $json->features;
    }

    /**
     * Return form group visibilities.
     *
     * Every visibility expression is evaluated by QGIS Server, with the values
     * of the form, its geometry and the Lizmap user variables, e.g. @lizmap_user_groups.
     * A group is hidden as in QGIS: when its expression is false, see isGroupVisible().
     *
     * @param qgisAttributeEditorElement $attributeEditorForm
     * @param jFormsBase                 $form
     *
     * @return array visibilities, an associated array with group html id as key and boolean as value
     */
    public static function evaluateGroupVisibilities($attributeEditorForm, $form)
    {
        // QgisForm::getAttributesEditorForm can return null
        if ($attributeEditorForm === null || $form === null) {
            return array();
        }

        // Expressions to evaluate, the groups are visible by default
        $expressions = array();
        $visibilities = array();
        $visibilityExpressions = $attributeEditorForm->getGroupVisibilityExpressions();
        foreach ($visibilityExpressions as $id => $exp) {
            $visibilities[$id] = true;

            // An empty expression keeps the group visible.
            // An expression without field, e.g. using only @lizmap_user_groups, is evaluated too.
            if ($exp === null || trim($exp) === '') {
                continue;
            }
            $expressions[$id] = $exp;
        }

        // No expression to evaluate
        if (count($expressions) === 0) {
            return $visibilities;
        }

        // The geometry of the form, if any
        $geom = null;
        $geometryColumn = $form->getData('liz_geometryColumn');
        if ($geometryColumn) {
            $wkt = trim((string) $form->getData($geometryColumn));
            if ($wkt && WktTools::check($wkt)) {
                $geom = WktTools::parse($wkt);
                if ($geom === null) {
                    jLog::log('Parsing WKT failed! '.$wkt, 'error');
                }
            }
        }

        // The feature of the form, with all its values, as for the text widgets
        $form_feature = array(
            'type' => 'Feature',
            'geometry' => $geom,
            'properties' => (object) $form->getAllData(),
        );

        $repository = $form->getData('liz_repository');
        $project = $form->getData('liz_project');
        $lproj = lizmap::getProject($repository.'~'.$project);
        $layer = $lproj->getLayer($form->getData('liz_layerId'));

        $params = array(
            'service' => 'EXPRESSION',
            'request' => 'Evaluate',
            'map' => $lproj->getRelativeQgisPath(),
            'layer' => $layer->getName(),
            'expressions' => json_encode($expressions),
            'feature' => json_encode($form_feature),
            'form_scope' => 'true',
        );

        // Request evaluate visibility expressions, with the user and the groups
        $json = self::request($params, $lproj);
        if (!$json) {
            return $visibilities;
        }

        if (property_exists($json, 'status') && $json->status != 'success') {
            jLog::log(json_encode($json), 'error');
        } elseif (property_exists($json, 'results')
            && array_key_exists(0, $json->results)) {
            // Hide the groups whose expression is false
            $results = (array) $json->results[0];
            foreach ($results as $id => $result) {
                if (array_key_exists($id, $visibilities)) {
                    $visibilities[$id] = self::isGroupVisible($result);
                }
            }
        } else {
            // Data not well formed
            jLog::log(json_encode($json), 'error');
        }

        return $visibilities;
    }

    /**
     * Get the visibility of a form group from the result of its expression.
     *
     * The result is converted to a boolean as QGIS does, e.g. in the popups:
     * false, 0, NULL, an array, an empty string, '0' and 'false' hide the group.
     *
     * @param mixed $result the result of the visibility expression, decoded from JSON
     *
     * @return bool true if the group is visible
     */
    public static function isGroupVisible($result)
    {
        // Booleans, e.g. the result of array_contains()
        if (is_bool($result)) {
            return $result;
        }

        // Numbers, e.g. the result of a comparison
        if (is_int($result) || is_float($result)) {
            return $result != 0;
        }

        // Strings
        if (is_string($result)) {
            return !in_array(strtolower($result), array('', '0', 'false'), true);
        }

        // NULL, e.g. an evaluation error, and the other values, e.g. an array
        return false;
    }

    /**
     * Performing the request to QGIS Server.
     *
     * @param array   $params
     * @param Project $project
     *
     * @return null|object The response content or null
     */
    protected static function request($params, $project)
    {
        // Add user identification parameters
        $merged_params = array_merge($params, array(
            'Lizmap_User' => '',
            'Lizmap_User_Groups' => '',
        ));

        // Check authentication
        $appContext = $project->getAppContext();
        if ($appContext->UserIsConnected()) {
            // Provide user and groups to lizmap plugin access control
            $user = $appContext->getUserSession();
            $userGroups = $appContext->aclUserPublicGroupsId();
            $loginFilteredOverride = $appContext->aclCheck('lizmap.tools.loginFilteredLayers.override', $project->getRepository()->getKey());

            $merged_params = array_merge($params, array(
                'Lizmap_User' => $user->login,
                'Lizmap_User_Groups' => implode(', ', $userGroups),
                'Lizmap_Override_Filter' => $loginFilteredOverride,
            ));
        }
        $url = Proxy::constructUrl($merged_params, lizmap::getServices());
        // Use POST method as the expressions can be heavy (polygon filter)
        $options = array('method' => 'POST');
        list($data, $mime, $code) = Proxy::getRemoteData($url, $options);

        // Check data from request
        if (strpos($mime, 'text/json') === 0 || strpos($mime, 'application/json') === 0 || strpos($mime, 'application/vnd.geo+json') === 0) {
            return json_decode($data);
        }

        return null;
    }
}
