/**
 * Fila de alterações feitas sem internet, guardada no IndexedDB do aparelho.
 * Cada item é uma requisição à API que será reenviada, na ordem, quando a conexão voltar.
 */

export type Pendente = {
  id?: number;
  metodo: string;
  url: string;
  corpo?: unknown;
  criadoEm: number;
};

const BANCO = "pentagon";
const LOJA = "fila";
export const EVENTO_FILA = "pentagon:fila";

/** Versão 2: lojas da cópia offline dos flashcards (ver ./cards.ts). */
export function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(BANCO, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LOJA))
        db.createObjectStore(LOJA, { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains("cards")) db.createObjectStore("cards", { keyPath: "id" });
      if (!db.objectStoreNames.contains("respostas"))
        db.createObjectStore("respostas", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

async function transacao<T>(
  modo: IDBTransactionMode,
  fn: (loja: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await abrirBanco();
  return new Promise((ok, erro) => {
    const tx = db.transaction(LOJA, modo);
    const req = fn(tx.objectStore(LOJA));
    tx.oncomplete = () => {
      db.close();
      ok(req.result);
    };
    tx.onerror = () => erro(tx.error);
  });
}

/** Caches do service worker que podem guardar dado da pessoa (páginas e respostas da API). */
const CACHES_COM_DADOS = ["paginas", "apis"];

/**
 * Apaga o que o aparelho guarda da conta: caches de páginas e da API e o banco da fila/cards.
 * Roda antes de sair da conta, para o próximo uso do aparelho não enxergar dado de saúde offline.
 * Nunca lança: sair da conta não pode travar por falha na limpeza.
 */
export async function limparDadosLocais(): Promise<void> {
  const caches_ =
    typeof caches === "undefined" ? [] : CACHES_COM_DADOS.map((n) => caches.delete(n));
  const banco = new Promise<void>((ok) => {
    if (typeof indexedDB === "undefined") return ok();
    const req = indexedDB.deleteDatabase(BANCO);
    req.onsuccess = req.onerror = req.onblocked = () => ok();
  });
  await Promise.allSettled([...caches_, banco]);
}

function avisar() {
  window.dispatchEvent(new Event(EVENTO_FILA));
}

export async function enfileirar(p: Omit<Pendente, "id" | "criadoEm">) {
  await transacao("readwrite", (l) => l.add({ ...p, criadoEm: Date.now() }));
  avisar();
}

export async function listarPendentes(): Promise<Pendente[]> {
  return transacao("readonly", (l) => l.getAll() as IDBRequest<Pendente[]>);
}

export async function contarPendentes(): Promise<number> {
  try {
    return await transacao("readonly", (l) => l.count());
  } catch {
    return 0;
  }
}

async function remover(id: number) {
  await transacao("readwrite", (l) => l.delete(id));
}

let emCurso: Promise<{ enviados: number; descartados: number }> | null = null;

/**
 * Reenvia a fila na ordem. Para no primeiro erro de rede (tenta de novo depois);
 * respostas 4xx são descartadas para não travar a fila com um item inválido.
 * Se já há um envio em curso, devolve essa mesma promessa: quem chama espera a fila esvaziar.
 */
export function sincronizar(): Promise<{ enviados: number; descartados: number }> {
  if (!navigator.onLine) return Promise.resolve({ enviados: 0, descartados: 0 });
  emCurso ??= esvaziar().finally(() => {
    emCurso = null;
    avisar();
  });
  return emCurso;
}

/** Esvazia a fila e diz se não sobrou nada. Falso: o que sobrou deve ir antes de qualquer outra chamada. */
export async function esvaziarFila(): Promise<boolean> {
  await sincronizar().catch(() => undefined);
  return (await contarPendentes()) === 0;
}

async function esvaziar(): Promise<{ enviados: number; descartados: number }> {
  let enviados = 0;
  let descartados = 0;
  for (const p of await listarPendentes()) {
    let r: Response;
    try {
      r = await fetch(p.url, {
        method: p.metodo,
        headers: p.corpo === undefined ? undefined : { "Content-Type": "application/json" },
        body: p.corpo === undefined ? undefined : JSON.stringify(p.corpo),
      });
    } catch {
      break;
    }
    if (r.status >= 500 || r.status === 401) break;
    await remover(p.id!);
    if (r.ok) enviados++;
    else descartados++;
  }
  return { enviados, descartados };
}
