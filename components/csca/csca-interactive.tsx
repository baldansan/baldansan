"use client";

import { useState } from "react";

/**
 * Ойлголтын «Санаа» хэсэгт зориулсан хөдөлгөөнтэй SVG. Гулсуулаад өөрчлөлтийг нүдээр хардаг.
 * Нэрээр дуудна: {kind:"interactive", name:"line-slope"}.
 */
export function CscaInteractive({ name }: { name: string }) {
  switch (name) {
    case "line-slope":
      return <LineSlope />;
    case "parabola":
      return <Parabola />;
    case "number-line-ineq":
      return <NumberLineIneq />;
    case "exp-growth":
      return <ExpGrowth />;
    case "vector-sum":
      return <VectorSum />;
    case "mole-scale":
      return <MoleScale />;
    case "le-chatelier":
      return <LeChatelier />;
    case "unit-circle":
      return <UnitCircle />;
    case "projectile":
      return <Projectile />;
    case "ohm-law":
      return <OhmLaw />;
    default:
      return null;
  }
}

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="csca-slider">
      <span>
        {label}: <b>{Number.isInteger(step) ? value : value.toFixed(1)}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

const W = 320;
const H = 220;

function Axes({ cx = W / 2, cy = H / 2 }: { cx?: number; cy?: number }) {
  return (
    <g stroke="currentColor" strokeOpacity={0.35}>
      <line x1={0} y1={cy} x2={W} y2={cy} />
      <line x1={cx} y1={0} x2={cx} y2={H} />
      <text x={W - 10} y={cy - 4} fontSize={10} fill="currentColor" stroke="none">
        x
      </text>
      <text x={cx + 4} y={10} fontSize={10} fill="currentColor" stroke="none">
        y
      </text>
    </g>
  );
}

function LineSlope() {
  const [k, setK] = useState(1);
  const [b, setB] = useState(0);
  const s = 20;
  const cx = W / 2;
  const cy = H / 2;
  const f = (x: number) => cy - (k * x + b) * s;
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} ${H}`} className="csca-figure">
        <Axes />
        <line x1={0} y1={f(-cx / s)} x2={W} y2={f(cx / s)} stroke="var(--tm-accent, #d6336c)" strokeWidth={2.5} />
        <circle cx={cx} cy={cy - b * s} r={4} fill="var(--tm-accent, #d6336c)" />
      </svg>
      <p className="csca-inter-f" translate="no">
        y = {k}x {b >= 0 ? "+" : "−"} {Math.abs(b)}
      </p>
      <Slider label="k (налалт)" min={-3} max={3} step={0.5} value={k} onChange={setK} />
      <Slider label="b (y-тэнхлэгтэй огтлол)" min={-4} max={4} step={1} value={b} onChange={setB} />
    </div>
  );
}

function Parabola() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [c, setC] = useState(-2);
  const s = 18;
  const cx = W / 2;
  const cy = H / 2;
  const pts: string[] = [];
  for (let px = 0; px <= W; px += 4) {
    const x = (px - cx) / s;
    const y = a * x * x + b * x + c;
    pts.push(`${px},${cy - y * s}`);
  }
  const D = b * b - 4 * a * c;
  const roots = D >= 0 && a !== 0 ? [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)] : [];
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} ${H}`} className="csca-figure">
        <Axes />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--tm-accent, #d6336c)" strokeWidth={2.5} />
        {roots.map((r, i) => (
          <circle key={i} cx={cx + r * s} cy={cy} r={4} fill="#1c7ed6" />
        ))}
      </svg>
      <p className="csca-inter-f" translate="no">
        y = {a}x² {b >= 0 ? "+" : "−"} {Math.abs(b)}x {c >= 0 ? "+" : "−"} {Math.abs(c)} · Δ = {D.toFixed(1)} · язгуур: {roots.length ? roots.map((r) => r.toFixed(1)).join(", ") : "байхгүй"}
      </p>
      <Slider label="a" min={-2} max={2} step={0.5} value={a} onChange={setA} />
      <Slider label="b" min={-4} max={4} step={1} value={b} onChange={setB} />
      <Slider label="c" min={-4} max={4} step={1} value={c} onChange={setC} />
    </div>
  );
}

function NumberLineIneq() {
  const [a, setA] = useState(-2);
  const [b, setB] = useState(3);
  const s = 24;
  const cx = W / 2;
  const cy = 60;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} 110`} className="csca-figure">
        <line x1={10} y1={cy} x2={W - 10} y2={cy} stroke="currentColor" strokeOpacity={0.5} />
        {Array.from({ length: 13 }, (_, i) => i - 6).map((t) => (
          <g key={t}>
            <line x1={cx + t * s} y1={cy - 4} x2={cx + t * s} y2={cy + 4} stroke="currentColor" strokeOpacity={0.5} />
            <text x={cx + t * s} y={cy + 18} fontSize={9} textAnchor="middle" fill="currentColor">
              {t}
            </text>
          </g>
        ))}
        <line x1={cx + lo * s} y1={cy} x2={cx + hi * s} y2={cy} stroke="var(--tm-accent, #d6336c)" strokeWidth={6} strokeOpacity={0.6} />
        <circle cx={cx + lo * s} cy={cy} r={5} fill="white" stroke="var(--tm-accent, #d6336c)" strokeWidth={2.5} />
        <circle cx={cx + hi * s} cy={cy} r={5} fill="var(--tm-accent, #d6336c)" />
      </svg>
      <p className="csca-inter-f" translate="no">
        {lo} &lt; x ≤ {hi} · хоосон дугуй = ороогүй, дүүрэн = орсон
      </p>
      <Slider label="доод хил (ороогүй)" min={-6} max={6} step={1} value={a} onChange={setA} />
      <Slider label="дээд хил (орсон)" min={-6} max={6} step={1} value={b} onChange={setB} />
    </div>
  );
}

function ExpGrowth() {
  const [base, setBase] = useState(2);
  const s = 20;
  const cx = 40;
  const cy = H - 20;
  const pts: string[] = [];
  for (let px = 0; px <= W; px += 4) {
    const x = (px - cx) / s;
    const y = Math.pow(base, x);
    if (y * s > H + 50) break;
    pts.push(`${px},${cy - y * s}`);
  }
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} ${H}`} className="csca-figure">
        <Axes cx={cx} cy={cy} />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--tm-accent, #d6336c)" strokeWidth={2.5} />
        <circle cx={cx} cy={cy - s} r={4} fill="#1c7ed6" />
        <text x={cx + 6} y={cy - s - 6} fontSize={10} fill="currentColor">
          (0, 1)
        </text>
      </svg>
      <p className="csca-inter-f" translate="no">
        y = {base}ˣ · {base > 1 ? "өсдөг" : base === 1 ? "тогтмол" : "буурдаг"} · үргэлж (0,1)-ээр дайрна
      </p>
      <Slider label="суурь a" min={0.5} max={3} step={0.5} value={base} onChange={setBase} />
    </div>
  );
}

function VectorSum() {
  const [ang, setAng] = useState(60);
  const [m2, setM2] = useState(3);
  const s = 22;
  const ox = 60;
  const oy = H - 40;
  const ax = 4 * s;
  const ay = 0;
  const r = (ang * Math.PI) / 180;
  const bx = m2 * s * Math.cos(r);
  const by = -m2 * s * Math.sin(r);
  const mag = Math.sqrt((4 + m2 * Math.cos(r)) ** 2 + (m2 * Math.sin(r)) ** 2);
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} ${H}`} className="csca-figure">
        <defs>
          <marker id="arr" markerWidth={8} markerHeight={8} refX={6} refY={4} orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
          </marker>
        </defs>
        <line x1={ox} y1={oy} x2={ox + ax} y2={oy + ay} stroke="#1c7ed6" strokeWidth={2.5} markerEnd="url(#arr)" />
        <line x1={ox + ax} y1={oy + ay} x2={ox + ax + bx} y2={oy + ay + by} stroke="#2f9e44" strokeWidth={2.5} markerEnd="url(#arr)" />
        <line x1={ox} y1={oy} x2={ox + ax + bx} y2={oy + ay + by} stroke="var(--tm-accent, #d6336c)" strokeWidth={3} markerEnd="url(#arr)" />
        <text x={ox + ax / 2} y={oy + 16} fontSize={11} fill="#1c7ed6">
          F₁ = 4
        </text>
        <text x={ox + ax + bx / 2 + 8} y={oy + by / 2} fontSize={11} fill="#2f9e44">
          F₂ = {m2}
        </text>
      </svg>
      <p className="csca-inter-f" translate="no">
        |F₁ + F₂| = {mag.toFixed(2)} · өнцөг {ang}°
      </p>
      <Slider label="F₂-ийн хэмжээ" min={1} max={5} step={1} value={m2} onChange={setM2} />
      <Slider label="хоорондох өнцөг" min={0} max={180} step={15} value={ang} onChange={setAng} />
    </div>
  );
}

function MoleScale() {
  const [n, setN] = useState(1);
  const M = 18;
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} 120`} className="csca-figure">
        {Array.from({ length: Math.min(n, 5) }, (_, i) => (
          <g key={i} transform={`translate(${30 + i * 56},30)`}>
            <rect width={44} height={56} rx={8} fill="#1c7ed6" fillOpacity={0.15} stroke="#1c7ed6" />
            <text x={22} y={34} fontSize={11} textAnchor="middle" fill="currentColor">
              1 mol
            </text>
          </g>
        ))}
      </svg>
      <p className="csca-inter-f" translate="no">
        {n} mol H₂O = {n * M} g = {(n * 6.02).toFixed(2)}×10²³ молекул = {(n * 22.4).toFixed(1)} L (хий, STP)
      </p>
      <Slider label="моль n" min={1} max={5} step={1} value={n} onChange={setN} />
    </div>
  );
}

function LeChatelier() {
  const [T, setT] = useState(0);
  const [P, setP] = useState(0);
  // N2 + 3H2 ⇌ 2NH3, экзотерм, баруун тал моль цөөн.
  const shift = -T + P;
  const pos = W / 2 + shift * 40;
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} 110`} className="csca-figure">
        <text x={20} y={30} fontSize={13} fill="currentColor">
          N₂ + 3H₂
        </text>
        <text x={W - 70} y={30} fontSize={13} fill="currentColor">
          2NH₃
        </text>
        <line x1={110} y1={25} x2={W - 80} y2={25} stroke="currentColor" strokeOpacity={0.4} />
        <line x1={40} y1={75} x2={W - 40} y2={75} stroke="currentColor" strokeOpacity={0.3} />
        <circle cx={pos} cy={75} r={9} fill="var(--tm-accent, #d6336c)" />
        <text x={40} y={100} fontSize={10} fill="currentColor">
          ← зүүн (урвалж)
        </text>
        <text x={W - 120} y={100} fontSize={10} fill="currentColor">
          баруун (бүтээгдэхүүн) →
        </text>
      </svg>
      <p className="csca-inter-f" translate="no">
        Тэнцвэр {shift > 0 ? "баруун тийш шилжинэ (NH₃ ↑)" : shift < 0 ? "зүүн тийш шилжинэ (NH₃ ↓)" : "хөдлөхгүй"}
      </p>
      <Slider label="температур (−1 буур, +1 өсгө)" min={-1} max={1} step={1} value={T} onChange={setT} />
      <Slider label="даралт (−1 буур, +1 өсгө)" min={-1} max={1} step={1} value={P} onChange={setP} />
    </div>
  );
}

function UnitCircle() {
  const [deg, setDeg] = useState(30);
  const r = 80;
  const cx = W / 2;
  const cy = H / 2;
  const a = (deg * Math.PI) / 180;
  const px = cx + r * Math.cos(a);
  const py = cy - r * Math.sin(a);
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} ${H}`} className="csca-figure">
        <Axes />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeOpacity={0.5} />
        <line x1={cx} y1={cy} x2={px} y2={py} stroke="var(--tm-accent, #d6336c)" strokeWidth={2.5} />
        <line x1={px} y1={py} x2={px} y2={cy} stroke="#2f9e44" strokeWidth={2} strokeDasharray="4 3" />
        <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#1c7ed6" strokeWidth={2} strokeDasharray="4 3" />
        <circle cx={px} cy={py} r={4} fill="var(--tm-accent, #d6336c)" />
      </svg>
      <p className="csca-inter-f" translate="no">
        {deg}° → sin = {Math.sin(a).toFixed(2)} (ногоон), cos = {Math.cos(a).toFixed(2)} (цэнхэр)
      </p>
      <Slider label="өнцөг" min={0} max={360} step={15} value={deg} onChange={setDeg} />
    </div>
  );
}

function Projectile() {
  const [v, setV] = useState(10);
  const [ang, setAng] = useState(45);
  const g = 10;
  const a = (ang * Math.PI) / 180;
  const tf = (2 * v * Math.sin(a)) / g;
  const range = v * Math.cos(a) * tf;
  const hmax = (v * Math.sin(a)) ** 2 / (2 * g);
  // Масштаб: зай W-40-д, өндөр H-40-д багтана.
  const s = Math.min((W - 40) / Math.max(range, 1), (H - 40) / Math.max(hmax, 1));
  const ox = 20;
  const oy = H - 20;
  const pts: string[] = [];
  for (let t = 0; t <= tf; t += tf / 40) {
    const x = v * Math.cos(a) * t;
    const y = v * Math.sin(a) * t - 0.5 * g * t * t;
    pts.push(`${ox + x * s},${oy - y * s}`);
  }
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} ${H}`} className="csca-figure">
        <line x1={0} y1={oy} x2={W} y2={oy} stroke="currentColor" strokeOpacity={0.4} />
        <polyline points={pts.join(" ")} fill="none" stroke="var(--tm-accent, #d6336c)" strokeWidth={2.5} />
      </svg>
      <p className="csca-inter-f" translate="no">
        v₀ = {v} m/s, θ = {ang}° → зай {range.toFixed(1)} m, өндөр {hmax.toFixed(1)} m, хугацаа {tf.toFixed(1)} s (g = 10)
      </p>
      <Slider label="анхны хурд" min={5} max={20} step={1} value={v} onChange={setV} />
      <Slider label="өнцөг" min={15} max={75} step={15} value={ang} onChange={setAng} />
    </div>
  );
}

function OhmLaw() {
  const [U, setU] = useState(6);
  const [R, setR] = useState(3);
  const I = U / R;
  return (
    <div className="csca-inter">
      <svg viewBox={`0 0 ${W} 120`} className="csca-figure">
        <rect x={40} y={30} width={W - 80} height={60} fill="none" stroke="currentColor" strokeOpacity={0.6} />
        <rect x={W / 2 - 25} y={22} width={50} height={16} fill="var(--tm-bg, #fff)" stroke="currentColor" />
        <text x={W / 2} y={34} fontSize={10} textAnchor="middle" fill="currentColor">
          R={R}Ω
        </text>
        <line x1={W / 2 - 8} y1={82} x2={W / 2 - 8} y2={98} stroke="currentColor" strokeWidth={2} />
        <line x1={W / 2 + 8} y1={86} x2={W / 2 + 8} y2={94} stroke="currentColor" strokeWidth={2} />
        <text x={W / 2} y={112} fontSize={10} textAnchor="middle" fill="currentColor">
          U={U}V
        </text>
        {Array.from({ length: Math.min(Math.round(I * 2), 12) }, (_, i) => (
          <circle key={i} cx={50 + i * 20} cy={30} r={3} fill="#1c7ed6" />
        ))}
      </svg>
      <p className="csca-inter-f" translate="no">
        I = U / R = {U} / {R} = {I.toFixed(2)} A
      </p>
      <Slider label="хүчдэл U (V)" min={1} max={12} step={1} value={U} onChange={setU} />
      <Slider label="эсэргүүцэл R (Ω)" min={1} max={6} step={1} value={R} onChange={setR} />
    </div>
  );
}
