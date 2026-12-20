<?php

use Lizmap\Form\WidgetTrait;

/**
 * @author    3liz
 * @copyright 2018 3liz
 *
 * @see      http://3liz.com
 *
 * @license Mozilla Public License : http://www.mozilla.org/MPL/
 */
require_once JELIX_LIB_PATH.'plugins/formwidget/datetime_html/datetime_html.formwidget.php';

class datetime_htmlbootstrapFormWidget extends datetime_htmlFormWidget
{
    use WidgetTrait;

    protected function getControlAttributes()
    {
        $attr = parent::getControlAttributes();
        // readonly has no effect on the day/month selects, and the datepicker only checks disabled
        if (array_key_exists('readonly', $attr)) {
            $attr['disabled'] = 'disabled';
        }

        return $attr;
    }

    public function outputControl()
    {
        // use parent (datetime_htmlFormWidget) code, but create 2 input group (date and time)
        echo '<div class="input-group">';
        $attr = $this->getControlAttributes();
        $value = $this->getValue();

        $attr['id'] = $this->builder->getName().'_'.$this->ctrl->ref.'_';
        $v = array('year' => '', 'month' => '', 'day' => '', 'hour' => '', 'minutes' => '', 'seconds' => '');
        if (preg_match('#^(\d{4})?-(\d{2})?-(\d{2})?(?: |T)(\d{2})?:(\d{2})?(:(\d{2})?)?(?:$|\s|\.)#', $value, $matches)) {
            if (isset($matches[1])) {
                $v['year'] = $matches[1];
            }
            if (isset($matches[2])) {
                $v['month'] = $matches[2];
            }
            if (isset($matches[3])) {
                $v['day'] = $matches[3];
            }
            if (isset($matches[4])) {
                $v['hour'] = $matches[4];
            }
            if (isset($matches[5])) {
                $v['minutes'] = $matches[5];
            }
            if (isset($matches[7])) {
                $v['seconds'] = $matches[7];
            }
        } elseif (preg_match('#^(\d{4})?-(\d{2})?-(\d{2})?($|\s)#', $value, $matches)) {
            if (isset($matches[1])) {
                $v['year'] = $matches[1];
            }
            if (isset($matches[2])) {
                $v['month'] = $matches[2];
            }
            if (isset($matches[3])) {
                $v['day'] = $matches[3];
            }
            $v['hour'] = '00';
            $v['minutes'] = '00';
            $v['seconds'] = '00';
        }
        $f = jLocale::get('jelix~format.datetime');
        for ($i = 0; $i < strlen($f); ++$i) {
            if ($f[$i] == 'Y') {
                $this->_outputDateControlYear($this->ctrl, $attr, $v['year']);
            } elseif ($f[$i] == 'm') {
                $this->_outputDateControlMonth($this->ctrl, $attr, $v['month']);
            } elseif ($f[$i] == 'd') {
                $this->_outputDateControlDay($this->ctrl, $attr, $v['day']);
            } elseif ($f[$i] == 'H') {
                // NOTE : when switching to hour control, end previous input group add new one
                echo '</div><div class="input-group my-2">';
                $this->_outputDateControlHour($this->ctrl, $attr, $v['hour']);
            } elseif ($f[$i] == 'i') {
                $this->_outputDateControlMinutes($this->ctrl, $attr, $v['minutes']);
            } elseif ($f[$i] == 's') {
                $this->_outputDateControlSeconds($this->ctrl, $attr, $v['seconds']);
            } else {
                echo ' ';
            }
        }
        echo "\n";
        $this->outputJs();
        echo '</div>';
    }
}
