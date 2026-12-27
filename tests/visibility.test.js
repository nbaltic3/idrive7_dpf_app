'use strict';
// Run the built app, its actual display loop and the emulator's RHMI stub.
// Only replace the transport to the GPU and count calls into each model.
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const { EventEmitter } = require('events');
const { headUnit } = require('../kit/tools/hu-stub');
const stage = path.resolve(process.argv[2] || 'dist/idrive7_dpf_app');
const app = path.join(stage, 'source/javascript');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dpf-view-'));
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const draws = [], errors = [];
let frames = 0, canvases = 0;
class Transport extends EventEmitter {
    static available() { return true; }
    connect() {
        this.native = this.touch = this.ready = true;
        this.screen = {w:1920,h:720};
        setImmediate(() => this.emit('ready'));
    }
    grab() {} claim() {} place() {} dropLayer() {}
    show(on) { this.visible = on; }
    frame() { frames++; }
}
require(path.join(app,'kit/renderd')).RenderClient = Transport;
for (const [file,key] of [['illustration','drawDpf'],['glow-plugs','drawGlowPlugs'],['egr','drawEgr']]) {
    const mod = require(path.join(app,file)), draw = mod[key];
    mod[key] = (...args) => {
        draws.push(key === 'drawDpf' && !args[5] ? 'overview' : key);
        return draw(...args);
    };
}
const opts = {live:true,closed:true,dataDir,image:async()=>{},sets:{demo:'on',language:'it'},
    log:{debug(){},info(){},warn(){},error(...e){errors.push(e.join(' '));}}};
async function run() {
    fs.writeFileSync(path.join(dataDir,'settings.json'),JSON.stringify({showGlowPlugs:false}));
    const hu = headUnit(stage,opts), d = hu.display, ui = hu.ui;
    const field = hu.settings.item('showGlowPlugs');
    assert(field.default && field.group==='Various settings' && hu.settings.get(field.key));
    const canvas = hu.ctx.canvas;
    hu.ctx.canvas = (...args) => { canvases++; return canvas(...args); };
    hu.start();
    await delay(120);
    assert.deepStrictEqual([canvases,frames],[0,0]);
    assert(!d.sheet && !hu.settings.get('_seenChanges'));
    await ui.open('MAIN');
    await delay(380);
    assert(d.sheet && d.sheet.title==="What's new",JSON.stringify(errors));
    assert.equal(d.sheetTargets[0].act(),'close');
    assert.equal(d.sheet.press(),'close');
    assert.equal(hu.settings.get('_seenChanges'),hu.ctx.spec.version);
    d.closeSheet();await delay(240);assert(!d.sheet);
    assert(canvases > 0 && canvases < 5);
    assert.deepStrictEqual(errors,[]);
    function only(name) {
        assert.deepStrictEqual([...new Set(draws)],name ? [name] : []);
        draws.length = 0;
    }
    only('overview');
    await d.pageTargets.find(t=>t.key==='issues').run();
    assert.equal(d.sheet.title,'Diagnostic readings');
    d.sheetTargets[1].act();
    d._paintSheet();
    assert.equal(d.sheetTargets.length,2);
    d.sheetTargets[1].act();
    d._paintSheet();
    assert(d.sheetTargets.length>=2);
    assert.equal(d.sheetTargets[0].act(),null);
    d._paintSheet();
    assert.equal(d.sheetTargets[0].act(),'close');
    d.closeSheet();
    await delay(120);
    only('overview');
    assert.strictEqual(d.tabInfo.tabs[1],'3D VIEW');
    for (const [index,key] of [[0,'drawDpf'],[1,'drawGlowPlugs'],[2,'drawEgr']]) {
        if (!index) await d.onTab(1);
        else await d.pageTargets.find(t=>t.key==='view-'+index).run();
        await delay(280);
        only(key);
    }
    async function idle(ms) {
        const before = [canvases,frames];
        d.gpu.emit('tick');
        await delay(ms);
        assert.deepStrictEqual([canvases,frames],before);
        only(null);
    }
    d.gpu.emit('state',{front:false});
    await idle(330);
    d.gpu.emit('state',{front:true});
    await delay(120); only('drawEgr');
    ui.hasFocus = () => false; d._pageChanged();
    await idle(330);
    ui.hasFocus = () => true; d._pageChanged();
    await delay(120); only('drawEgr');
    const button=d.tabs[d._tabList().settings];
    for(const phase of [1,3])d._touch(phase,button.x+button.w/2,button.y+button.h/2);
    await delay(340);
    assert(d.sheet);
    const stack=()=>hu.stack.slice();
    // The visible Back in a value picker keeps the category open.
    d.sheet.select(0);
    d.sheet.press();d.sheet.move(1);d.sheet.press();d._paintSheet();
    await delay(120);
    const backButton=d.sheetTargets[d.sheetTargets.length-1];
    for(const phase of [1,3])d._touch(phase,backButton.x+20,backButton.y+20);
    await delay(140);
    assert.deepStrictEqual(stack(),['MAIN','PANEL']);
    assert(!d.sheet.open && d.sheet.focus===1);
    assert(d.bottomTabs() && d.place.y>=76);
    async function hardwareBack(){
        await ui.close(hu.stack[hu.stack.length-1]);
        await delay(155);
        assert.deepStrictEqual(errors,[]);
    }
    assert.deepStrictEqual(stack(),['MAIN','PANEL']);
    d.sheet.press();d._paintSheet();
    await delay(140);
    assert.deepStrictEqual(stack(),['MAIN','PANEL','DETAIL']);
    await hardwareBack();
    assert(d.sheet && !d.sheet.open && d.sheet.focus===1);
    d.sheet.select(4);
    d.sheet.press();d.sheet.focus=d.sheet.rows().findIndex(r=>r.label==='Diagnostic readings');
    d.sheet.press();d._paintSheet();await delay(145);
    assert.equal(d.sheet.child.title,'Diagnostic readings');
    await d.sheetTargets[1].act();d._paintSheet();await delay(145);
    assert.deepStrictEqual(stack(),['MAIN','PANEL','DETAIL','REPORT_QR']);
    await hardwareBack();
    assert(d.sheet.child && !d.sheet.child.nested());
    await hardwareBack();
    assert(d.sheet && !d.sheet.child);
    await hardwareBack();
    assert(!d.sheet && ui.isVisible('MAIN'));
    await delay(120);only('drawEgr');
    d._openTab(d._tabList().settings);await delay(220);
    assert.deepStrictEqual(stack(),['MAIN','PANEL']);
    assert.equal(d.barH(),66);
    assert(d.place.oy>=0 && d.place.oy+520*d.place.scale<=d.place.h-d.barH()+1);
    assert(d.tabs.every(q=>q.y>=520 && q.h*d.place.scale>=65));
    for(let i=0;i<6;i++){
        d.sheet.select(i);d._paintSheet();
        assert(d.sheet.rows().length>0);
        assert.deepStrictEqual(errors,[]);
    }
    d.sheet.select(3);
    assert(!d.sheet.rows().some(row=>row.label==='Engine profile'));
    d.sheet.select(0);
    assert.deepStrictEqual(d.sheet.rows().slice(0,2).map(row=>row.label),['Language','Engine profile']);
    d.sheet.press();d.sheet.move(1);d.sheet.press();
    assert.deepStrictEqual(d.sheet.rows().map(row=>row.label),['Diesel','Petrol']);
    d.sheet.back();d.sheet.back();
    d.sheet.move(1);d.sheet.press();
    const labels=()=>d.sheet.rows().map(r=>r.label);
    assert.deepStrictEqual(labels(),['Cluster Notifications','iDrive screen notifications','Audio Notification Settings']);
    d.sheet.press();d._paintSheet();await delay(145);
    assert.deepStrictEqual(labels().slice(1,8),['Cluster Render','Notification type','Notification display mode',
        'Notification duration','Regeneration requested','Regeneration in progress','Regeneration completed']);
    const enabled=hu.settings.get('clusterEnabled');
    d.sheet.press();assert.strictEqual(hu.settings.get('clusterEnabled'),!enabled);d.sheet.press();
    d.sheet.move(2);d.sheet.press();d._paintSheet();await delay(145);
    assert.deepStrictEqual(stack(),['MAIN','PANEL','DETAIL','REPORT_QR']);
    await hardwareBack();
    assert(d.sheet.clusterMenu&&!d.sheet.child);
    d.sheet.move(2);d.sheet.press();d._paintSheet();await delay(145);
    await hardwareBack();assert(d.sheet.clusterMenu&&!d.sheet.open);
    d.sheet.move(10);d._paintSheet();assert(d.sheet.focus>=8);
    await hardwareBack();assert.equal(labels()[0],'Cluster Notifications');
    assert.equal(d.sheet.rows()[0].value,enabled?'ON':'OFF');
    d.sheet.back();d.sheet.move(1);d._paintSheet();
    assert.equal(d.sheet.rows()[0].label,'Highlight colour');
    for(const [i,c] of ['red','orange','blue','red'].entries()){
        d.sheetTargets[6+i%3].act();d._paintSheet();
        assert.equal(hu.settings.get('accent'),c);
    }
    const drive=require(path.join(app,'drive-theme'));
    let receive,drop;
    const prefs={followDrive:true,accent:'orange',accentEDrive:'blue',accentSport:'red'};
    const car={get:k=>prefs[k],set:(k,v)=>{prefs[k]=v;}};
    drive.attach({settings:car,signals:{watch:async(iface,instance,fields,log,opts)=>{
        assert.equal(iface,'de.bmw.infotainment.drivingexcitement.FES');
        assert.equal(instance,'1');
        receive=fields.statusFESVehicleDynamicSwitchHMI;
        drop=opts.onUnavailable;
    }}});
    receive({actualValueModeDrivingExperience:2});
    assert.equal(drive.colour(car),'red');assert(!prefs._hasEDrive);
    receive({actualValueModeDrivingExperience:'PHEV_ELECTRIC_INDIVIDUAL'});
    assert.equal(drive.colour(car),'blue');assert(prefs._hasEDrive);
    drop();assert.equal(drive.colour(car),'orange');
    const simulate=drive.attach({settings:hu.settings,dpfPreview:true});
    simulate('COMFORT_PLUS');assert.equal(drive.colour(hu.settings),'red');
    hu.settings.set('followDrive',true);
    assert.deepStrictEqual(labels().slice(2,6),['Comfort','Sport','Eco','eDrive']);
    for(const [sample,expected] of [['COMFORT_PLUS','orange'],[4,'orange'],['SPORT_EXPERT','red'],[23,'red'],
        ['ECO_PRO_PLUS','blue'],[7,'blue'],['PHEV_ELECTRIC_STANDARD','blue'],[21,'blue'],['ADAPTIVE','red'],[null,'red']]){
        simulate(sample);assert.equal(drive.colour(hu.settings),expected);
    }
    hu.settings.set('followDrive',false);
    d.sheet.select(5);d.sheet.tilt('E');
    const rows=d.sheet.rows();
    assert.deepStrictEqual(rows.slice(-2).map(r=>r.label),['Release notes','QR log']);
    d.sheet.focus=rows.length-2;
    d.sheet.press();d._paintSheet();
    assert.equal(d.sheet.child.title,"What's new");
    await d.sheetTargets[0].act();d._paintSheet();
    assert(!d.sheet.child && d.sheet.focus===rows.length-2);
    only(null);
    hu.settings.set(field.key,false);
    assert(!d._tabList().tabs.includes('3D VIEW'));
    d._openTab(1); // Live Data, with 3D VIEW disabled
    await delay(320); only(null);
    for (const index of [1,2,0]) {
        await d.pageTargets.find(t=>t.key==='live-'+index).run();
        await delay(120);
        only(null);
    }
    hu.settings.set('raw',true);
    await d.onTab(1);
    for(let i=0;i<3;i++)await d.pageTargets.find(t=>t.key==='raw-next').run();
    only(null);
    hu.settings.set('raw',false);
    hu.settings.set(field.key,true);
    await d.onTab(1);
    await delay(150); only('drawEgr');
    ui.home();
    await idle(1550); // includes renderer keepalive
    assert(!d.keepTimer && !d.last, 'hidden renderer retained its watchdog or frame');
    assert.deepStrictEqual(errors,[]);
    hu.settings.set(field.key,false);
    const saved=headUnit(stage,opts).settings;
    assert.strictEqual(saved.get(field.key),false);
    assert.equal(saved.get('_seenChanges'),hu.ctx.spec.version);
    console.log('Visibility, model isolation, idle GPU and saved 3D VIEW preference: OK');
}
run().then(()=>process.exit(0),e=>{console.error(e,errors);process.exit(1);});
