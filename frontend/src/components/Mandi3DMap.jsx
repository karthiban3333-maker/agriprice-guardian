import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { ColumnLayer, ScatterplotLayer } from "@deck.gl/layers";
import { RotateCcw, CloudRain } from "lucide-react";
import { formatINR, formatDate } from "../utils/format";
import { getCappedDPR } from "../utils/webgl";

const COLOR_RGBA = {
  green: [35, 134, 83, 230],
  yellow: [231, 168, 62, 230],
  red: [220, 38, 38, 225],
  grey: [148, 163, 184, 190],
};

const OSM_RASTER_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

export default function Mandi3DMap({
  mandis,
  farmerCoords,
  district,
  selectedMandiId,
  onSelectMandi,
  isMobile,
  effectsDisabled,
  tabVisible,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlayRef = useRef(null);
  const [hovered, setHovered] = useState(null);
  const [pulsePhase, setPulsePhase] = useState(0);

  const visibleMandis = isMobile ? mandis.slice(0, 6) : mandis;
  const maxPrice = Math.max(...visibleMandis.map((m) => m.modal_price || 0), 3500);
  const defaultPitch = isMobile ? 35 : 55;

  // Initialize MapLibre + Deck.gl MapboxOverlay once
  useEffect(() => {
    if (!containerRef.current) return;

    const styleUrl = import.meta.env.VITE_MAP_STYLE_URL || OSM_RASTER_STYLE;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleUrl,
      center: [farmerCoords.lng, farmerCoords.lat],
      zoom: isMobile ? 8.3 : 9.0,
      pitch: defaultPitch,
      bearing: -15,
      pixelRatio: getCappedDPR(),
      antialias: !isMobile,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");

    const overlay = new MapboxOverlay({
      interleaved: false,
      layers: [],
    });
    map.addControl(overlay);

    mapRef.current = map;
    overlayRef.current = overlay;

    return () => {
      try {
        map.removeControl(overlay);
        map.remove();
      } catch {
        // Ignore cleanup errors
      }
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, []);

  // Subtle pulsing ring on desktop only when visible & effects enabled
  useEffect(() => {
    if (isMobile || effectsDisabled || !tabVisible) return;
    let rafId;
    let start = performance.now();
    const tick = (now) => {
      if (now - start > 60) {
        setPulsePhase((p) => (p + 0.08) % 1);
        start = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isMobile, effectsDisabled, tabVisible]);

  // Fly to selected mandi
  useEffect(() => {
    if (!mapRef.current || !selectedMandiId) return;
    const m = mandis.find((x) => x.id === selectedMandiId);
    if (m) {
      mapRef.current.flyTo({
        center: [m.longitude, m.latitude],
        zoom: 10.2,
        pitch: defaultPitch,
        duration: effectsDisabled ? 0 : 900,
      });
    }
  }, [selectedMandiId]);

  // Update deck.gl layers when data/pulse changes
  useEffect(() => {
    if (!overlayRef.current) return;

    const bestMandi = visibleMandis.find((m) => m.is_best_net_return);

    const layers = [
      // Farmer location marker
      new ScatterplotLayer({
        id: "farmer-origin",
        data: [{ position: [farmerCoords.lng, farmerCoords.lat], district }],
        getPosition: (d) => d.position,
        getFillColor: [59, 130, 246, 230],
        getLineColor: [255, 255, 255, 255],
        lineWidthMinPixels: 2,
        stroked: true,
        getRadius: 2200,
        radiusMinPixels: 7,
        radiusMaxPixels: 14,
      }),
    ];

    if (bestMandi && !isMobile) {
      layers.push(
        new ScatterplotLayer({
          id: "best-mandi-pulse",
          data: [bestMandi],
          getPosition: (d) => [d.longitude, d.latitude],
          getRadius: 3200 + pulsePhase * 3200,
          stroked: true,
          filled: false,
          lineWidthMinPixels: 2,
          getLineColor: [35, 134, 83, Math.round(220 * (1 - pulsePhase))],
        })
      );
    }

    layers.push(
      new ColumnLayer({
        id: "mandi-price-columns",
        data: visibleMandis,
        diskResolution: isMobile ? 10 : 16,
        radius: isMobile ? 1800 : 2100,
        extruded: true,
        elevationScale: 1,
        pickable: true,
        getPosition: (d) => [d.longitude, d.latitude],
        getElevation: (d) => {
          if (!d.modal_price) return 600;
          return Math.round((d.modal_price / maxPrice) * 14000) + 1500;
        },
        getFillColor: (d) => COLOR_RGBA[d.marker_color] || COLOR_RGBA.grey,
        onHover: (info) => {
          setHovered(info.object || null);
        },
        onClick: (info) => {
          if (info.object) {
            setHovered(info.object);
            onSelectMandi?.(info.object.id);
          }
        },
      })
    );

    overlayRef.current.setProps({ layers });
  }, [visibleMandis, farmerCoords.lat, farmerCoords.lng, pulsePhase, isMobile]);

  const resetCamera = () => {
    mapRef.current?.flyTo({
      center: [farmerCoords.lng, farmerCoords.lat],
      zoom: isMobile ? 8.3 : 9.0,
      pitch: defaultPitch,
      bearing: -15,
      duration: effectsDisabled ? 0 : 700,
    });
  };

  return (
    <div className="relative w-full h-[320px] sm:h-[400px] rounded-xl overflow-hidden border border-emerald-900/15 bg-slate-100">
      <div ref={containerRef} className="w-full h-full" />

      {/* Camera Reset + Scale Legend */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-2 max-w-[240px]">
        <button
          type="button"
          onClick={resetCamera}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 text-[#174D35] dark:text-emerald-300 shadow border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 w-fit hover:bg-white"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset 3D View
        </button>
        <div className="px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 shadow border border-slate-200 dark:border-slate-700 text-[11px] text-[#1D2B24] dark:text-slate-200">
          <p className="font-bold">3D Column Height = Modal Price</p>
          <p className="text-[10px] text-slate-500">
            Scaled up to {formatINR(maxPrice)}/qtl • Straight-line Haversine km only
          </p>
        </div>
      </div>

      {/* Hover / Tap Tooltip */}
      {hovered && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-xs z-10 p-3.5 rounded-xl bg-white/95 dark:bg-slate-900/95 shadow-xl border border-emerald-900/15 text-xs space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#174D35] dark:text-emerald-300">{hovered.name}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F3EA] text-[#174D35]">
              {hovered.marker_label}
            </span>
          </div>
          <p className="text-slate-500">
            {hovered.district} • Est. {hovered.straight_line_distance_km} km (straight-line)
          </p>
          {hovered.modal_price ? (
            <>
              <p>
                Modal Price: <strong>{formatINR(hovered.modal_price)}/qtl</strong> • Est. Net:{" "}
                <strong className="text-[#238653]">{formatINR(hovered.estimated_net_per_quintal)}/qtl</strong>
              </p>
              <p className="text-[10px] text-slate-500">
                {formatDate(hovered.price_date)} • {hovered.source} ({hovered.data_category})
              </p>
            </>
          ) : (
            <p className="text-slate-500">No recent price data for selected crop.</p>
          )}
          <p className="text-[11px] text-sky-800 dark:text-sky-300 inline-flex items-center gap-1">
            <CloudRain className="w-3 h-3" />
            {hovered.weather_available ? `Weather: ${hovered.weather_risk}` : "Weather data unavailable"}
          </p>
        </div>
      )}
    </div>
  );
}
