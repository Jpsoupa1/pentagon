/** O template remonta a cada navegação: a tela nova entra deslizando 24 px com fade. */
export default function TemplateApp({ children }: { children: React.ReactNode }) {
  return <div className="entrada">{children}</div>;
}
