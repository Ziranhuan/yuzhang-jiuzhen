import assert from 'node:assert/strict';
import {mapCamera} from './public/js/map-camera.js';

for(const [width,height] of [[347,540],[665,640],[547,576],[980,430],[1400,800]]) {
  for(const [x,y] of [[78,615],[430,548],[805,450],[1328,386],[1490,520]]) {
    const {scale,tx,ty}=mapCamera(width,height,x,y);
    assert.ok(tx<=0 && ty<=0,'map starts before viewport edge');
    assert.ok(tx+1672*scale>=width-.001,'map covers right edge');
    assert.ok(ty+941*scale>=height-.001,'map covers bottom edge');
    assert.ok(x*scale+tx>=0 && x*scale+tx<=width,'focus stays horizontally visible');
    assert.ok(y*scale+ty>=0 && y*scale+ty<=height,'focus stays vertically visible');
  }
}
console.log('Map checks passed: 5 viewport shapes × 5 story locations, full coverage and visible focus.');
