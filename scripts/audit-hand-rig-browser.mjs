// Visual evidence of existing UI only. No rig edits or emg2pose mapping.
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(path.join(process.argv[2],'playwright/index.mjs')));
const output='docs/emg-hand-pose/evidence/phase03';
const browser=await chromium.launch({channel:'msedge',headless:true});
try {
 const page=await browser.newPage({viewport:{width:1600,height:1100}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5178/?view=hand');
 await page.locator('.hand-viewport canvas').waitFor();
 await page.getByText('Building articulated hand…',{exact:true}).waitFor({state:'hidden'});
 await page.locator('#hand-tool-appearance').click();
 await page.getByRole('button',{name:'Anatomy view',exact:true}).click();
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.locator('.hand-viewport').screenshot({path:path.join(output,'open-anatomy.png')});
 await page.getByRole('button',{name:'Surface view',exact:true}).click();
 await page.getByRole('button',{name:'Palmar',exact:true}).click();
 await page.locator('.hand-viewport').screenshot({path:path.join(output,'open-surface-palmar.png')});
 await page.locator('#hand-tool-move').click();
 const details=page.locator('details').filter({has:page.getByText('Fingers & grasp',{exact:true})});
 if(!(await details.evaluate(el=>el.open)))await details.locator('summary').click();
 await page.getByRole('button',{name:'Power curl',exact:true}).click();
 await page.getByRole('button',{name:'Resume',exact:true}).click();
 await page.waitForTimeout(1600);
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await page.locator('#hand-tool-appearance').click();
 await page.getByRole('button',{name:'Anatomy view',exact:true}).click();
 await page.getByRole('button',{name:'Side',exact:true}).click();
 await page.locator('.hand-viewport').screenshot({path:path.join(output,'curl-anatomy-side.png')});
 assert.deepEqual(errors,[]);
 assert.equal(await page.locator('.hand-viewport [role=alert]').count(),0);
 await fs.writeFile(path.join(output,'visual.json'),JSON.stringify({browser:await browser.version(),url:'http://127.0.0.1:5178/?view=hand',states:['existing open anatomy, paused after initialization','existing opaque surface, palmar camera','existing power curl preset, side camera, paused after 1600 ms'],pageErrors:errors,viewportAlerts:0,qualification:'qualitative display inspection only; solver states are not exact zero bind or recorded poses'},null,2)+'\n');
 console.log('Captured three existing rig views without page errors or viewport alerts.');
}finally{await browser.close();}
