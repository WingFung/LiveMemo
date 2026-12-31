'use strict'
// Web adapter. Only explicit searches leave the device as text.
const venueHost = (() => {
  const labels = {
    'zh-CN':['总览','街道底图暂不可用，仍可查看标点','调整位置','搜索','只有点击搜索才会把关键词发送给 Photon。也可以直接输入纬度、经度，或在地图上点选。','保存位置','没有找到位置，请换个关键词或点选地图。','选择场馆位置','场馆名称或纬度, 经度','在地图上点选位置','位置已保存','放大','缩小','向 OpenStreetMap 请求当前区域的街道图'],
    'zh-TW':['總覽','街道底圖暫時無法顯示，仍可查看標記','調整位置','搜尋','按搜尋才會將關鍵字傳送給 Photon。也可輸入緯度、經度，或在地圖上點選。','儲存位置','找不到位置，請換個關鍵字或點選地圖。','選擇場館位置','場館名稱或緯度, 經度','在地圖上點選位置','位置已儲存','放大','縮小','向 OpenStreetMap 請求目前區域的街道圖'],
    en:['Overview','Street map unavailable. Pins are still visible.','Edit location','Search','Only Search sends keywords to Photon. You can also enter latitude, longitude or tap the map.','Save location','No results. Try another name or tap the map.','Select venue location','Venue or latitude, longitude','Tap to place a pin','Location saved','Zoom in','Zoom out','Load this area from OpenStreetMap'],
    ja:['全体','背景地図を表示できません。ピンは表示できます。','場所を変更','検索','検索時のみキーワードを Photon に送信します。緯度と経度の入力や地図のタップでも選べます。','場所を保存','別の名前で検索するか、地図をタップしてください。','会場の場所を選択','会場名または緯度, 経度','地図をタップして選択','保存しました','拡大','縮小','OpenStreetMap からこの地域の地図を取得'],
    ko:['전체','도로 지도를 표시할 수 없습니다. 핀은 볼 수 있습니다.','위치 변경','검색','검색 시에만 키워드가 Photon으로 전송됩니다. 위도, 경도를 입력하거나 지도를 누르세요.','위치 저장','다른 이름으로 검색하거나 지도를 누르세요.','공연장 위치 선택','공연장 또는 위도, 경도','지도에서 위치 선택','위치 저장됨','확대','축소','OpenStreetMap에서 이 지역 지도 불러오기'],
  }
  const t = i => labels[typeof LiveMemoI18n === 'undefined' ? 'zh-CN' : LiveMemoI18n.getLocale()][i]
  const validPlace = p => p && typeof p.name === 'string' && typeof p.address === 'string' &&
    Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat)<=90 && Math.abs(p.lon)<=180 && !!(p.lat||p.lon)
  const locationKey = s => JSON.stringify([s.city.trim(),s.venue.trim()])
  const showKey = s => JSON.stringify([s.start,s.slot,s.startTime||'',s.timezone||'',locationKey(s)])
  const directPlace = s => validPlace(s.venuePlace) && s.venuePlace.location===locationKey(s) ? s.venuePlace : null
  function validZone(zone) {
    if (!zone || typeof zone!=='string') return false
    try { new Intl.DateTimeFormat('en',{timeZone:zone}); return true } catch { return false }
  }
  function saved(s) {
    const media = s.concertMedia
    return directPlace(s) || (media?.location===locationKey(s) && validPlace(media.place) ? media.place : null)
  }
  function settings(s) {
    const key=locationKey(s)
    let place=saved(s)
    if(!place && s.venue) {
      for(const other of db.items) {
        if(locationKey(other)===key) place=saved(other)
        if(place) break
      }
    }
    return {place}
  }

  const xy = p => [p.lat,p.lon]
  const coord = p => xy(p).map(v=>v.toFixed(5)).join(', ')
  const link = (url,text) => '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>'
  const osm = '© ' + link('https://www.openstreetmap.org/copyright','OpenStreetMap')
  let cleanup, streetsEnabled=false
  function panel(title, picking=false) {
    cleanup?.()
    sheet(esc(title), '<div class="map-view"><div id="atlas"></div><span hidden role="status" id="mapNotice"></span></div><section id="mapList"></section>')
    modal.className='map-dialog'+(picking?' picking':'')
    modal.scrollTop=0
    const canvas=$('#atlas'), list=$('#mapList'), notice=$('#mapNotice')
    const map=L.map(canvas,{zoomControl:false,minZoom:1,maxZoom:19,zoomSnap:0.25,
      maxBounds:[[-85,-180],[85,180]], maxBoundsViscosity:1,zoomAnimation:false,markerZoomAnimation:false})
    L.control.zoom({zoomInTitle:t(11),zoomOutTitle:t(12),position:'topright'}).addTo(map)
    map.attributionControl.setPrefix(false)
    const coast=L.geoJSON({type:'MultiPolygon',coordinates:mapLand},{
      interactive:false,renderer:L.svg(),style:{color:'#8caf9e',weight:0.8,fillColor:'#edf1dd',fillOpacity:1},
      attribution:link('https://www.naturalearthdata.com/','Natural Earth'),
    })
    const roads=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:osm,referrerPolicy:'strict-origin',noWrap:true,maxZoom:19,updateWhenIdle:true,keepBuffer:1,
    })
    const enable=document.createElement('button')
    enable.textContent=t(13)
    enable.className='map-streets'
    enable.hidden=true
    enable.onclick=()=>{ streetsEnabled=true; base() }
    canvas.parentElement.append(enable)
    function warn(missing) {
      notice.textContent=t(1)
      notice.hidden=!missing
    }
    roads.on('tileerror',()=>warn(true)).on('tileload',()=>warn(false))
    function base() {
      const wide=map.getZoom()<7
      enable.hidden=wide || !navigator.onLine || streetsEnabled
      if (wide) {
        roads.remove()
        if (!map.hasLayer(coast)) coast.addTo(map)
      } else {
        coast.remove()
        if (streetsEnabled && navigator.onLine && !map.hasLayer(roads)) roads.addTo(map)
        if (!navigator.onLine) roads.remove()
      }
      warn(!wide && !navigator.onLine)
      canvas.classList.toggle('wide',wide)
    }
    const observer=new ResizeObserver(()=>map.invalidateSize({animate:false}))
    observer.observe(canvas)
    map.on('zoomend',base)
    window.addEventListener('online',base)
    window.addEventListener('offline',base)
    // A close event from a previous sheet may arrive after this one opens.
    function onClose() { if(!modal.open) close() }
    function close() {
      observer.disconnect()
      window.removeEventListener('online',base)
      window.removeEventListener('offline',base)
      modal.removeEventListener('close',onClose)
      map.remove()
      if (!modal.open) modal.classList.remove('map-dialog','picking')
      cleanup=null
    }
    cleanup=close
    modal.addEventListener('close',onClose)
    return {map,list,canvas}
  }
  function pin(group,point,caption,action,active=false) {
    const icon=L.divIcon({className:'live-pin'+(active?' selected':''),iconSize:[28,28],
      html:'<b>'+ic('MapPin',16)+'</b><span>'+esc(caption)+'</span>'})
    const marker=L.marker(xy(point),{icon,title:caption,keyboard:!!action,riseOnHover:true})
    if(action) marker.on('click',action)
    marker.addTo(group)
    const el=marker.getElement()
    el.setAttribute('aria-label',caption)
    return el
  }

  // Labels may overlap at country scale. Keep the pin and the complete list accessible.
  function layout(canvas) {
    const area=canvas.getBoundingClientRect()
    const occupied=[...canvas.parentElement.querySelectorAll('.leaflet-control-zoom,.map-home:not([hidden])')].map(el=>el.getBoundingClientRect())
    const elements=[...canvas.querySelectorAll('.live-pin')]
    for(const el of elements) {
      const r=el.getBoundingClientRect()
      if(r.bottom>area.top && r.top<area.bottom && r.left<area.right && r.right>area.left) occupied.push(r)
    }
    for(const el of elements) {
      const label=el.querySelector('span')
      const point=el.getBoundingClientRect()
      label.hidden=point.bottom<=area.top || point.top>=area.bottom || point.left>=area.right || point.right<=area.left
      if(label.hidden) continue
      let placed=false
      for(const side of ['bottom','top','right','left']) {
        label.dataset.side=side
        label.style.marginLeft=''
        let r=label.getBoundingClientRect()
        if(side==='bottom'||side==='top') {
          const shift=Math.max(area.left+4-r.left,Math.min(0,area.right-4-r.right))
          if(shift) {
            label.style.marginLeft=shift+'px'
            r=label.getBoundingClientRect()
          }
        }
        if(r.left<area.left+2 || r.right>area.right-2 || r.bottom>area.bottom-15 || r.top<area.top) continue
        if(occupied.some(b=>r.left<b.right+1 && r.right>b.left-1 && r.top<b.bottom+1 && r.bottom>b.top-1)) continue
        occupied.push(r)
        placed=true
        break
      }
      label.hidden=!placed
    }
  }
  function showMap({pins,title,overview,openLabel},show) {
    const {map,list,canvas}=panel(title)
    if(!overview) {
      const p=pins[0]
      map.setView(xy(p),16)
      pin(map,p,p.name)
      const query=encodeURIComponent(p.name)
      list.innerHTML='<div class="map-place"><strong>'+esc(p.name)+'</strong><p>'+esc(p.subtitle)+'</p><small>'+coord(p)+'</small></div>'+
        '<div class="map-links">'+link('https://maps.apple.com/?ll='+xy(p)+'&q='+query,openLabel)+
        link('https://www.google.com/maps/search/?api=1&query='+xy(p),'Google Maps')+'</div>'+
        '<button class="map-edit">'+t(2)+'</button>'
      list.querySelector('button').onclick=()=>choose(show,p)
      return
    }
    const markers=L.layerGroup().addTo(map)
    const home=document.createElement('button')
    home.className='map-home'
    home.textContent=t(0)
    canvas.parentElement.append(home)
    let chosen, selected, last, cityZoom=9
    const sites=new Map()
    for(const city of pins) for(const venue of city.venues) {
      const key=xy(venue).join(',')
      if(!sites.has(key)) sites.set(key,{city,venues:[]})
      sites.get(key).venues.push(venue)
    }
    function fit(points,maxZoom) {
      map.fitBounds(points.map(xy),{padding:[46,51],maxZoom,animate:false})
    }
    function reset() {
      chosen=selected=null
      cityZoom=9
      fit(pins,7)
    }
    function cityView(city) {
      chosen=city
      selected=null
      if(city.venues.length) {
        cityZoom=Math.min(9,map.getBoundsZoom(L.latLngBounds(city.venues.map(xy)),false,[92,102]))
        fit(city.venues,14)
      }
      else map.setView(xy(city),11)
    }
    function venueView(city,venue) {
      chosen=city
      selected=venue
      map.setView(xy(venue),16,{animate:false})
    }
    function draw() {
      const near=map.getZoom()>=cityZoom
      markers.clearLayers()
      const bounds=map.getBounds(),center=map.getCenter()
      const inView=c=>c.venues.some(v=>bounds.contains(xy(v)))
      if(!near) { chosen=selected=null; cityZoom=9 }
      else if(!chosen || !inView(chosen)) {
        chosen=pins.filter(inView).sort((a,b)=>distance(a)-distance(b))[0]
        selected=null
      }
      function distance(c) { return Math.min(...c.venues.map(p=>center.distanceTo(xy(p)))) }
      for(const c of pins) {
        if(!near || !c.venues.length) pin(markers,c,c.name,()=>cityView(c))
      }
      if(near) for(const {city,venues} of sites.values()) {
        const p=venues.includes(selected)?selected:venues[0]
        const caption=p.name+(venues.length>1?' +'+(venues.length-1):'')
        pin(markers,p,caption,()=>venueView(city,p),p===selected)
      }
      home.hidden=!near && map.getZoom()<=2
      layout(canvas)
      const rows=chosen?.venues || pins
      if(last!==rows) {
        list.replaceChildren()
        last=rows
        if(chosen) {
          const h=document.createElement('h3')
          h.textContent=chosen.name+' · '+chosen.subtitle
          list.append(h)
        }
        for(const p of rows) {
          const button=document.createElement('button')
          button.className='map-item'
          button.innerHTML=ic(chosen?'MapPin':'Music2',18)+'<span>'+esc(p.name)+'</span><small>'+esc(p.subtitle)+'</small>'+ic('ChevronRight',14)
          button.onclick=()=>chosen?venueView(chosen,p):cityView(p)
          list.append(button)
        }
        list.scrollTop=0
      }
      list.querySelectorAll('button').forEach((button,i)=>{
        button.classList.toggle('current',rows[i]===selected)
        if(rows[i]===selected) button.scrollIntoView({block:'nearest'})
      })
    }
    home.onclick=reset
    reset()
    draw()
    // The city list changes the map height. Fit the overview to its final size.
    map.invalidateSize()
    reset()
    map.on('moveend',draw)
    draw()
  }
  const queries=new Map()
  async function choose(show,center) {
    const {map,list,canvas}=panel(venueMaps.t('pick'),true)
    const marker=L.layerGroup().addTo(map)
    map.setView(center?xy(center):[28,110], center?.name?16:center?11:3)
    list.innerHTML='<form id="placeForm"><input type="search" maxlength="180" required aria-label="'+t(8)+'" placeholder="'+t(8)+'"><button class="pill">'+t(3)+'</button></form>'+
      '<small>'+t(4)+' · '+osm+'</small><div class="geo-results" aria-live="polite"></div>'+
      '<button class="primary" disabled>'+t(5)+'</button>'
    const form=list.querySelector('form'),input=form.querySelector('input')
    const results=list.querySelector('.geo-results'),saveButton=list.querySelector('.primary')
    input.value=show.city+' '+show.venue
    results.textContent=t(9)
    let selected
    function select(p,focus) {
      if(!validPlace(p)) return
      selected=p
      marker.clearLayers()
      if(focus) map.setView(xy(p),16)
      pin(marker,p,p.name)
      results.textContent=p.name+' · '+(p.address||coord(p))
      saveButton.disabled=false
    }
    if(center?.name) select({name:center.name,address:center.subtitle,lat:center.lat,lon:center.lon},false)
    map.on('click',({latlng})=>select({name:show.venue,address:'',lat:latlng.lat,lon:latlng.wrap().lng},false))
    input.oninput=()=>{ saveButton.disabled=true; results.textContent=t(9) }
    form.onsubmit=async e=>{
      e.preventDefault()
      const q=input.value.trim()
      if(!q || form.querySelector('button').disabled) return
      saveButton.disabled=true
      const pair=q.match(/^(-?\d+(?:\.\d+)?)\s*[,，]\s*(-?\d+(?:\.\d+)?)$/)
      if(pair) {
        const p={name:show.venue,address:'',lat:+pair[1],lon:+pair[2]}
        if(validPlace(p)) select(p,true)
        else results.textContent=t(6)
        return
      }
      form.querySelector('button').disabled=true
      results.textContent='…'
      try {
        if(!queries.has(q)) {
          const url=new URL('https://photon.komoot.io/api/')
          url.searchParams.set('q',q)
          url.searchParams.set('limit',5)
          const r=await fetch(url,{credentials:'omit',referrerPolicy:'strict-origin',signal:AbortSignal.timeout(9000)})
          if(!r.ok) throw Error('Search failed')
          const data=await r.json()
          queries.set(q,data.features.map(({properties:p,geometry:g})=>({
            name:p.name||show.venue, address:[p.country,p.state,p.city,p.street,p.housenumber].filter(Boolean).join(' '),
            lon:g.coordinates[0],lat:g.coordinates[1],
          })).filter(validPlace))
        }
        if(!modal.open || !canvas.isConnected || input.value.trim()!==q) return
        results.replaceChildren()
        for(const p of queries.get(q)) {
          const b=document.createElement('button')
          b.textContent=p.name+' · '+p.address
          b.onclick=()=>select(p,true)
          results.append(b)
        }
        if(!results.childElementCount) results.textContent=t(6)
      } catch { results.textContent=t(6) }
      finally { form.querySelector('button').disabled=false }
    }
    saveButton.onclick=async()=>{
      if(!selected || busy || find(show.id)!==show) return
      show.venuePlace={...selected,location:locationKey(show)}
      if(await save(t(10))) await venueMaps.open(show)
    }
  }
  return {validPlace,validZone,directPlace,showKey,settings,showMap,choose}
})()
