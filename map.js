/* Street map with an offline municipal outline as a connection fallback. */
(() => {
  'use strict';
  const data = window.PRAVIDA_MAP;
  const WIDTH = 900, HEIGHT = 560;
  const [west, south, east, north] = data.bounds;
  const byIbge = new Map(data.cities.map(city => [city.ibge, city]));
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  class LocalMap {
    constructor(element, options = {}) {
      this.element = typeof element === 'string' ? document.querySelector(element) : element;
      this.onSelect = options.onSelect || (() => {});
      this.readOnly = Boolean(options.readOnly);
      this.cityIbge = null;
      this.point = null;
      this.view = { x: 0, y: 0, w: WIDTH, h: HEIGHT };
      this.drag = null;
      this.element.innerHTML = `<div class="local-map-title"><strong>Municípios de São Paulo</strong><span>Mapa local · ruas exigem conexão à internet</span></div><svg class="local-map-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-label="Mapa dos municípios de São Paulo"><rect width="900" height="560" fill="#e8f3f8"/>${data.cities.map(city => `<path class="map-city" data-ibge="${city.ibge}" d="${city.path}"><title>${escape(city.name)}</title></path>`).join('')}<g class="map-point" style="display:none"><circle r="10" fill="#e65535" stroke="white" stroke-width="3"/><circle r="3" fill="white"/></g></svg><div class="local-map-controls"><button type="button" data-map-action="zoom-in" aria-label="Aproximar">+</button><button type="button" data-map-action="zoom-out" aria-label="Afastar">−</button><button type="button" data-map-action="reset" aria-label="Mostrar estado inteiro">⌂</button></div><div class="local-map-caption">${this.readOnly ? 'Ponto informado pelo município' : 'Clique para marcar o ponto · arraste ou use a roda do mouse para navegar'}</div>`;
      this.svg = this.element.querySelector('svg');
      this.pointElement = this.element.querySelector('.map-point');
      this.element.querySelector('.local-map-controls').addEventListener('click', event => {
        const action = event.target.closest('button')?.dataset.mapAction;
        if (action === 'zoom-in') this.zoom(.65);
        if (action === 'zoom-out') this.zoom(1.55);
        if (action === 'reset') this.reset();
      });
      this.svg.addEventListener('wheel', event => { event.preventDefault(); this.zoom(event.deltaY < 0 ? .78 : 1.28, this.toSvgPoint(event)); }, { passive: false });
      this.svg.addEventListener('pointerdown', event => { if (event.button !== 0) return; this.drag = { x: event.clientX, y: event.clientY, origin: { ...this.view }, moved: false }; this.svg.setPointerCapture(event.pointerId); });
      this.svg.addEventListener('pointermove', event => {
        if (!this.drag) return;
        const dx = event.clientX - this.drag.x, dy = event.clientY - this.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
        if (this.drag.moved) { const rect = this.svg.getBoundingClientRect(); this.view.x = this.drag.origin.x - dx * this.view.w / rect.width; this.view.y = this.drag.origin.y - dy * this.view.h / rect.height; this.applyView(); }
      });
      this.svg.addEventListener('pointerup', event => {
        if (!this.drag) return;
        const moved = this.drag.moved;
        this.drag = null;
        if (!moved && !this.readOnly) { const point = this.toSvgPoint(event); const coordinate = this.unproject(point.x, point.y); this.setPoint(coordinate.lat, coordinate.lng); this.onSelect(coordinate); }
      });
      this.svg.addEventListener('pointercancel', () => { this.drag = null; });
      if (options.cityIbge) this.focusCity(options.cityIbge);
      if (Number.isFinite(Number(options.lat)) && Number.isFinite(Number(options.lng)) && options.lat !== '' && options.lng !== '') this.setPoint(Number(options.lat), Number(options.lng));
    }
    project(lat, lng) { return { x: (lng - west) / (east - west) * WIDTH, y: (north - lat) / (north - south) * HEIGHT }; }
    unproject(x, y) { return { lat: north - y / HEIGHT * (north - south), lng: west + x / WIDTH * (east - west) }; }
    toSvgPoint(event) { const point = this.svg.createSVGPoint(); point.x = event.clientX; point.y = event.clientY; return point.matrixTransform(this.svg.getScreenCTM().inverse()); }
    applyView() { this.svg.setAttribute('viewBox', `${this.view.x} ${this.view.y} ${this.view.w} ${this.view.h}`); const circles = this.pointElement.querySelectorAll('circle'); circles[0].setAttribute('r', this.view.w * .014); circles[0].setAttribute('stroke-width', this.view.w * .004); circles[1].setAttribute('r', this.view.w * .004); this.svg.querySelectorAll('.map-record-marker').forEach(marker => marker.setAttribute('r', this.view.w * .007)); }
    zoom(factor, center = { x: this.view.x + this.view.w / 2, y: this.view.y + this.view.h / 2 }) { const width = Math.max(5, Math.min(WIDTH * 1.5, this.view.w * factor)); const height = width * HEIGHT / WIDTH; this.view = { x: center.x - (center.x - this.view.x) / this.view.w * width, y: center.y - (center.y - this.view.y) / this.view.h * height, w: width, h: height }; this.applyView(); }
    reset() { this.view = { x: 0, y: 0, w: WIDTH, h: HEIGHT }; this.applyView(); }
    focusCity(ibge) { const city = byIbge.get(String(ibge)); if (!city) return; this.cityIbge = String(ibge); this.element.setAttribute('aria-label', `Mapa de ${city.name}`); this.svg.querySelectorAll('.map-city.selected').forEach(path => path.classList.remove('selected')); this.svg.querySelector(`[data-ibge="${ibge}"]`)?.classList.add('selected'); const [x1, y1, x2, y2] = city.bounds; const width = Math.max(12, Math.min(900, Math.max((x2 - x1) * 3, (y2 - y1) * 3 * WIDTH / HEIGHT))); const height = width * HEIGHT / WIDTH; this.view = { x: (x1 + x2 - width) / 2, y: (y1 + y2 - height) / 2, w: width, h: height }; this.applyView(); this.element.querySelector('.local-map-title strong').textContent = city.name; }
    focusPoint(lat, lng) { if (!Number.isFinite(lat) || !Number.isFinite(lng)) return; const { x, y } = this.project(lat, lng); const w = 18, h = w * HEIGHT / WIDTH; this.view = { x: x - w / 2, y: y - h / 2, w, h }; this.applyView(); this.setPoint(lat, lng); }
    setPoint(lat, lng) { if (!Number.isFinite(lat) || !Number.isFinite(lng)) return; this.point = { lat, lng }; const { x, y } = this.project(lat, lng); this.pointElement.setAttribute('transform', `translate(${x} ${y})`); this.pointElement.style.display = ''; this.applyView(); }
    clearPoint() { this.point = null; this.pointElement.style.display = 'none'; }
    setRecords(records, onRecordClick) {
      this.svg.querySelector('.map-record-layer')?.remove();
      const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      layer.setAttribute('class', 'map-record-layer');
      for (const record of records) {
        const lat = Number(record.fields?.latitude), lng = Number(record.fields?.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !record.fields?.latitude || !record.fields?.longitude) continue;
        const { x, y } = this.project(lat, lng);
        const marker = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        marker.setAttribute('cx', x); marker.setAttribute('cy', y); marker.setAttribute('r', 5);
        marker.setAttribute('class', 'map-record-marker'); marker.setAttribute('tabindex', '0');
        marker.setAttribute('role', 'button'); marker.setAttribute('aria-label', `Ver ${record.city}, ${record.id}`);
        marker.addEventListener('click', () => { this.focusPoint(lat, lng); onRecordClick(record); });
        marker.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.focusPoint(lat, lng); onRecordClick(record); } });
        layer.append(marker);
      }
      this.svg.append(layer);
      this.applyView();
    }
    destroy() { this.element.innerHTML = ''; }
  }
  class StreetMap {
    constructor(element, options = {}) {
      this.element = element;
      this.options = options;
      this.cityIbge = options.cityIbge || null;
      this.point = Number.isFinite(Number(options.lat)) && Number.isFinite(Number(options.lng)) && options.lat !== '' && options.lng !== '' ? { lat: Number(options.lat), lng: Number(options.lng) } : null;
      this.ready = false;
      this.fallbackMap = null;
      this.failedRequests = 0;
      this.recordMarkers = [];
      if (!window.maplibregl || (typeof window.maplibregl.supported === 'function' && !window.maplibregl.supported())) { this.fallback(); return; }
      try {
        this.map = new window.maplibregl.Map({
          container: element,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: this.point && options.focusPoint ? [this.point.lng, this.point.lat] : [-48.6, -22.7], zoom: this.point && options.focusPoint ? 16 : 7,
          attributionControl: false
        });
        this.map.addControl(new window.maplibregl.NavigationControl(), 'top-right');
        this.map.addControl(new window.maplibregl.AttributionControl({ compact: true }));
        this.map.on('load', () => {
          this.ready = true;
          if (this.point && options.focusPoint) this.focusPoint(this.point.lat, this.point.lng);
          else if (this.cityIbge) this.focusCity(this.cityIbge);
          if (this.point) this.setPoint(this.point.lat, this.point.lng);
          if (this.records) this.setRecords(this.records, this.onRecordClick);
          if (this.pendingFocus) this.focusPoint(this.pendingFocus.lat, this.pendingFocus.lng);
        });
        this.map.on('error', () => { if (++this.failedRequests >= 3) this.fallback(); });
        this.map.on('click', event => {
          if (options.readOnly) return;
          const { lat, lng } = event.lngLat;
          this.setPoint(lat, lng);
          options.onSelect?.({ lat, lng });
        });
        this.timeout = setTimeout(() => { if (!this.ready) this.fallback(); }, 10000);
      } catch (_) { this.fallback(); }
    }
    fallback() {
      if (this.fallbackMap) return;
      clearTimeout(this.timeout);
      try { this.marker?.remove(); this.map?.remove(); } catch (_) { /* Map may not have initialized. */ }
      this.map = null;
      this.element.innerHTML = '';
      this.fallbackMap = new LocalMap(this.element, { ...this.options, cityIbge: this.cityIbge, lat: this.point?.lat ?? '', lng: this.point?.lng ?? '' });
      if (this.pendingFocus) this.fallbackMap.focusPoint(this.pendingFocus.lat, this.pendingFocus.lng);
      else if (this.point && this.options.focusPoint) this.fallbackMap.focusPoint(this.point.lat, this.point.lng);
      if (this.records) this.fallbackMap.setRecords(this.records, this.onRecordClick);
    }
    resize() { this.map?.resize(); }
    focusCity(ibge) {
      this.cityIbge = String(ibge);
      if (this.fallbackMap) { this.fallbackMap.focusCity(ibge); return; }
      if (!this.ready) return;
      const city = byIbge.get(this.cityIbge);
      if (!city) return;
      this.element.setAttribute('aria-label', `Mapa de ${city.name}`);
      const [x1, y1, x2, y2] = city.bounds;
      const longitude = x => west + x / WIDTH * (east - west);
      const latitude = y => north - y / HEIGHT * (north - south);
      const padLng = Math.max(.025, (longitude(x2) - longitude(x1)) * .45);
      const padLat = Math.max(.025, (latitude(y1) - latitude(y2)) * .45);
      this.map.fitBounds([[longitude(x1) - padLng, latitude(y2) - padLat], [longitude(x2) + padLng, latitude(y1) + padLat]], { padding: 24, maxZoom: 14, duration: 0 });
      if (this.map.getZoom() < 13) this.map.easeTo({ zoom: 13, duration: 450 });
    }
    focusPoint(lat, lng) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      this.pendingFocus = { lat, lng };
      if (this.fallbackMap) { this.fallbackMap.focusPoint(lat, lng); return; }
      if (!this.ready) return;
      this.map.flyTo({ center: [lng, lat], zoom: 16, duration: 500 });
    }
    setPoint(lat, lng) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      this.point = { lat, lng };
      if (this.fallbackMap) { this.fallbackMap.setPoint(lat, lng); return; }
      if (!this.ready) return;
      if (!this.marker) this.marker = new window.maplibregl.Marker({ color: '#e65535' }).setLngLat([lng, lat]).addTo(this.map);
      else this.marker.setLngLat([lng, lat]);
    }
    clearPoint() { this.point = null; this.marker?.remove(); this.marker = null; this.fallbackMap?.clearPoint(); }
    setRecords(records, onRecordClick) {
      this.records = records;
      this.onRecordClick = onRecordClick;
      if (this.fallbackMap) { this.fallbackMap.setRecords(records, onRecordClick); return; }
      if (!this.ready) return;
      this.recordMarkers.forEach(marker => marker.remove());
      this.recordMarkers = [];
      const points = [];
      for (const record of records) {
        const lat = Number(record.fields?.latitude), lng = Number(record.fields?.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !record.fields?.latitude || !record.fields?.longitude) continue;
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'street-record-marker';
        button.title = `${record.city} · ${record.id}`;
        button.setAttribute('aria-label', `Ver ${record.city}, ${record.id}`);
        button.addEventListener('click', event => { event.stopPropagation(); this.focusPoint(lat, lng); onRecordClick(record); });
        this.recordMarkers.push(new window.maplibregl.Marker({ element: button, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(this.map));
        points.push([lng, lat]);
      }
      if (points.length && this.options.fitRecords) this.resetRecordsView();
    }
    resetRecordsView() {
      if (this.fallbackMap) { this.fallbackMap.reset(); return; }
      if (!this.ready || !this.records?.length) return;
      const points = this.records.filter(record => record.fields?.latitude !== '' && record.fields?.longitude !== '').map(record => [Number(record.fields.longitude), Number(record.fields.latitude)]).filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat));
      if (!points.length) return;
      const bounds = points.reduce((box, point) => box.extend(point), new window.maplibregl.LngLatBounds(points[0], points[0]));
      this.map.fitBounds(bounds, { padding: 70, maxZoom: 9, duration: 400 });
    }
    destroy() { clearTimeout(this.timeout); this.marker?.remove(); this.recordMarkers.forEach(marker => marker.remove()); this.map?.remove(); this.fallbackMap?.destroy(); this.element.innerHTML = ''; }
  }
  window.LocalMap = LocalMap;
  window.StreetMap = StreetMap;
})();
