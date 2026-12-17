'use client';

import { useEffect, useRef } from 'react';
import type * as L from 'leaflet';

type Point = { lat: number; lng: number };
type Polygon = { id: number | string; name: string; points: [number, number][]; highlight?: boolean };

/**
 * One map component for the whole site (OpenStreetMap tiles).
 * - pick: click to choose a point (addresses, store location)
 * - draw: click to add polygon corners (zones), points are [lng, lat]
 * - markers: show rider and drop points on order tracking
 */
export default function MapView({
  center, zoom = 13, height = 320, pick, onPick, polygons = [], draw, onDraw, markers = [],
}: {
  center: Point;
  zoom?: number;
  height?: number;
  pick?: Point | null;
  onPick?: (p: Point) => void;
  polygons?: Polygon[];
  draw?: [number, number][];
  onDraw?: (pts: [number, number][]) => void;
  markers?: (Point & { label: string; color?: string })[];
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const leaflet = useRef<typeof L | null>(null);
  const cb = useRef({ onPick, onDraw, draw });
  cb.current = { onPick, onDraw, draw };

  useEffect(() => {
    let cancelled = false;
    import('leaflet').then((mod) => {
      if (cancelled || !el.current || map.current) return;
      const Lf = (mod as unknown as { default?: typeof L }).default ?? (mod as unknown as typeof L);
      leaflet.current = Lf;
      const m = Lf.map(el.current).setView([center.lat, center.lng], zoom);
      Lf.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(m);
      layer.current = Lf.layerGroup().addTo(m);
      m.on('click', (e: L.LeafletMouseEvent) => {
        const p = { lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) };
        cb.current.onPick?.(p);
        if (cb.current.onDraw) cb.current.onDraw([...(cb.current.draw ?? []), [p.lng, p.lat]]);
      });
      map.current = m;
      redraw();
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setView([center.lat, center.lng], map.current.getZoom());
  }, [center.lat, center.lng]);

  useEffect(redraw);

  function redraw() {
    const Lf = leaflet.current;
    const g = layer.current;
    if (!Lf || !g) return;
    g.clearLayers();
    const dot = (color: string) =>
      Lf.divIcon({ className: '', html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 0 0 1px #0004"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] });
    for (const p of polygons) {
      Lf.polygon(p.points.map(([lng, lat]) => [lat, lng] as [number, number]), {
        color: p.highlight ? '#e11d48' : '#57534e', weight: p.highlight ? 3 : 1.5, fillOpacity: p.highlight ? 0.15 : 0.05,
      }).bindTooltip(p.name).addTo(g);
    }
    if (draw?.length) {
      Lf.polygon(draw.map(([lng, lat]) => [lat, lng] as [number, number]), { color: '#e11d48', dashArray: '6 4' }).addTo(g);
      draw.forEach(([lng, lat]) => Lf.marker([lat, lng], { icon: dot('#e11d48') }).addTo(g));
    }
    if (pick) Lf.marker([pick.lat, pick.lng], { icon: dot('#e11d48') }).addTo(g);
    for (const mk of markers) Lf.marker([mk.lat, mk.lng], { icon: dot(mk.color ?? '#2563eb') }).bindTooltip(mk.label).addTo(g);
  }

  return <div ref={el} style={{ height }} className="z-0 w-full overflow-hidden rounded-xl border border-stone-200" />;
}
