(function (Ashfall) {
  'use strict'

  const { upgrades, protection, upgradeNames, itemDefinitions } = Ashfall

  function createUiShop(game, modules, env) {
    function shop(){
     const rows=upgrades.map((key,i)=>{
      const level=game.save.profile[key],r=modules.systemsEconomy.recipe(i),n=level+(r?1:0)
      const effect=[(8+n*4)+' miest',protection[n]+' % ochrany proti hmle',(45+n*5)+' HP za liečivo','Rúbanie +'+25*n+' %','Ťažba +'+25*n+' %'][i]
      const needs=r?Object.entries(r.materials).filter(([,n])=>n).map(([id,n])=>itemDefinitions[id].name+' '+game.save.profile.stock[id]+'/'+n).join(' · '):''
      const on=game.save.profile.tracked.includes(key)
      const check=r?'<label><input type="checkbox" '+(on?'checked':'')+' data-action="toggleGoal '+i+'"> Sledovať</label>':''
      return '<div class="row upgrade '+(on?'selected':'')+'"><div><b>'+upgradeNames[i]+' '+level+'/'+(i===0?5:3)+'</b><br>'+(r?'→ ':'')+effect+'<br><small>'+needs+'</small></div><div>'+modules.uiDialogs.button(r?r.cost+' Kr':'MAX','buy '+i+'',!!r?.ready,'slim')+check+'</div></div>'
     })
     const summary=game.save.profile.tracked.length?modules.systemsEconomy.plan().summary:'Označ si vylepšenia a počas výpravy uvidíš, čo ešte chýba.'
     const scroll=game.ui.dialog.scrollTop
     modules.uiDialogs.modal('Dielňa · '+game.save.profile.cash+' Kr','<p><em>'+summary+'</em></p>'+rows.join(''))
     game.ui.dialog.scrollTop=scroll
    }

    return {
      shop
    }
  }

  Object.assign(Ashfall, { createUiShop })
})(window.Ashfall)
