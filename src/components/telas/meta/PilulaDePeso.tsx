import { formatarKg } from "@/lib/meta/formato";
import s from "./Meta.module.css";

/** "64,5 → 68 kg": o peso atual e a próxima meta, no cabeçalho da Hoje. */
export function PilulaDePeso({ pesoKg, alvoKg }: { pesoKg: number | null; alvoKg: number }) {
  return (
    <span className={`vidro-regular ${s.pilula}`}>
      {pesoKg !== null ? (
        <>
          <span className="sr-only">Peso atual </span>
          {formatarKg(pesoKg)}
          <span aria-hidden> → </span>
          <span className="sr-only">, próxima meta </span>
        </>
      ) : (
        <span className="sr-only">Próxima meta </span>
      )}
      {formatarKg(alvoKg)} kg
    </span>
  );
}
