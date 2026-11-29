'use strict';
// Real browser recording with explicitly synthetic English narration; Actions only.
const {chromium}=require('playwright');
const fs=require('node:fs');const assert=require('node:assert/strict');const {execFileSync}=require('node:child_process');
(async()=>{
 const browser=await chromium.launch();let context;
 try{
  context=await browser.newContext({viewport:{width:1100,height:760},recordVideo:{dir:'results/tour-raw',size:{width:1100,height:760}}});
  const page=await context.newPage(),start=Date.now(),cues=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const cue=(name,text)=>cues.push({name,text,offsetMs:Date.now()-start});
  const base='http://localhost:3000';
  await page.goto(base+'/photo-share.html');const form=page.getByRole('form',{name:'Login',exact:true});
  await form.locator('[name=login_name]').fill('took');await form.locator('[name=password]').fill('weak');await form.getByRole('button',{name:'Login',exact:true}).click();
  await page.locator('.profile-summary').first().waitFor();
  cue('intro','This is a self study demonstration of the CS one forty two photo app sprint. The four selected stories total fourteen points. This recording shows the real application, with synthetic narration.');
  await page.waitForTimeout(14000);
  cue('profile','The profile summary is computed on the server. It shows the latest uploaded photo with its date, and the photo with the most comments and its count. Both thumbnails link to the corresponding photo and all comments.');
  await page.getByRole('checkbox',{name:'Enable Advanced Features'}).check();await page.waitForTimeout(9000);
  await page.locator('[data-summary=latest] img').click();await page.locator('[data-photo-id]').waitFor();await page.waitForTimeout(10000);
  cue('likes','Each photo has a like button and a visible count. Liking changes the button to unlike immediately. A user can only have one vote, even with repeated concurrent requests. Refreshing sorts photos by vote count, then newest date.');
  const card=page.locator('[data-photo-id]').first();let button=card.getByRole('button',{name:'Like',exact:true});
  if(!await button.count()){await card.getByRole('button',{name:'Unlike',exact:true}).click();button=card.getByRole('button',{name:'Like',exact:true});}
  await button.click();await card.getByRole('button',{name:'Unlike',exact:true}).waitFor();await page.waitForTimeout(9000);
  await card.getByRole('button',{name:'Unlike',exact:true}).click();await page.waitForTimeout(10000);
  const second=await browser.newContext();
  const actor=await (await second.request.post(base+'/admin/login',{data:{login_name:'ripley',password:'weak'}})).json();
  const bytes=fs.readFileSync('project8/test/testPhoto.jpg');await second.request.post(base+'/photos/new',{multipart:{uploadedphoto:{name:'tour.jpg',mimeType:'image/jpeg',buffer:bytes}}});
  const sidebar=page.locator('[data-activity-user="'+actor._id+'"]').filter({hasText:'Photo Upload'});await sidebar.locator('img').waitFor({timeout:10000});
  cue('sidebar','A second session has uploaded a photo. Without reloading this page, the sidebar automatically updates the other user latest activity and shows an upload thumbnail. It polls every two seconds and also reports login, logout, registration, and comments.');
  await sidebar.scrollIntoViewIfNeeded();await page.waitForTimeout(19000);
  await page.getByRole('link',{name:'Activities',exact:true}).click();await page.locator('.activities article').first().waitFor();
  cue('feed','The Activities page shows the five most recent events, newest first. Entries contain the actor, type, date, and photo thumbnail where relevant. The refresh button retrieves new events. These stories are implemented; this synthetic narrated tour is not a private grading result.');
  await page.getByRole('button',{name:'Refresh activities',exact:true}).click();await page.locator('.activities article').first().waitFor();await page.waitForTimeout(21000);
  assert.deepEqual(errors,[]);const video=page.video();await second.close();await context.close();context=null;
  const raw=await video.path();const filter=[];const inputs=[];
  cues.forEach((item,i)=>{
    const file='results/tour-voice-'+i+'.wav';execFileSync('espeak',['-s','155','-w',file,item.text]);inputs.push('-i',file);filter.push('['+i+':a]adelay='+item.offsetMs+':all=1[a'+i+']');
  });
  filter.push(cues.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+cues.length+':duration=longest:normalize=0[a]');
  execFileSync('ffmpeg',['-y',...inputs,'-filter_complex',filter.join(';'),'-map','[a]','results/tour-narration.wav'],{stdio:'pipe'});
  execFileSync('ffmpeg',['-y','-i',raw,'-i','results/tour-narration.wav','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-c:a','aac','-shortest','-movflags','+faststart','results/project8-tour.mp4'],{stdio:'pipe'});
  for(const item of cues){
    execFileSync('ffmpeg',['-y','-ss',String((item.offsetMs+3000)/1000),'-i','results/project8-tour.mp4','-frames:v','1','-vf','scale=550:380','results/tour-'+item.name+'.png'],{stdio:'pipe'});
  }
  const probe=JSON.parse(execFileSync('ffprobe',['-v','quiet','-show_format','-show_streams','-of','json','results/project8-tour.mp4'],{encoding:'utf8'}));
  assert(Number(probe.format.duration)>60&&Number(probe.format.duration)<=14*12);assert(probe.streams.some(s=>s.codec_type==='audio'));assert(probe.streams.some(s=>s.codec_type==='video'));
  fs.writeFileSync('results/tour-manifest.json',JSON.stringify({syntheticNarration:true,storyPoints:14,cues,durationSeconds:Number(probe.format.duration),maximumSeconds:168,pageErrors:errors,sourceRecording:raw,probe},null,2));
 }finally{if(context)await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
