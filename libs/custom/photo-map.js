// Leaflet and MarkerCluster are only needed after opening Photos.
export async function createMap(container, photos, openPhoto) {
  const lib = container.dataset.lib;
  function load(file) {
    return new Promise((resolve, reject) => {
      const css = file.endsWith('.css');
      const tag = document.createElement(css ? 'link' : 'script');
      tag.onload = resolve;
      tag.onerror = reject;
      if (css) {
        tag.rel = 'stylesheet';
        tag.href = lib + file;
      } else {
        tag.src = lib + file;
      }
      document.head.appendChild(tag);
    });
  }
  await Promise.all([load('leaflet.css'), load('MarkerCluster.css'),
    load('leaflet.js').then(() => load('leaflet.markercluster.js'))]);

  const L = window.L;
  const map = L.map(container, {
    scrollWheelZoom: false, zoomSnap: 0.1, minZoom: 0, maxZoom: 18,
    maxBounds: [[-85, -30], [85, 330]], zoomControl: false
  });
  L.control.zoom({position: 'topright'}).addTo(map);
  let overviewZoom;
  function overview() {
    map.fitBounds([[-40, -17], [59, 280]], { padding: [20, 20], animate: false });
    overviewZoom = map.getZoom();
  }
  overview();
  const reset = L.control({position: 'topright'});
  reset.onAdd = () => {
    const wrap = L.DomUtil.create('div', 'leaflet-bar');
    const button = L.DomUtil.create('button', 'map-reset', wrap);
    button.type = 'button';
    button.title = 'Show all locations';
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<i class="fa fa-globe" aria-hidden="true"></i>';
    L.DomEvent.disableClickPropagation(wrap);
    button.addEventListener('click', overview);
    return wrap;
  };
  reset.addTo(map);
  new ResizeObserver(() => {
    if (!container.clientWidth) return;
    const fitAll = map.getZoom() === overviewZoom;
    map.invalidateSize({animate: false});
    if (fitAll) overview();
  }).observe(container);

  // Start with a local Pacific-centred map. Request street tiles only on zoom.
  L.imageOverlay(container.dataset.world, [[-85.051129, -30], [85.051129, 330]],
    { className: 'photo-land', attribution: 'Natural Earth' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    minZoom: 3, maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  const markers = L.markerClusterGroup({
    maxClusterRadius: 32, showCoverageOnHover: false,
    iconCreateFunction(cluster) {
      return L.divIcon({className: 'photo-cluster', iconSize: [32, 32], html: String(cluster.getChildCount())});
    }
  });
  const byImage = new Map();
  photos.forEach((item, index) => {
    const { lat, lon, approximate } = item.dataset;
    if (!lat || !lon) return;
    const title = item.querySelector('img').alt;
    const marker = L.marker([Number(lat), Number(lon) < -30 ? Number(lon) + 360 : Number(lon)], {
      title, icon: L.divIcon({
        className: 'photo-pin' + (approximate !== undefined ? ' approximate' : ''),
        iconSize: [18, 18]
      })
    });
    marker.on('add', () => marker.getElement().setAttribute('aria-label', title));
    marker.on('click', () => openPhoto(index, marker.getElement()));
    byImage.set(item.querySelector('img').src, marker);
    markers.addLayer(marker);
  });
  map.addLayer(markers);

  // The carousel and archive share images but have different display orders.
  const panel = container.closest('#hobbies-photos');
  let highlighted;
  function highlight() {
    highlighted?.classList.remove('is-highlighted');
    const item = panel.querySelector('.photo-item:hover') || panel.querySelector('.photo-item:focus-visible');
    const marker = item && byImage.get(item.querySelector('img').src);
    highlighted = marker && markers.getVisibleParent(marker)?.getElement();
    highlighted?.classList.add('is-highlighted');
  }
  panel.querySelectorAll('.photo-item').forEach(item => {
    for (const event of ['mouseenter', 'mouseleave', 'focus', 'blur']) {
      item.addEventListener(event, highlight);
    }
  });
  markers.on('animationend spiderfied unspiderfied', highlight);
  map.on('moveend', highlight);
  highlight();
}
