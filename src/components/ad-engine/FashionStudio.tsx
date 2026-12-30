"use client";
import { useState, useEffect, useRef } from "react";
import type { MotionAdPayload } from "@/lib/ad-engine/types";

const directions = {
  look: "Modelo em corpo inteiro, caminhada e giro natural para mostrar o caimento.",
  ugc: "Câmera de celular acompanha a pessoa ajustando a peça e saindo de casa.",
  commercial:
    "Detalhe da costura, abertura para a ação, tecido em câmera lenta e plano final aberto.",
};
type Job = { id?: string; state: string; url?: string; cost?: number };
const field =
  "mt-1 block w-full rounded-xl bg-black border border-white/20 p-3 text-white";
const api = "/api/ad-engine/fashion";
export default function FashionStudio({
  product,
  images,
  mode,
  refresh,
}: {
  product: MotionAdPayload;
  images: string[];
  mode: keyof typeof directions;
  refresh: () => Promise<void>;
}) {
  const options = [...new Set([product.imageUrl, ...images])]
    .filter((x) => /^https:\/\//i.test(x))
    .slice(0, 6);
  const [photos, select] = useState(options.slice(0, 1));
  const [rights, confirm] = useState(false);
  const [seconds, duration] = useState(15);
  const [scene, place] = useState(
    "Rua arborizada ao fim da tarde, a caminho de um café",
  );
  const [actor, cast] = useState("person");
  const [narration, write] = useState("");
  const [job, update] = useState<Job>({ state: "checking" });
  const [message, notify] = useState("");
  const lock = useRef(false);
  const busy = ["checking", "submitting", "sending", "queued"].includes(
    job.state,
  );
  useEffect(() => {
    if (!busy || job.state === "submitting") return;
    let disposed = false,
      timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const res = await fetch(
          api + (job.id ? "?id=" + encodeURIComponent(job.id) : ""),
          { cache: "no-store", signal: AbortSignal.timeout(80000) },
        );
        if (!res.ok) throw Error();
        const result = await res.json();
        if (disposed) return;
        update(result);
        if (result.state === "done") void refresh();
        if (!["sending", "queued"].includes(result.state)) return;
      } catch {
        if (disposed) return;
        notify("Reconectando ao estúdio…");
      }
      timer = setTimeout(poll, 10000);
    }
    timer = setTimeout(poll, job.state === "checking" ? 0 : 9000);
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [job.id, job.state, busy, refresh]);
  async function generate() {
    if (lock.current || busy) return;
    lock.current = true;
    const id = crypto.randomUUID();
    update({ state: "submitting" });
    notify("");
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          mode,
          product: { ...product, ratio: "9:16" },
          actor,
          scene,
          narration,
          photos,
          rights,
          seconds,
        }),
        signal: AbortSignal.timeout(45000),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error);
        update({ state: res.status === 409 ? "checking" : "idle" });
        return;
      }
      update(data);
    } catch {
      update({ state: "checking" });
      notify("Conferindo o último pedido antes de liberar outra geração.");
    } finally {
      lock.current = false;
    }
  }
  return (
    <section className="grid gap-6 text-sm md:grid-cols-2">
      <div className="space-y-4 rounded-3xl border border-white/10 bg-[#0A0B0A] p-5">
        <h2 className="text-xl font-semibold">{product.productTitle}</h2>
        <p>{directions[mode]}</p>
        <p>
          Escolha até cinco fotos da mesma peça e cor. A primeira define o look.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {options.map((url, i) => {
            const index = photos.indexOf(url);
            return (
              <button
                key={url}
                type="button"
                aria-label={"Foto " + (i + 1)}
                aria-pressed={index >= 0}
                disabled={index < 0 && photos.length >= 5}
                className="relative overflow-hidden rounded-xl border-2 border-transparent aria-pressed:border-[#D7FF00]"
                onClick={() => {
                  confirm(false);
                  select(
                    index >= 0
                      ? photos.filter((p) => p !== url)
                      : [...photos, url],
                  );
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={"Peça " + (i + 1)}
                  referrerPolicy="no-referrer"
                  className="aspect-square w-full bg-white object-contain"
                />
                {index >= 0 && (
                  <span className="absolute left-1 top-1 rounded bg-[#D7FF00] px-2 text-black">
                    {index + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!options.length && (
          <p>Importe um link de produto com fotos HTTPS na aba Products.</p>
        )}
        <label className="block">
          Pessoa adulta fictícia
          <select
            className={field}
            value={actor}
            onChange={(e) => cast(e.target.value)}
          >
            <option value="person">Automático</option>
            <option value="woman">Mulher</option>
            <option value="man">Homem</option>
          </select>
        </label>
        <label className="block">
          Cenário e ação
          <textarea
            className={field}
            maxLength={180}
            value={scene}
            onChange={(e) => place(e.target.value)}
          />
        </label>
        <label className="block">
          Narração em off (opcional)
          <textarea
            className={field}
            maxLength={240}
            value={narration}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label className="block">
          Duração · vertical 9:16 · 480p
          <select
            className={field}
            value={seconds}
            onChange={(e) => duration(Number(e.target.value))}
          >
            {[10, 15, 25].map((n) => (
              <option key={n} value={n}>
                {n} s
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <input
            type="checkbox"
            checked={rights}
            onChange={(e) => confirm(e.target.checked)}
          />{" "}
          Tenho autorização para enviar as fotos selecionadas ao gerador de IA.
        </label>
        <button
          type="button"
          disabled={
            busy || !rights || !photos.length || scene.trim().length < 3
          }
          onClick={generate}
          className="w-full rounded-xl bg-[#D7FF00] p-3 font-bold text-black disabled:opacity-40"
        >
          Gerar vídeo · {seconds * 24} créditos
        </button>
      </div>
      <aside className="space-y-4" aria-live="polite">
        <h3 className="font-semibold">Última geração de moda da conta</h3>
        {busy && (
          <p>
            {job.state === "checking"
              ? "Consultando pedidos…"
              : "Gerando o vídeo. Você pode sair e voltar."}
          </p>
        )}
        {job.state === "failed" && (
          <p>A geração falhou. Os créditos foram devolvidos.</p>
        )}
        {message && <p>{message}</p>}
        {job.url && (
          <>
            <video
              controls
              playsInline
              src={job.url}
              className="max-h-[65vh] w-full rounded-xl"
            />
            <a
              className="text-[#D7FF00]"
              href={job.url}
              target="_blank"
              rel="noreferrer"
            >
              Abrir MP4 ↗
            </a>
          </>
        )}
        <p className="text-white/65">
          Confira cor, estampa, caimento e narração antes de usar o vídeo. O
          resultado vai para os rascunhos sem publicar anúncios.
        </p>
      </aside>
    </section>
  );
}
