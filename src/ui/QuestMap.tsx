import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import type { Quest } from "../chain/types";
import { pinHtml } from "./art";

const TILES = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>';

function baseMap(el: HTMLElement, center: [number, number], zoom: number) {
  const map = L.map(el, { zoomControl: true, attributionControl: true, worldCopyJump: true }).setView(center, zoom);
  L.tileLayer(TILES, { attribution: ATTR, subdomains: "abcd", maxZoom: 19 }).addTo(map);
  return map;
}

/** Map of field quests. Tapping a pin opens the quest. */
export function QuestMap({ quests, height = 420 }: { quests: Quest[]; height?: number | string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const nav = useNavigate();

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = baseMap(el.current, [20, 0], 2);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const placed = quests.filter((q) => q.lat != null && q.lng != null);
    for (const q of placed) {
      const marker = L.marker([q.lat!, q.lng!], {
        icon: L.divIcon({ html: pinHtml(q.rarity), className: "", iconSize: [34, 42], iconAnchor: [17, 40] }),
        title: q.title,
        keyboard: true,
      });
      marker.on("click", () => nav(`/q/${q.id}`));
      marker.bindTooltip(q.title, { direction: "top", offset: [0, -38] });
      g.addLayer(marker);
    }
    if (placed.length === 1) m.setView([placed[0].lat!, placed[0].lng!], 13);
    else if (placed.length > 1) m.fitBounds(L.latLngBounds(placed.map((q) => [q.lat!, q.lng!] as [number, number])), { padding: [40, 40], maxZoom: 13 });
  }, [quests, nav]);

  return <div ref={el} className="map" style={{ height }} />;
}

/** A map for picking a point. Shows the radius when given. */
export function PickMap({
  value,
  onPick,
  radius,
  height = 280,
}: {
  value: { lat: number; lng: number } | null;
  onPick: (p: { lat: number; lng: number }) => void;
  radius?: number;
  height?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const mark = useRef<L.Marker | null>(null);
  const ring = useRef<L.Circle | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = baseMap(el.current, value ? [value.lat, value.lng] : [20, 0], value ? 15 : 2);
    m.on("click", (e: L.LeafletMouseEvent) => pick.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    if (!value && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((p) => m.setView([p.coords.latitude, p.coords.longitude], 14), () => {}, { timeout: 6000 });
    }
    return () => {
      m.remove();
      map.current = null;
      mark.current = null;
      ring.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!value) return;
    const ll: [number, number] = [value.lat, value.lng];
    if (!mark.current) mark.current = L.marker(ll, { icon: L.divIcon({ html: pinHtml("uncommon"), className: "", iconSize: [34, 42], iconAnchor: [17, 40] }) }).addTo(m);
    else mark.current.setLatLng(ll);
    if (radius) {
      if (!ring.current) ring.current = L.circle(ll, { radius, color: "#1fd67a", weight: 1.5, fillOpacity: 0.12 }).addTo(m);
      else ring.current.setLatLng(ll).setRadius(radius);
    }
  }, [value, radius]);

  return <div ref={el} className="map" style={{ height }} />;
}
