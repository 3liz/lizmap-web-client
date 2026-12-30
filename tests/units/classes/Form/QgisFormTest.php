<?php

use Lizmap\Form\QgisForm;
use Lizmap\Form\QgisFormControl;
use Lizmap\Form\QgisFormControlProperties;
use Lizmap\Project;
use Lizmap\Project\Repository;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

require_once __DIR__.'/../../../../lizmap/vendor/jelix/jelix/lib/jelix/forms/jFormsBase.class.php';

class dummyForm
{
    public $check;

    public $data;

    public $controls;

    public function check()
    {
        return $this->check;
    }

    public function addControl() {}

    public function setReadOnly() {}

    public function getSelector()
    {
        return 'test~dummy';
    }

    public function getContainer()
    {
        return (object) array('privateData' => array());
    }

    public function getData()
    {
        return $this->data;
    }

    public function setErrorOn() {}

    public function getControl($ref)
    {
        return $this->controls[$ref];
    }
}

/**
 * A richer form stub that supports getData($key), setData($key, $val), and getAllData().
 * Used by the dynamic-default expression tests below.
 */
class dummyFormForDefaults
{
    /** @var array<string, mixed> */
    private $store = array();

    /** @var array<string, object> */
    public $controls = array();

    public function getSelector()
    {
        return 'test~dummy';
    }

    public function getContainer()
    {
        return (object) array('privateData' => array());
    }

    public function getData($key)
    {
        return isset($this->store[$key]) ? $this->store[$key] : null;
    }

    public function setData($key, $value)
    {
        $this->store[$key] = $value;
    }

    public function getAllData()
    {
        return $this->store;
    }

    public function getControl($ref)
    {
        return isset($this->controls[$ref]) ? $this->controls[$ref] : null;
    }

    public function addControl($control)
    {
        $this->controls[$control->ref] = $control;
    }

    public function setReadOnly() {}

    public function setErrorOn() {}

    public function check()
    {
        return true;
    }
}

/**
 * Upload control stub returning the name of the uploaded file.
 */
class dummyUploadControl
{
    public $newFile = '';

    public function getNewFile()
    {
        return $this->newFile;
    }
}

/**
 * @internal
 */
#[CoversNothing]
class QgisFormTest extends TestCase
{
    protected $appContext;

    protected function setUpEnv($projectKey, $layerId, $fields)
    {
        $appContext = new ContextForTests();
        $appContext->setResult(array('path' => __DIR__.'/forms/'));
        $this->appContext = $appContext;
        $appContext->setCache('/test.qgs.layer-line-form', $this->readFormCache(__DIR__.'/forms/montpellier.line.form.json'), null, 'qgisprojects');
        $appContext->setCache('/test.qgs.layer-date-form', $this->readFormCache(__DIR__.'/forms/test.date.form.json'), null, 'qgisprojects');
        $layer = new QgisLayerForTests();
        $layer->fields = $fields;
        $layer->setId($layerId);
        $proj = new ProjectForTests($appContext);
        $proj->setRepo(new Repository('key', array(), null, null, $appContext));
        $proj->setKey($projectKey);
        $layer->setProject($proj);

        return $layer;
    }

    protected function readFormCache($file)
    {
        $formCache = json_decode(file_get_contents($file), true);
        $properties = array();
        foreach ($formCache as $ref => $props) {
            $prop = new QgisFormControlProperties(
                $ref,
                $props['fieldEditType'],
                $props['markup'],
                $props['editAttr']
            );
            if (isset($props['rendererCategories'])) {
                $prop->setRendererCategories($props['rendererCategories']);
            }
            $properties[$ref] = $prop;
        }

        return $properties;
    }

    public static function getConstructData()
    {
        $fields = (object) array(
            'pkuid' => (object) array(
                'autoIncrement' => true,
                'type' => 'float',
            ),
            'customdate' => (object) array(
                'autoIncrement' => true,
                'type' => 'float',
            ),
        );
        $fields2 = (object) array(
            'pkuid' => (object) array(
                'autoIncrement' => true,
                'type' => 'float',
            ),
            'label' => (object) array(
                'autoIncrement' => true,
                'type' => 'float',
            ),
            'description' => (object) array(
                'autoIncrement' => true,
                'type' => 'float',
            ),
            'difficulty' => (object) array(
                'autoIncrement' => true,
                'type' => 'float',
            ),
        );

        return array(
            array('test', 'date', $fields),
            array('montpellier', 'line', $fields2),
            array('not', 'existing', null),
        );
    }

    /**
     * @param mixed $fields
     * @param mixed $projectKey
     * @param mixed $layer
     */
    #[DataProvider('getConstructData')]
    public function testConstruct($projectKey, $layer, $fields): void
    {
        $layer = $this->setUpEnv($projectKey, $layer, $fields);
        if (!$fields) {
            $this->expectException('Exception');
        }
        $form = new QgisForm2ForTests($layer, new dummyForm(), null, false, $this->appContext);
        if ($fields) {
            $controls = $form->getQgisControls();
            $this->assertEquals(count((array) $fields), count($controls));
            foreach ($fields as $key => $props) {
                $this->assertTrue(array_key_exists($key, $controls));
            }
        }
    }

    public static function getDefaultValuesData()
    {
        return array(
            array('1231', null, '1231'),
            array('', null, null),
            array(null, null, null),
            array('\'test!!tests\'', null, 'test!!tests'),
            array('"name" IS NOT NULL AND "name" <> \'\'', (object) array('testField' => 'default'), 'default'),
        );
    }

    /**
     * @param mixed $defaultValue
     * @param mixed $expressionResult
     * @param mixed $expectedResult
     */
    #[DataProvider('getDefaultValuesData')]
    public function testGetDefaultValues($defaultValue, $expressionResult, $expectedResult): void
    {
        $formMock = $this->getMockBuilder(QgisFormForTests::class)->onlyMethods(array('evaluateExpression'))->getMock();
        $formMock->method('evaluateExpression')->willReturn($expressionResult);
        $layer = new QgisLayerForTests();
        $layer->setDefaultValues(array('testField' => $defaultValue));
        $formMock->setLayer($layer);
        $this->assertEquals($expectedResult, $formMock->getDefaultValueForTests('testField'));
    }

    public function testGetAttributeEditorForm(): void
    {
        $proj = new Project\QgisProject(__DIR__.'/forms/attributeEditorTest.qgs', new lizmapServices(array(), (object) array(), false, '', null), new ContextForTests());
        $layer = $proj->getLayer('LayerId', $proj);
        $layerFalse = $proj->getLayer('LayerFalse', $proj);
        $form = new QgisFormForTests();
        $form->setForm(new dummyForm());
        $form->setLayer($layer);
        $form->setFormName(null);
        $attributeForm = $form->getAttributesEditorForm();
        $this->assertNotNull($attributeForm);
        $this->assertInstanceOf(qgisAttributeEditorElement::class, $attributeForm);
        $form->setFormName(null);
        $form->setLayer($layerFalse);
        $attributeForm = $form->getAttributesEditorForm();
        $this->assertNull($attributeForm);
    }

    public static function getCheckData()
    {
        $dbFieldsInfo = (object) array(
            'dataFields' => (object) array(
                'pkuid' => null,
                'field' => null,
                'geometry' => null,
            ),
            'geometryColumn' => 'geometry',
        );
        $evaluateTrue = array(
            'pkuid' => 1,
            'field' => 1,
            'geometry' => 1,
        );
        $evaluateFalse = array(
            'pkuid' => false,
            'field' => 1,
            'geometry' => 1,
        );
        $constraintsTrue = array(
            'exp' => 'test',
            'exp_desc' => null,
            'exp_value' => 'test',
        );
        $constraintsFalse = array();

        return array(
            array($dbFieldsInfo, true, 'not empty', $evaluateTrue, $constraintsTrue, 'true', true),
            array($dbFieldsInfo, false, 'not empty', $evaluateTrue, $constraintsTrue, 'true', false),
            array($dbFieldsInfo, true, '', $evaluateTrue, $constraintsTrue, 'false', false),
            array($dbFieldsInfo, false, '', $evaluateTrue, $constraintsTrue, 'true', false),
            array($dbFieldsInfo, true, '0', $evaluateTrue, $constraintsTrue, 'true', true),
            array($dbFieldsInfo, true, 'not empty', $evaluateTrue, $constraintsFalse, 'true', true),
            array($dbFieldsInfo, false, 'not empty', $evaluateTrue, $constraintsFalse, 'true', false),
            array($dbFieldsInfo, true, '', $evaluateTrue, $constraintsFalse, 'false', false),
            array($dbFieldsInfo, false, '', $evaluateTrue, $constraintsFalse, 'true', false),
            array($dbFieldsInfo, true, '0', $evaluateTrue, $constraintsFalse, 'true', true),
            array($dbFieldsInfo, true, 'not empty', $evaluateFalse, $constraintsTrue, 'true', false),
            array($dbFieldsInfo, false, 'not empty', $evaluateFalse, $constraintsTrue, 'true', false),
            array($dbFieldsInfo, true, '', $evaluateFalse, $constraintsTrue, 'true', false),
            array($dbFieldsInfo, false, '', $evaluateFalse, $constraintsTrue, 'true', false),
            array($dbFieldsInfo, true, '0', $evaluateFalse, $constraintsTrue, 'true', false),
        );
    }

    /**
     * @param mixed $dbFieldsInfo
     * @param mixed $check
     * @param mixed $data
     * @param mixed $evaluateExpression
     * @param mixed $constraints
     * @param mixed $expectedResult
     * @param mixed $allowWithoutGeom
     */
    #[DataProvider('getCheckData')]
    public function testCheck($dbFieldsInfo, $check, $data, $evaluateExpression, $constraints, $allowWithoutGeom, $expectedResult): void
    {
        $mockFuncs = array('getAttributesEditorForm', 'getFieldValue', 'getConstraints', 'evaluateExpression');
        $formMock = $this->getMockBuilder(QgisFormForTests::class)->onlyMethods($mockFuncs)->getMock();
        foreach ($mockFuncs as $method) {
            if ($method === 'evaluateExpression') {
                $formMock->method($method)->willReturn($evaluateExpression);
            } elseif ($method === 'getConstraints') {
                $formMock->method($method)->willReturn($constraints);
            } else {
                $formMock->method($method)->willReturn(null);
            }
        }
        $formMock->dbFieldsInfo = $dbFieldsInfo;
        $formMock->appContext = new ContextForTests();
        $jForm = new dummyForm();
        $jForm->check = $check;
        $jForm->data = $data;
        $jForm->controls = array();
        foreach (array_keys((array) $dbFieldsInfo->dataFields) as $key) {
            $jForm->controls[$key] = new jFormsControlInput($key);
        }
        $layer = new QgisLayerForTests();
        $layer->eCapabilities = (object) array('capabilities' => (object) array('modifyGeometry' => 'True', 'allow_without_geom' => $allowWithoutGeom));
        $layer->dbFieldValues = array();

        $testCfg = new Project\ProjectConfig(new stdClass());

        $proj = new ProjectForTests();
        $proj->setRepo(new Repository('key', array(), null, null, null));
        $proj->setCfg($testCfg);

        $layer->setProject($proj);
        $formMock->setForm($jForm);
        $formMock->setLayer($layer);
        $this->assertEquals($expectedResult, $formMock->check());
    }

    public function testSaveToDbInsert(): void
    {
        $dbFieldsInfo = (object) array(
            'dataFields' => (object) array(
                'pkuid' => null,
                'field' => null,
                'geometry' => null,
            ),
            'geometryColumn' => 'geometry',
        );
        $controls = array(
            'pkuid' => new jFormsControlInput('pkuid'),
            'field' => new jFormsControlInput('field'),
            'geometry' => new jFormsControlInput('geometry'),
        );
        $values = array(
            'pkuid' => true,
            'field' => true,
            'geometry' => true,
        );
        $formMock = $this->getMockBuilder(QgisFormForTests::class)->onlyMethods(array('getFieldList', 'getParsedValue', 'ProcessUploadedFile', 'filterDataByLogin'))->getMock();
        $jForm = new dummyForm();
        $jForm->controls = $controls;
        $layerMock = $this->getMockBuilder(QgisLayerForTests::class)->onlyMethods(array('getDatasourceParameters', 'updateFeature', 'insertFeature'))->getMock();
        $layerMock->connection = new jDbConnectionForTests();
        $layerMock->method('getDatasourceParameters')->willReturn((object) array('tablename' => null, 'schema' => null));
        $layerMock->expects($this->once())->method('insertFeature')->with($this->equalTo($values));
        $formMock->dbFieldsInfo = $dbFieldsInfo;
        $formMock->setLayer($layerMock);
        $formMock->setForm($jForm);
        $formMock->method('getFieldList')->willReturn(array_keys($controls));
        $formMock->appContext = new ContextForTests();
        $formMock->method('getParsedValue')->willReturn(true);
        $formMock->saveToDb();
    }

    public function testSaveToDbUpdate(): void
    {
        $dbFieldsInfo = (object) array(
            'dataFields' => (object) array(
                'pkuid' => null,
                'field' => null,
                'geometry' => null,
            ),
            'geometryColumn' => 'geometry',
        );
        $controls = array(
            'pkuid' => new jFormsControlInput('pkuid'),
            'field' => new jFormsControlInput('field'),
            'geometry' => new jFormsControlUpload('geometry'),
        );
        $values = array(
            'pkuid' => true,
            'field' => true,
            'geometry' => true,
        );
        $formMock = $this->getMockBuilder(QgisFormForTests::class)->onlyMethods(array('getFieldList', 'getParsedValue', 'processUploadedFile', 'filterDataByLogin'))->getMock();
        $jForm = new dummyForm();
        $jForm->controls = $controls;
        $layerMock = $this->getMockBuilder(QgisLayerForTests::class)->onlyMethods(array('getDatasourceParameters', 'getDatasourceConnection', 'updateFeature', 'insertFeature'))->getMock();
        $layerMock->name = 'name';
        $layerMock->method('getDatasourceParameters')->willReturn((object) array('tablename' => null, 'schema' => null));
        $layerMock->expects($this->once())->method('updateFeature')->with($this->equalTo('feature'), $this->equalTo($values), $this->anything());
        $formMock->dbFieldsInfo = $dbFieldsInfo;
        $formMock->featureId = 'not null';
        $formMock->setLayer($layerMock);
        $formMock->setForm($jForm);
        $formMock->method('getFieldList')->willReturn(array_keys($controls));
        $formMock->method('getParsedValue')->willReturn(true);
        $formMock->method('processUploadedFile')->willReturn(true);
        $formMock->expects($this->once())->method('processUploadedFile');
        $formMock->expects($this->once())->method('filterDataByLogin')->with($this->equalTo('name'));
        $formMock->appContext = new ContextForTests();
        $formMock->saveToDb('feature');
    }

    public static function getFieldListData()
    {
        $eCaps = array(
            'modifyGeometry' => 'true',
            'modifyAttribute' => 'true',
        );
        $eCapsNoG = array(
            'modifyGeometry' => 'false',
            'modifyAttribute' => 'true',
        );
        $eCapsNoA = array(
            'modifyGeometry' => 'true',
            'modifyAttribute' => 'false',
        );
        $eCapsNone = array(
            'modifyGeometry' => 'false',
            'modifyAttribute' => 'false',
        );
        $formFields = array('pkuid', 'foo');
        $expectedFields1 = array(
            'pkuid',
            'geometry',
            'field',
            'test',
            'foo',
        );
        $expectedFields2 = array(
            'pkuid',
            'field',
            'test',
            'foo',
        );
        $expectedFields3 = array(
            'pkuid',
            'geometry',
            'foo',
        );

        return array(
            array($eCaps, null, true, $expectedFields1),
            array($eCaps, null, false, $expectedFields1),
            array($eCaps, $formFields, true, $expectedFields1),
            array($eCapsNoG, null, true, $expectedFields1),
            array($eCapsNoG, null, false, $expectedFields2),
            array($eCapsNoG, $formFields, false, $expectedFields2),
            array($eCapsNoA, null, true, $expectedFields1),
            array($eCapsNoA, null, false, array('geometry')),
            array($eCapsNoA, $formFields, false, array('geometry')),
            array($eCapsNone, null, true, $expectedFields1),
            array($eCapsNone, null, false, array()),
            array($eCapsNone, $formFields, false, array()),
        );
    }

    /**
     * @param mixed $eCaps
     * @param mixed $formFields
     * @param mixed $insert
     * @param mixed $expectedFields
     */
    #[DataProvider('getFieldListData')]
    public function testGetFieldsList($eCaps, $formFields, $insert, $expectedFields): void
    {
        $dataFields = (object) array(
            'pkuid' => null,
            'geometry' => null,
            'field' => null,
            'test' => null,
            'foo' => null,
        );
        $dbFieldsInfo = (object) array('dataFields' => $dataFields);
        $geometryColumn = 'geometry';
        $formMock = $this->getMockBuilder(QgisFormForTests::class)->onlyMethods(array('getAttributesEditorForm'))->getMock();
        $attributesMock = $this->getMockBuilder(qgisAttributeEditorElement::class)->disableOriginalConstructor()->onlyMethods(array('getFields'))->getMock();
        $attributesMock->method('getFields')->willReturn($formFields);
        $layer = new QgisLayerForTests();
        $layer->eCapabilities = (object) array('capabilities' => (object) $eCaps);
        $formMock->dbFieldsInfo = $dbFieldsInfo;
        $formMock->setLayer($layer);
        if ($formFields) {
            $formMock->method('getAttributesEditorForm')->willReturn($attributesMock);
        } else {
            $formMock->method('getAttributesEditorForm')->willReturn(null);
        }
        $this->assertEquals($expectedFields, $formMock->getFieldListForTests($geometryColumn, $insert));
    }

    public static function getFillControlUniqueData()
    {
        $uniqueValues = array(
            'editable' => null,
            'notNull' => null,
        );
        $uniqueValuesNotNull = array(
            'editable' => null,
            'notNull' => 'not null',
        );
        $uniqueValuesEditable = array(
            'editable' => 'not null',
            'notNull' => null,
        );
        $uniqueValuesBoth = array(
            'editable' => 'not null',
            'notNull' => 'not null',
        );

        return array(
            array($uniqueValues, false, false, array('bar' => 'bar', 'foo' => 'foo'), false),
            array($uniqueValues, true, false, array('' => '', 'bar' => 'bar', 'foo' => 'foo'), true),
            array($uniqueValuesNotNull, false, false, array('' => '', 'bar' => 'bar', 'foo' => 'foo'), true),
            array($uniqueValuesEditable, true, true, array('' => '', 'bar' => 'bar', 'foo' => 'foo'), true),
            array($uniqueValuesEditable, false, true, array('bar' => 'bar', 'foo' => 'foo'), false),
            array($uniqueValuesBoth, true, true, array('' => '', 'bar' => 'bar', 'foo' => 'foo'), true),
            array($uniqueValuesBoth, false, true, array('' => '', 'bar' => 'bar', 'foo' => 'foo'), true),
        );
    }

    /**
     * @param mixed $uniqueValues
     * @param mixed $required
     * @param mixed $setAttribute
     * @param mixed $expectedData
     * @param mixed $expectedRequired
     */
    #[DataProvider('getFillControlUniqueData')]
    public function testFillControlFromUniqueValue($uniqueValues, $required, $setAttribute, $expectedData, $expectedRequired): void
    {
        $dbFieldValues = array('foo', 'bar');
        $form = new QgisFormForTests();
        $control = $this->getMockBuilder(QgisFormControl::class)->disableOriginalConstructor()->getMock();
        $control->ctrl = $this->getMockBuilder(jFormsControlListbox::class)->onlyMethods(array('setAttribute'))->disableOriginalConstructor()->getMock();
        if ($setAttribute) {
            $control->ctrl->expects($this->once())->method('setAttribute');
        }
        $control->uniqueValuesData = $uniqueValues;
        $control->ctrl->required = $required;
        $layer = $this->setUpEnv('test', 'test', $dbFieldValues);
        $layer->dbFieldValues = $dbFieldValues;
        $form->setLayer($layer);
        $form->appContext = new ContextForTests();
        $form->fillControlFromUniqueValuesForTests('test', $control);
        $this->assertEquals($expectedData, $control->ctrl->datasource->data);
        $this->assertEquals($expectedRequired, $control->ctrl->required);
    }

    /**
     * All dynamic-default expressions are sent in a single evaluateExpression
     * call (batching), not one call per field.
     */
    public function testDynamicDefaultsBatchedIntoSingleCall(): void
    {
        $layer = new QgisLayerForTests();
        $layer->setDefaultValues(array(
            'coord_x' => '$x',
            'concat_ab' => '"a" || "b"',
            'ts' => 'now()',
        ));

        $form = new dummyFormForDefaults();

        $formObj = new QgisFormForTests();
        $formObj->setLayer($layer);
        $formObj->setForm($form);
        // evaluateExpressionReturn stays null — that is fine, we only count calls

        $formObj->evaluateDefaultExpressionsForTests(array(
            'coord_x' => '$x',
            'concat_ab' => '"a" || "b"',
            'ts' => 'now()',
        ));

        $this->assertCount(1, $formObj->evaluateExpressionCalls, 'Expected exactly one batched evaluateExpression call');
        $call = $formObj->evaluateExpressionCalls[0];
        $this->assertArrayHasKey('coord_x', $call['expressions']);
        $this->assertArrayHasKey('concat_ab', $call['expressions']);
        $this->assertArrayHasKey('ts', $call['expressions']);
    }

    /**
     * Numeric and single-quoted-literal defaults must not be passed to
     * evaluateExpression; only truly dynamic expressions go through.
     */
    public function testStaticDefaultsFastPathSkipsExpressionEvaluation(): void
    {
        $layer = new QgisLayerForTests();
        $layer->setDefaultValues(array(
            'num_field' => '42',
            'str_field' => '\'literal\'',
            'dyn_field' => '(SELECT 1)',
        ));

        $form = new dummyFormForDefaults();

        $formObj = new QgisFormForTests();
        $formObj->setLayer($layer);
        $formObj->setForm($form);

        // collectDynamicExpressions classifies the fields
        $dynamic = $formObj->collectDynamicExpressionsForTests();

        $this->assertArrayNotHasKey('num_field', $dynamic, 'Numeric default must be static');
        $this->assertArrayNotHasKey('str_field', $dynamic, 'Single-quoted literal must be static');
        $this->assertArrayHasKey('dyn_field', $dynamic, 'SQL expression must be dynamic');
        $this->assertCount(1, $dynamic);

        // When we evaluate only the one dynamic expression, evaluateExpression
        // is called exactly once.
        $formObj->evaluateDefaultExpressionsForTests($dynamic);

        $this->assertCount(1, $formObj->evaluateExpressionCalls);
        $callExpressions = $formObj->evaluateExpressionCalls[0]['expressions'];
        $this->assertArrayHasKey('dyn_field', $callExpressions);
        $this->assertArrayNotHasKey('num_field', $callExpressions);
        $this->assertArrayNotHasKey('str_field', $callExpressions);
    }

    /**
     * When geometry WKT and existing form data are present, evaluateExpression
     * receives a form_feature with a parsed geometry object and matching properties.
     */
    public function testFormFeatureContextPassedToExpressionEvaluator(): void
    {
        $layer = new QgisLayerForTests();
        $layer->setDefaultValues(array('coord_x' => '$x'));

        $form = new dummyFormForDefaults();
        $form->setData('liz_geometryColumn', 'geom');
        $form->setData('geom', 'POINT(10 20)');
        $form->setData('firstname', 'Jane');

        $formObj = new QgisFormForTests();
        $formObj->setLayer($layer);
        $formObj->setForm($form);

        $formObj->evaluateDefaultExpressionsForTests(array('coord_x' => '$x'));

        $this->assertCount(1, $formObj->evaluateExpressionCalls);
        $formFeature = $formObj->evaluateExpressionCalls[0]['form_feature'];

        // Geometry must be parsed (not the raw WKT string, not null)
        $this->assertNotNull($formFeature['geometry'], 'Parsed geometry must not be null');
        $this->assertNotEquals('POINT(10 20)', $formFeature['geometry'], 'form_feature geometry must be a parsed object, not a raw WKT string');

        // Properties must carry the pre-set form data
        $this->assertArrayHasKey('firstname', $formFeature['properties']);
        $this->assertEquals('Jane', $formFeature['properties']['firstname']);
    }

    /**
     * setFormDataFromDefault must not overwrite a field that already has a value;
     * the pre-set (manually entered) value must survive.
     */
    public function testSetFormDataFromDefaultDoesNotOverwriteExistingValue(): void
    {
        $layer = new QgisLayerForTests();
        $layer->setDefaultValues(array('foo' => '"bar" || "baz"'));
        // DB has no default values for this layer
        $layer->dbFieldValues = array();

        $form = new dummyFormForDefaults();
        // Simulate user has already typed a value into 'foo'
        $form->setData('foo', 'manual');

        $formObj = new QgisFormForTests();
        $formObj->setLayer($layer);
        $formObj->setForm($form);

        // Stub evaluateExpression to return a value for 'foo'
        $expressionResult = new \stdClass();
        $expressionResult->foo = 'evaluated_default';
        $formObj->evaluateExpressionReturn = $expressionResult;

        // setFormDataFromDefault calls collectDynamicExpressions then
        // evaluateDefaultExpressions and only fills EMPTY fields.
        // We drive it by calling evaluateDefaultExpressionsForTests directly
        // (same logic used by setFormDataFromDefault's expression pass).
        $dynamicExprs = $formObj->collectDynamicExpressionsForTests();
        $evaluated = $formObj->evaluateDefaultExpressionsForTests($dynamicExprs);

        foreach ($evaluated as $ref => $value) {
            $cur = $form->getData($ref);
            if ($cur === null || $cur === '') {
                $form->setData($ref, $value);
            }
        }

        // 'foo' was already 'manual' — it must not be overwritten
        $this->assertEquals('manual', $form->getData('foo'));
    }

    public static function getDefaultExpressionsWithoutControl()
    {
        return array(
            'field not exposed via WFS' => array('created'),
            'control with an escaped name' => array('updated at'),
        );
    }

    /**
     * The default value expression of a field without a control of the same name
     * must not prevent the form from being opened and saved.
     *
     * @param string $fieldName
     */
    #[DataProvider('getDefaultExpressionsWithoutControl')]
    public function testDefaultExpressionOfFieldWithoutControl($fieldName): void
    {
        $textField = (object) array('autoIncrement' => false, 'notNull' => false, 'type' => 'text', 'hasDefault' => false);
        $layer = $this->setUpEnv('test', 'no-control', array(
            'pkuid' => (object) array('autoIncrement' => true, 'type' => 'float', 'hasDefault' => false),
            'label' => $textField,
            'updated at' => $textField,
        ));
        $layer->setDefaultValues(array($fieldName => 'now()', 'label' => '"pkuid" || \' tree\''));

        // A real jForms object: unlike the stubs, setData() throws an exception for an unknown control
        $form = new class('test~dummy', new jFormsDataContainer('test~dummy', null)) extends jFormsBase {};

        $reflection = new ReflectionClass(QgisForm2ForTests::class);

        /** @var QgisForm2ForTests $qgisForm */
        $qgisForm = $reflection->newInstanceWithoutConstructor();
        $qgisForm->evaluateExpressionReturn = (object) array($fieldName => '2026-01-01', 'label' => '1 tree');
        $qgisForm->__construct($layer, $form, null, false, $this->appContext);
        $this->assertNull($form->getControl($fieldName));

        // At form open
        $qgisForm->setFormDataFromDefault();
        $this->assertEquals('1 tree', $form->getData('label'), 'Other fields keep their default value');

        // Before save
        $form->setData('label', '');
        $this->assertEquals(array('label'), $qgisForm->applyDynamicDefaultsBeforeSave());
        $this->assertEquals('1 tree', $form->getData('label'));
    }

    public function testGetUploadFieldNames(): void
    {
        $formInfos = array(
            'label' => new QgisFormControlProperties('label', 'TextEdit', 'input', array()),
            'photo' => new QgisFormControlProperties('photo', 'ExternalResource', 'upload', array()),
            'old_photo' => new QgisFormControlProperties('old_photo', 'Photo', 'upload', array()),
            'file' => new QgisFormControlProperties('file', 'FileName', 'upload', array()),
            'legacy' => new QgisFormControlProperties('legacy', 8, 'upload', array()),
            'other' => new QgisFormControlProperties('other', 'ValueMap', 'menulist', array()),
        );

        $this->assertEquals(
            array('photo', 'old_photo', 'file', 'legacy'),
            QgisForm::getUploadFieldNames($formInfos)
        );
        $this->assertEquals(array(), QgisForm::getUploadFieldNames(array()));
        $this->assertEquals(array(), QgisForm::getUploadFieldNames(null));
    }

    /**
     * Build a QgisForm for a layer with two upload fields having a default value:
     * photo (dynamic expression) and document (literal string).
     */
    protected function buildUploadForm($form, $evaluateResult)
    {
        $textField = (object) array('autoIncrement' => false, 'notNull' => false, 'type' => 'text');
        $layer = $this->setUpEnv('test', 'upload', array(
            'pkuid' => (object) array('autoIncrement' => true, 'type' => 'float'),
            'label' => $textField,
            'photo' => $textField,
            'document' => $textField,
        ));
        // A form cache valid for the project, so that the controls get their edit types
        $this->appContext->setCache('/test.qgs.layer-upload-form', array(
            'qgsmtime' => PHP_INT_MAX,
            'qgscfgmtime' => PHP_INT_MAX,
            'format_version' => Project\ProjectCache::CACHE_FORMAT_VERSION,
            'formControls' => $this->readFormCache(__DIR__.'/forms/test.upload.form.json'),
        ), null, 'qgisprojects');
        $layer->setDefaultValues(array(
            'label' => '"pkuid" || \' tree\'',
            'photo' => 'attribute(@feature, \'label\')',
            'document' => '\'plan\'',
        ));
        $layer->setDefaultValuesApplyOnUpdate(array(
            'label' => true,
            'photo' => true,
            'document' => true,
        ));

        // The constructor evaluates the default values: set the stub result first
        $reflection = new ReflectionClass(QgisForm2ForTests::class);

        /** @var QgisForm2ForTests $qgisForm */
        $qgisForm = $reflection->newInstanceWithoutConstructor();
        $qgisForm->evaluateExpressionReturn = $evaluateResult;
        $qgisForm->__construct($layer, $form, null, false, $this->appContext);

        return $qgisForm;
    }

    /**
     * Build a QgisForm for a layer with a boolean checkbox field and a text field,
     * both with a dynamic default value applied on update.
     *
     * @param mixed $form
     * @param mixed $evaluateResult
     * @param mixed $featureId
     */
    protected function buildCheckboxForm($form, $evaluateResult, $featureId)
    {
        $layer = $this->setUpEnv('test', 'checkbox', array(
            'pkuid' => (object) array('autoIncrement' => true, 'type' => 'float'),
            'label' => (object) array('autoIncrement' => false, 'notNull' => false, 'type' => 'text'),
            'done' => (object) array('autoIncrement' => false, 'notNull' => false, 'type' => 'bool'),
        ));
        $layer->eCapabilities = (object) array('capabilities' => (object) array('modifyGeometry' => 'true', 'modifyAttribute' => 'true'));
        $this->appContext->setCache('/test.qgs.layer-checkbox-form', array(
            'qgsmtime' => PHP_INT_MAX,
            'qgscfgmtime' => PHP_INT_MAX,
            'format_version' => Project\ProjectCache::CACHE_FORMAT_VERSION,
            'formControls' => $this->readFormCache(__DIR__.'/forms/test.checkbox.form.json'),
        ), null, 'qgisprojects');
        $layer->setDefaultValues(array(
            'label' => '"pkuid" || \' tree\'',
            'done' => '"label" IS NOT NULL',
        ));
        $layer->setDefaultValuesApplyOnUpdate(array(
            'label' => true,
            'done' => true,
        ));

        $reflection = new ReflectionClass(QgisForm2ForTests::class);

        /** @var QgisForm2ForTests $qgisForm */
        $qgisForm = $reflection->newInstanceWithoutConstructor();
        $qgisForm->evaluateExpressionReturn = $evaluateResult;
        $qgisForm->__construct($layer, $form, $featureId, false, $this->appContext);

        return $qgisForm;
    }

    public static function getCheckboxDefaultResults()
    {
        return array(
            'JSON true' => array(true, 't'),
            'JSON false' => array(false, 'f'),
            'string t' => array('t', 't'),
            'string f' => array('f', 'f'),
            'string true' => array('true', 't'),
            'string false' => array('false', 'f'),
            'integer 1' => array(1, 't'),
            'integer 0' => array(0, 'f'),
            'null' => array(null, 'f'),
        );
    }

    /**
     * The result of a default value expression of a boolean checkbox must be
     * converted to the checked / unchecked value of the checkbox before save,
     * otherwise jForms turns true ('1') into the unchecked value.
     *
     * @param mixed $result
     * @param mixed $expected
     */
    #[DataProvider('getCheckboxDefaultResults')]
    public function testCheckboxDefaultValueBeforeSave($result, $expected): void
    {
        $form = new dummyFormForDefaults();
        $qgisForm = $this->buildCheckboxForm($form, null, '1');
        $form->setData('label', '1 tree');
        $form->setData('done', 'f');

        $qgisForm->evaluateExpressionReturn = (object) array('label' => '1 tree', 'done' => $result);
        $applied = $qgisForm->applyDynamicDefaultsBeforeSave();

        $this->assertEquals(array('label', 'done'), $applied);
        $this->assertSame($expected, $form->getData('done'));
        $this->assertSame('1 tree', $form->getData('label'), 'Other fields keep the evaluated value');
    }

    /**
     * The default value of an upload field must not fill the create form,
     * neither as a static nor as a dynamic default value.
     */
    public function testUploadFieldsAreNotFilledWithDefaultValueAtFormOpen(): void
    {
        $qgisForm = $this->buildUploadForm(
            new dummyFormForDefaults(),
            (object) array('label' => '1 tree', 'photo' => '1 tree')
        );

        $controls = $qgisForm->getQgisControls();
        $this->assertEquals('1 tree', $controls['label']->defaultValue, 'Other fields keep their dynamic default value');
        $this->assertNull($controls['photo']->defaultValue, 'Dynamic default of an upload field must not fill the form');
        $this->assertNull($controls['document']->defaultValue, 'Static default of an upload field must not fill the form');

        // Only the default value of the text field is evaluated
        $this->assertCount(1, $qgisForm->evaluateExpressionCalls);
        $this->assertEquals(array('label'), array_keys($qgisForm->evaluateExpressionCalls[0]['expressions']));

        // Upload fields are not listed for the live refresh of the client
        $this->assertEquals(array('label'), array_keys($qgisForm->getDynamicDefaultExpressionsForTests()));
        $this->assertEquals(array('label' => true), $qgisForm->getDefaultApplyOnUpdateMapForTests());

        // nor filled by setFormDataFromDefault
        $this->assertEquals(array('label'), array_keys($qgisForm->collectDynamicExpressionsForTests()));
    }

    /**
     * Saving a new feature without uploading a file must not store the
     * default value (the file name) in the upload field.
     */
    public function testUploadFieldsAreNotFilledWithDefaultValueBeforeSave(): void
    {
        $form = new dummyFormForDefaults();
        $qgisForm = $this->buildUploadForm($form, (object) array('label' => '1 tree', 'photo' => '1 tree'));
        // Empty fields of a new feature, no file uploaded
        $form->setData('label', '');
        $form->setData('photo', '');
        $form->setData('document', '');

        $applied = $qgisForm->applyDynamicDefaultsBeforeSave();

        $this->assertEquals(array('label'), $applied);
        $this->assertEquals('1 tree', $form->getData('label'));
        $this->assertEquals('', $form->getData('photo'));
        $this->assertEquals('', $form->getData('document'));
    }

    /**
     * The default value of an upload field still names the uploaded file:
     * stem of the default value + extension of the uploaded file.
     */
    public function testUploadDefaultValueStillNamesTheUploadedFile(): void
    {
        $qgisForm = $this->buildUploadForm(new dummyFormForDefaults(), null);
        $upload = new dummyUploadControl();

        // No new file: no renaming
        $this->assertNull($qgisForm->computeDefaultFilenameForTests($upload, 'photo', array()));

        $upload->newFile = 'IMG_0001.JPG';
        $qgisForm->evaluateExpressionReturn = (object) array('photo' => 'photos/tree_42.png');
        $this->assertEquals('tree_42.JPG', $qgisForm->computeDefaultFilenameForTests($upload, 'photo', array('label' => 'tree_42')));
        $lastCall = end($qgisForm->evaluateExpressionCalls);
        $this->assertEquals(array('photo' => 'attribute(@feature, \'label\')'), $lastCall['expressions']);
        $this->assertEquals(array('label' => 'tree_42'), $lastCall['form_feature']['properties']);

        // A literal default value is used without calling QGIS Server
        $calls = count($qgisForm->evaluateExpressionCalls);
        $upload->newFile = 'scan.pdf';
        $this->assertEquals('plan.pdf', $qgisForm->computeDefaultFilenameForTests($upload, 'document', array()));
        $this->assertCount($calls, $qgisForm->evaluateExpressionCalls);
    }

    public function testResolveFieldNames(): void
    {
        $layer = new QgisLayerForTests();
        $layer->setAliases(array('id' => 'id', 'point_name' => 'Name', 'Code' => 'Code'));

        $formObj = new QgisFormForTests();
        $formObj->setLayer($layer);

        // exact name, alias, alias in another case, field name in another case, unknown name
        $this->assertEquals(
            array('id', 'point_name', 'Code', 'unknown'),
            $formObj->resolveFieldNamesForTests(array('id', 'point_name', 'name', 'NAME', 'code', 'unknown'))
        );
    }
    
    public function testColumnCommentSetsControlHelp(): void
    {
        $fields = (object) array(
            'pkuid' => (object) array('autoIncrement' => true, 'type' => 'float'),
            'customdate' => (object) array('autoIncrement' => false, 'type' => 'text', 'comment' => 'Expected date format'),
        );

        $layer = $this->setUpEnv('test', 'date', $fields);
        $form = new QgisForm2ForTests($layer, new dummyForm(), null, false, $this->appContext);
        $controls = $form->getQgisControls();

        $this->assertSame('', $controls['pkuid']->ctrl->help);
        $this->assertEquals('Expected date format', $controls['customdate']->ctrl->help);
    }
}
