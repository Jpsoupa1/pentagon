/** Modo voz em tela cheia, fora da navegação do app. O fundo vivo vem do próprio painel. */
export default function LayoutVoz({ children }: LayoutProps<"/">) {
  return <div style={{ minHeight: "100dvh" }}>{children}</div>;
}
