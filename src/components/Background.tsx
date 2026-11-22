import { s } from "@/lib/style";

// Fondo del prototipo: negro y café, capa para la foto del bar y tres luces animadas.
// La foto se activa con --bg-image en globals.css (ver comentario allí).
export function Background() {
  return (
    <div aria-hidden="true">
      <div style={s("position:absolute;inset:0;background:radial-gradient(90% 70% at 15% 10%,#4a2a16 0%,transparent 60%),radial-gradient(80% 70% at 90% 100%,#3a1f10 0%,transparent 60%),linear-gradient(160deg,#120b07,#050302 70%)")} />
      <div data-testid="bg-photo" style={s("position:absolute;inset:0;background-size:cover;background-position:center;background-image:var(--bg-image)")} />
      <div style={s("position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,5,3,.5),rgba(8,5,3,.78))")} />
      <div className="orb" style={s("width:520px;height:520px;left:-120px;top:-100px;background:rgba(176,102,48,.5);animation:orbA 22s ease-in-out infinite")} />
      <div className="orb" style={s("width:600px;height:600px;right:-160px;top:30%;background:rgba(112,62,30,.55);animation:orbB 27s ease-in-out infinite")} />
      <div className="orb" style={s("width:420px;height:420px;left:35%;bottom:-160px;background:rgba(229,168,95,.28);animation:orbC 24s ease-in-out infinite")} />
    </div>
  );
}
