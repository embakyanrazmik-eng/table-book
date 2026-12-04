import { useEffect, useState } from "react";
import RestaurantRow from "./components/RestaurantRow.jsx";

export default function App() {
  const [restaurants, setRestaurants] = useState([]); // useState — պահում է ռեստորանների ցանկը
  const [status, setStatus] = useState("loading"); // useState — պահում է վիճակը՝ loading, error կամ ready

  // useEffect — էջը բացվելիս մեկ անգամ բեռնում է ռեստորանները
  useEffect(() => {
    fetch("/api/restaurants") // fetch — հարցում է ուղարկում սերվերին (Vite-ի proxy-ի միջոցով)
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then((data) => {
        // Սերվերը այստեղ վերադարձնում է զանգված, իսկ { restaurants: [...] } ձևն էլ է ընդունվում
        setRestaurants(Array.isArray(data) ? data : data.restaurants || []);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <a className="brand" href="/">Table<span>Book</span></a>
        </div>
      </header>

      <section className="hero-banner">
        <div className="wrap">
          <p className="eyebrow">Հայաստանի լավագույն սեղանները</p>
          <h1>Ամրագրեք սեղան</h1>
          <p className="hero-text">Ընտրեք ռեստորանը, օրը, հյուրերի քանակը և ժամը։</p>
        </div>
      </section>

      <main className="wrap container">
        <section id="restaurants">
          <div className="section-head">
            <h2 className="section-title">Ռեստորաններ</h2>
            {status === "ready" && <p className="count">{restaurants.length} ռեստորան</p>}
          </div>

          {status === "loading" && <p className="muted ledger-status">Բեռնվում է…</p>}
          {status === "error" && <p className="error ledger-status">Չհաջողվեց բեռնել ռեստորանները։ Փորձեք մի փոքր ուշ։</p>}
          {status === "ready" && restaurants.length === 0 && <p className="muted ledger-status">Ռեստորաններ դեռ չկան</p>}

          {status === "ready" && restaurants.length > 0 && (
            <div className="card ledger-card">
              <table className="ledger list">
                <thead>
                  <tr>
                    <th>Անուն</th>
                    <th>Հասցե</th>
                  </tr>
                </thead>
                <tbody>
                  {/* map — յուրաքանչյուր ռեստորանի համար նկարում է մեկ տող, key-ը՝ id-ն */}
                  {restaurants.map((r) => (
                    <RestaurantRow key={r.id} restaurant={r} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
