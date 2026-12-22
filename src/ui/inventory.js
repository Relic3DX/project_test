(function (Ashfall) {
  'use strict'

  const { itemDefinitions, itemArt, itemIdOf, hudGlyphs } = Ashfall

  function createUiInventory(game, modules, env) {
    function glyph(key,color){
      const rows=hudGlyphs[key]
      const path=rows.map((bits,y)=>Array.from({length:7},(_,x)=>bits&(64>>x)?'M'+(x+2)+' '+(y+2)+'h1v1h-1z':'').join('')).join('')
      return '<svg viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true"><path fill="'+color+'" d="'+path+'"/></svg>'
    }

    function slotArt(id){
      return itemArt[id]?'<svg viewBox="0 0 16 16" shape-rendering="crispEdges">'+itemArt[id]+'</svg>':supplyIcon(id)
    }

    function panel(title,icon,items,side){
      const cells=items.map((entry,i)=>{
        const id=itemIdOf(entry),item=itemDefinitions[id]
        if(!item)return '<button class="empty" data-side="'+side+'" data-slot="'+i+'" aria-label="Prázdne políčko"><small>·</small></button>'
        const amount=Ashfall.itemAmount(entry)
        return '<button draggable="true" data-id="'+id+'" data-amount="'+amount+'" data-side="'+side+'" data-slot="'+i+'">'+slotArt(id)+item.name+'<small>'+amount+' ks</small></button>'
      }).join('')
      return '<div><div class="row"><h2>'+icon+title+'</h2><strong>'+items.filter(Boolean).length+' / '+items.length+'</strong></div><div class="cells">'+cells+'</div></div>'
    }

    function supplyIcon(id){
      return id==='medicine'?glyph('med','#84dec3'):glyph('food','#ffd18a')
    }

    function lootView(crate,player){
      const icon='<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#94532e" d="M1 4h14v10H1z"/><path fill="#e99c4b" d="M1 3h14v3H1zM1 8h14v2H1zM1 12h14v2H1z"/><path fill="#ffd18a" d="M3 3h2v11H3zM11 3h2v11h-2z"/><path fill="#364049" d="M7 5h2v4H7z"/></svg>'
      const body=crate.kind==='player'
      return '<div class="packs">'+panel(body?'Telo hráča':'Debna',icon,crate.inventory.slots,body?'body':'crate')+
        panel('Batoh',glyph('bag','#84dec3'),player.slots,'pack')+'</div>'+footer('closeCrate')
    }

    function footer(action){
      return '<div class="row foot"><p>Ctrl + klik presunie predmet. Potiahnutím ho premiestni alebo vymeň.</p><button data-action="'+action+'">Esc · Zavrieť</button></div>'
    }

    function showPanels(className,view,transfer){
      const dialog=game.ui.dialog
      dialog.className=className
      function paint(){
        dialog.innerHTML=view()
        const grid=dialog.querySelector('.packs')
        let dragged=null
        function move(source,target){
          if(!dialog.open||!grid.isConnected)return
          const ok=transfer(source.dataset,target?.dataset)
          if(!dialog.open||!grid.isConnected)return
          if(ok)paint()
          else dialog.querySelector('.foot p').textContent='Predmet sa nedá presunúť. Skontroluj voľné miesto.'
        }
        grid.onclick=e=>{
          const source=e.target.closest('[data-id]')
          if(e.ctrlKey&&source?.draggable)move(source)
        }
        grid.ondragstart=e=>{
          dragged=e.target.closest('[data-id]')
          if(!dragged?.draggable){dragged=null;e.preventDefault();return}
          e.dataTransfer.setData('text/plain',dragged.dataset.slot)
          e.dataTransfer.effectAllowed='move'
        }
        function dropTarget(e){
          const cell=e.target.closest('[data-slot]')
          if(!dragged||!cell||cell===dragged)return
          return cell
        }
        grid.ondragover=e=>{if(dropTarget(e))e.preventDefault()}
        grid.ondrop=e=>{
          e.preventDefault()
          const target=dropTarget(e)
          if(target)move(dragged,target)
          dragged=null
        }
        grid.ondragend=()=>{dragged=null}
      }
      paint()
      if(!dialog.open)dialog.showModal()
    }

    function showLoot(crate){
      showPanels('loot',()=>lootView(crate,game.player),({side,slot,id},target)=>{
        const command={targetId:crate.id,side,slot:Number(slot),itemId:id}
        if(target){
          command.targetSlot=Number(target.slot)
          if(target.id)command.targetItemId=target.id
          if(target.side===side)command.sameSide=true
        }
        return modules.coreCommands.local('transferCrate',command)
      })
    }

    function toggleStorage(){
      const dialog=game.ui.dialog
      if(game.mission.active||game.mission.loading)return
      if(dialog.open){
        if(dialog.classList.contains('storage'))dialog.close()
        return
      }
      function view(){
        return '<div class="packs">'+panel('Batoh',glyph('bag','#84dec3'),modules.systemsInventory.stationPack(),'pack')+
          panel('Sklad',modules.uiIcons.stationIcon('stock'),game.save.profile.storage,'stock')+'</div>'+footer('close')
      }
      showPanels('loot storage',view,(source,target)=>{
        const ok=modules.coreCommands.execute({type:'transferStock',side:source.side,itemId:source.id,
          slot:Number(source.slot),targetSlot:target?Number(target.slot):undefined,
          targetItemId:target?.id,sameSide:target?.side===source.side})
        if(ok)modules.uiStation.refreshGrid()
        return ok
      })
    }

    for(const type of ['crateOpened','bodyOpened'])modules.coreEvents.on(type,event=>{
      if(event.actorId===game.localPlayerId)showLoot(game.player.lootTarget)
    })
    for(const type of ['crateClosed','bodyClosed'])modules.coreEvents.on(type,event=>{
      if(event.actorId===game.localPlayerId&&game.ui.dialog.className==='loot')game.ui.dialog.close()
    })
    game.ui.dialog.addEventListener?.('close',()=>{
      if(!game.ui.dialog.open&&game.player?.lootTarget)modules.coreCommands.local('closeCrate')
    })

    modules.coreEvents.on('weaponAmmoLoaded',event=>{
      if(event.actorId!==game.localPlayerId||!game.ui.dialog.open)return
      if(inventoryOpen()){
        game.ui.selectedSlot=game.ui.dragSlot=-1
        game.ui.dialog.querySelector('h2').textContent='Batoh · '+modules.systemsInventory.count()+' / '+modules.systemsInventory.capacity()
        paintSlots()
      }else if(game.ui.dialog.className==='loot'&&game.player.lootTarget)showLoot(game.player.lootTarget)
    })

    function inventoryOpen(){return game.ui.dialog.open&&game.ui.dialog.className==='pack'}

    function toggleInventory(){
     if(inventoryOpen()){game.ui.dialog.close();return}
     if(!game.mission.active||game.ui.dialog.open)return
     modules.coreInput.resetInput()
     game.harvesting.progress=0
     game.ui.selectedSlot=game.ui.dragSlot=-1
     game.ui.dialog.className='pack'
     const value=modules.systemsInventory.value()
     game.ui.dialog.innerHTML='<div class="row"><h2>Batoh · '+modules.systemsInventory.count()+' / '+modules.systemsInventory.capacity()+'</h2><strong>'+value+' Kr</strong></div>'+
     '<div class="row"><small>Zoradiť</small><button class="slim" data-action="sortPack false">Názov A–Z</button><button class="slim" data-action="sortPack true">Cena ↓</button></div>'+
     '<div id="slots"></div><p>Potiahni predmet alebo klikni na predmet a potom na cieľové políčko.</p>'+
     '<small>Hra pokračuje · Liečivá '+game.player.med+' · Jedlo '+game.player.meal+'</small>'+modules.uiDialogs.button('Tab · Zavrieť','close')
     game.ui.dialog.showModal()
     paintSlots()
    }

    function paintSlots(){
     if(!inventoryOpen())return
     const grid=game.ui.query('#slots')
     grid.innerHTML=game.player.slots.map((entry,i)=>{
      const id=itemIdOf(entry),filled=entry!==null
      const item=itemDefinitions[id]
      const body=filled?slotArt(id)+item.name+'<small>'+Ashfall.itemAmount(entry)+' ks'+(item.price?' · '+item.price+' Kr/ks':'')+'</small>':'<small>·</small>'
      return '<button data-slot="'+i+'" draggable="'+filled+'" aria-label="Políčko '+(i+1)+' · '+(filled?item.name:'prázdne')+'" aria-pressed="'+(game.ui.selectedSlot===i)+'">'+body+'</button>'
     }).join('')
     const index=e=>Number(e.target.closest('[data-slot]')?.dataset.slot)
     grid.onclick=e=>{
      const i=index(e)
      if(!Number.isInteger(i))return
      if(game.ui.selectedSlot>=0)modules.coreCommands.local('swapSlots',{from:game.ui.selectedSlot,to:i})
      else if(game.player.slots[i]!==null){game.ui.selectedSlot=i;paintSlots()}
     }
     grid.ondragstart=e=>{
      game.ui.dragSlot=index(e)
      if(!Number.isInteger(game.ui.dragSlot)||game.player.slots[game.ui.dragSlot]===null){e.preventDefault();return}
      e.dataTransfer.setData('text/plain',String(game.ui.dragSlot))
      e.dataTransfer.effectAllowed='move'
     }
     grid.ondragover=e=>{if(game.ui.dragSlot>=0)e.preventDefault()}
     grid.ondrop=e=>{
      e.preventDefault()
      const i=index(e)
      if(game.ui.dragSlot>=0&&Number.isInteger(i))modules.coreCommands.local('swapSlots',{from:game.ui.dragSlot,to:i})
     }
     grid.ondragend=()=>game.ui.dragSlot=-1
    }

    return {
      toggleStorage,inventoryOpen,
      toggleInventory,
      paintSlots
    }
  }

  Object.assign(Ashfall, { createUiInventory })
})(window.Ashfall)
