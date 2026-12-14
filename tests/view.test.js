import test from 'node:test';
import assert from 'node:assert/strict';
import {chart} from '../src/view.js';
test('chart offers accessible values including genuine zero',()=>{
 const html=chart([{name:'Occupancy',points:[{label:'08:00',value:0},{label:'09:00',value:12}]}],'occupancy');
 assert.match(html,/id="chart-data-occupancy"/);assert.match(html,/View chart data/);assert.match(html,/<td>08:00<\/td><td>0<\/td>/);assert.match(html,/<td>09:00<\/td><td>12<\/td>/);
});
test('chart table escapes values and labels',()=>{
 const html=chart([{name:'<img>',points:[{label:'<script>',value:1}]}]);assert.doesNotMatch(html,/<script>|<img>/);assert.match(html,/&lt;script&gt;/);
});
