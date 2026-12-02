import { AREAS } from "@/lib/areas";
import { verticesPentagono } from "./geometria";

/** Pentágono com cada lado na cor de uma área. */
export function Logo({ tamanho = 28, comNome = false }: { tamanho?: number; comNome?: boolean }) {
  const v = verticesPentagono(16, 17, 13);
  const svg = (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 32 32"
      aria-hidden={comNome}
      role={comNome ? undefined : "img"}
    >
      {!comNome && <title>Pentagon</title>}
      {AREAS.map((a, i) => {
        const [x1, y1] = v[i];
        const [x2, y2] = v[(i + 1) % 5];
        return (
          <line
            key={a.id}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={a.cor}
            strokeWidth={3.4}
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
  if (!comNome) return svg;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        fontWeight: 700,
        fontSize: 17,
        letterSpacing: "-0.01em",
      }}
    >
      {svg}
      Pentagon
    </span>
  );
}

/** Selo do shell: quadrado de 32 px na cor de destaque com o pentágono em traço branco. */
export function LogoSelo({
  comNome = false,
  decorativo = false,
}: {
  comNome?: boolean;
  /** Dentro de um botão que já tem nome: o selo some para o leitor de tela. */
  decorativo?: boolean;
}) {
  const oculto = comNome || decorativo;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <span
        aria-hidden={oculto}
        role={oculto ? undefined : "img"}
        aria-label={oculto ? undefined : "Pentagon"}
        style={{
          display: "grid",
          placeItems: "center",
          width: 32,
          height: 32,
          borderRadius: 10,
          background: "var(--destaque-forte)",
          color: "#fff",
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M12 3l9 6.5-3.5 10.5h-11L3 9.5z" />
        </svg>
      </span>
      {comNome && <b style={{ fontSize: 18, letterSpacing: "-0.01em" }}>Pentagon</b>}
    </span>
  );
}
