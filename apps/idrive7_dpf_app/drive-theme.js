'use strict';
// FES reports either the symbolic enum or its wire value. No diagnostic polling.
const families = {
    Sport: [1,2,3,15,16,23,28],
    Comfort: [4,5,6,19],
    Eco: [7,8,9,18],
    eDrive: [20,21]
};
function family(v) {
    const name=String(v).toUpperCase();
    if (/^(PHEV_)?SPORT(_|$)|^BOOST$/.test(name)) return 'Sport';
    if (/^COMFORT(_|$)|^PHEV_HYBRID_COMFORT$/.test(name)) return 'Comfort';
    if (/^ECO(_|$)|^PHEV_HYBRID_ECO$/.test(name)) return 'Eco';
    if (/^(PHEV_)?(ELECTRIC|EDRIVE)(_|$)/.test(name)) return 'eDrive';
    return Object.keys(families).find(k=>families[k].includes(Number(v))) || null;
}
function attach(ctx) {
    const settings=ctx.settings;
    function receive(v) {
        settings.driveFamily=family(v);
        if (!ctx.dpfPreview && !settings.get('_hasEDrive') &&
            (/^PHEV_/.test(String(v)) || [15,16,17,18,19,20,21,22,23].includes(Number(v)) ||
             settings.driveFamily==='eDrive')) settings.set('_hasEDrive',true);
    }
    settings.previewDrive=!!ctx.dpfPreview;
    if (!ctx.dpfPreview && ctx.signals && ctx.signals.watch) {
        ctx.signals.watch('de.bmw.infotainment.drivingexcitement.FES','1',{
            statusFESVehicleDynamicSwitchHMI:v=>receive(v && v.actualValueModeDrivingExperience)
        },ctx.log,{onUnavailable:()=>receive(null)}).catch(e=>ctx.log.warn('Driving mode: '+e));
    }
    return receive;
}
function colour(settings) {
    return (settings.get('followDrive') && settings.driveFamily && settings.get(settings.driveFamily==='eDrive'?'accentEDrive':'accent'+settings.driveFamily)) ||
        settings.get('accent');
}
module.exports={attach,colour,family};
