(function (Ashfall) {
  'use strict'

  const { ix, iy, entityDefinition } = Ashfall
  const cellSize=64,empty=[]

  // Objects are registered in every cell touched by their bounds.
  function createGrid(minX,minY,maxX,maxY){
    const columns=Math.ceil((maxX-minX)/cellSize),rows=Math.ceil((maxY-minY)/cellSize)
    const cells=new Array(columns*rows)
    const column=x=>Math.floor((x-minX)/cellSize)
    const row=y=>Math.floor((y-minY)/cellSize)

    function insert(entry,left,top,right,bottom){
      const firstX=Math.max(0,column(left)),lastX=Math.min(columns-1,column(right))
      const firstY=Math.max(0,row(top)),lastY=Math.min(rows-1,row(bottom))
      for(let y=firstY;y<=lastY;y++){
        for(let x=firstX;x<=lastX;x++){
          const index=y*columns+x
          const bucket=cells[index]??(cells[index]=[])
          bucket.push(entry)
        }
      }
    }

    function at(x,y){
      const u=column(x),v=row(y)
      return u>=0&&u<columns&&v>=0&&v<rows?cells[v*columns+u]??empty:empty
    }

    function someInRect(left,top,right,bottom,predicate){
      const seen=new Set()
      const firstX=Math.max(0,column(left)),lastX=Math.min(columns-1,column(right))
      const firstY=Math.max(0,row(top)),lastY=Math.min(rows-1,row(bottom))
      for(let y=firstY;y<=lastY;y++){
        for(let x=firstX;x<=lastX;x++){
          for(const entry of cells[y*columns+x]??empty){
            if(seen.has(entry))continue
            seen.add(entry)
            if(predicate(entry.object))return true
          }
        }
      }
      return false
    }

    return {insert, at, someInRect}
  }

  // The array identifies the terrain, including immutable Mosin history and
  // prediction snapshots. Keep the derived grid out of saves and messages.
  const craterGrids=new WeakMap()
  function cratersAt(world,x,y){
    const pits=world.craters
    // Historical cover contains coordinates only. Outside the default extent
    // retain the exact full scan for custom maps and off-map samples.
    const width=world.width??Ashfall.L,height=world.height??Ashfall.L
    if(x<0||y<0||x>width||y>height)return pits
    let layer=craterGrids.get(pits)
    if(!layer||layer.width!==width||layer.height!==height||pits[layer.count-1]!==layer.last){
      layer={width,height,grid:createGrid(-cellSize,-cellSize,width+cellSize,height+cellSize),count:0}
      craterGrids.set(pits,layer)
    }
    // Live terrain only appends until reset. The last reference also detects
    // a cleared array repopulated before the next depth query.
    const r=Ashfall.grenade.craterRadius
    while(layer.count<pits.length){
      const pit=pits[layer.count++]
      layer.grid.insert(pit,pit.x-r,pit.y-r,pit.x+r,pit.y+r)
      layer.last=pit
    }
    return layer.grid.at(x,y)
  }

  function createWorldSpatial(game, modules, env){
    let indexedWorld,worldGrid,projectedGrid,obstacles,crates,supplies,entries=[]
    let obstacleCount=-1,crateCount=-1,supplyCount=-1

    function reset(){
      indexedWorld=worldGrid=projectedGrid=obstacles=crates=supplies=undefined
      entries=[]
      obstacleCount=crateCount=supplyCount=-1
    }

    function changed(){
      const w=game.world
      return indexedWorld!==w||obstacles!==w.obstacles||crates!==w.crates||supplies!==w.exitDecor||
        obstacleCount!==w.obstacles.length||crateCount!==w.crates.length||supplyCount!==w.exitDecor.length
    }

    function rebuild(){
      const w=game.world
      indexedWorld=w;obstacles=w.obstacles;crates=w.crates;supplies=w.exitDecor
      obstacleCount=obstacles.length;crateCount=crates.length;supplyCount=supplies.length
      worldGrid=createGrid(-64,-64,w.width+64,w.height+64)
      projectedGrid=createGrid(-w.height-64,-64,w.width+64,(w.width+w.height)/2+64)
      entries=[]
      // This order is also the collision priority used for projectiles and debris.
      for(const objects of [obstacles,crates,supplies])for(const object of objects){
        const {x,y,r,kind}=object,entry={object,x,y,r,kind,order:entries.length}
        entries.push(entry)
        const definition=entityDefinition(object),footprint=definition.footprint
        const radius=(r??(footprint.shape==='circle'?footprint.radius:footprint.half))+5
        worldGrid.insert(entry,x-radius,y-radius,x+radius,y+radius)
        const u=ix(object),v=iy(object)
        projectedGrid.insert(entry,u-38,v-19,u+38,v+19)
      }
    }

    function ensure(){if(changed())rebuild()}

    // Called at update boundaries to also notice positions edited through the console.
    function sync(){
      if(changed()){rebuild();return}
      let i=0
      for(const objects of [obstacles,crates,supplies])for(const object of objects){
        const entry=entries[i++]
        if(entry.object!==object||entry.x!==object.x||entry.y!==object.y||entry.r!==object.r||entry.kind!==object.kind){rebuild();return}
      }
    }

    function at(x,y){ensure();return worldGrid.at(x,y)}
    function projectedAt(x,y){ensure();return projectedGrid.at(x,y)}
    function someBetween(a,b,predicate){
      ensure()
      return worldGrid.someInRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y),predicate)
    }

    return {reset, sync, at, projectedAt, someBetween}
  }

  Object.assign(Ashfall, { createWorldSpatial, cratersAt })
})(window.Ashfall)
