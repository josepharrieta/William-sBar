import { s } from "@/lib/style";

const FOAM = [
  ["-90px", "-150px", "1.8", ".42s"],
  ["-40px", "-220px", "1.4", ".48s"],
  ["10px", "-260px", "2", ".5s"],
  ["70px", "-200px", "1.5", ".55s"],
  ["120px", "-130px", "1.9", ".6s"],
  ["-130px", "-60px", "1.2", ".65s"],
  ["140px", "-40px", "1.1", ".7s"],
  ["-20px", "-120px", "2.2", ".74s"],
  ["40px", "-90px", "1.6", ".8s"],
] as const;

function Bottle() {
  return (
    <svg width="120" height="300" viewBox="0 0 120 300" fill="none">
      <path d="M46 40h28v8c0 10 2 18 8 30 8 16 20 30 20 60v140a14 14 0 0 1-14 14H32a14 14 0 0 1-14-14V138c0-30 12-44 20-60 6-12 8-20 8-30z" fill="rgba(229,168,95,.25)" stroke="rgba(255,235,210,.75)" strokeWidth="3" />
      <path d="M30 150v110" stroke="rgba(255,244,230,.5)" strokeWidth="4" strokeLinecap="round" />
      <rect x="40" y="36" width="40" height="8" rx="3" fill="rgba(255,235,210,.4)" />
    </svg>
  );
}

function Cap({ className }: { className: string }) {
  return (
    <div style={s("position:absolute;left:31px;top:12px")} className={className}>
      <svg width="58" height="24" viewBox="0 0 58 24" fill="none">
        <path d="M3 21 7 6h44l4 15z" fill="#e5a85f" stroke="#f7efe6" strokeWidth="2" strokeLinejoin="round" />
        <path d="M15 8v11M24 8v11M33 8v11M42 8v11" stroke="#8a4f16" strokeWidth="2" />
      </svg>
    </div>
  );
}

// Botella que se destapa al entrar ("¡Pura vida!") y tapa que se cierra al salir ("¡Hasta luego!").
export function Overlay({ kind }: { kind: "open" | "close" }) {
  if (kind === "open") {
    return (
      <div className="ov ov-open" aria-hidden="true">
        <div className="liquid liq-up"></div>
        <div className="scene scene-open">
          <div style={s("position:relative;width:120px;height:300px")}>
            <Bottle />
            <Cap className="cap-pop" />
            {FOAM.map(([dx, dy, sc, delay]) => (
              <div key={delay} className="foam" style={s(`--dx:${dx};--dy:${dy};--s:${sc};animation-delay:${delay}`)}></div>
            ))}
          </div>
          <div className="ovtext">¡Pura vida!</div>
        </div>
      </div>
    );
  }
  return (
    <div className="ov ov-close" aria-hidden="true">
      <div className="liquid liq-down"></div>
      <div className="scene scene-close">
        <div style={s("position:relative;width:120px;height:300px")}>
          <Bottle />
          <div className="ring"></div>
          <Cap className="cap-drop" />
        </div>
        <div className="ovtext" style={s("animation-duration:2.1s")}>¡Hasta luego!</div>
      </div>
    </div>
  );
}
