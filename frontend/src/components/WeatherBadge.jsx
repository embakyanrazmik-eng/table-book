import { useEffect, useState } from "react";

// One request per page load: StrictMode runs effects twice in dev, so both runs share this promise.
let request = null;

function loadWeather() {
  // fetch — միայն մեր սերվերին (/api/weather), Open-Meteo-ին ուղիղ չենք դիմում
  request ??= fetch("/api/weather").then((res) => {
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }).then((d) => {
    if (typeof d.temperature !== "number" || typeof d.text !== "string") throw new Error("bad_json");
    return d;
  });
  return request;
}

// Yerevan weather in the hero, from GET /api/weather.
export default function WeatherBadge() {
  const [weather, setWeather] = useState(null);
  const [status, setStatus] = useState("loading");

  // useEffect — էջը բացվելիս մեկ անգամ բեռնում է եղանակը
  useEffect(() => {
    let live = true;
    loadWeather()
      .then((d) => { if (live) { setWeather(d); setStatus("ready"); } })
      .catch(() => { if (live) setStatus("error"); });
    return () => { live = false; };
  }, []);

  if (status === "loading") return <p className="weather">Եղանակը բեռնվում է…</p>;
  // return null — սխալի դեպքում (502, ցանց, սխալ JSON) ոչինչ չենք ցույց տալիս
  if (status === "error") return null;
  return <p className="weather">Երևան՝ {weather.temperature}°C, {weather.text}</p>;
}
