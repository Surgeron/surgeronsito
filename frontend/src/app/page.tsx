"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Gavel, Landmark, Sparkles, Users } from "lucide-react";
import { TOKEN_INFO } from "@/lib/board";
import { API_URL, saveRoomSession } from "@/lib/ws";
import { RoomSettings } from "@/lib/types";

const TOKENS = Object.keys(TOKEN_INFO);

export default function HomePage() {
  const router = useRouter();
  const [createName, setCreateName] = useState("");
  const [createToken, setCreateToken] = useState("llama");
  const [settings, setSettings] = useState<RoomSettings>({
    free_parking_pot: true,
    auctions_enabled: true,
    chaos_mode: false,
    starting_cash: 15000,
    max_players: 6,
  });

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinToken, setJoinToken] = useState("diablo");

  const [loading, setLoading] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading("create");
    try {
      const res = await fetch(`${API_URL}/api/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: createName,
          token: createToken,
          settings,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "No se pudo crear la sala.");
      saveRoomSession(data);
      router.push(`/room/${data.room_code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión con el backend.");
    } finally {
      setLoading(null);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setError("Ingresá el código de la sala.");
      return;
    }
    setLoading("join");
    try {
      const res = await fetch(`${API_URL}/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: joinName,
          token: joinToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "No se pudo unir a la sala.");
      saveRoomSession(data);
      router.push(`/room/${data.room_code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al unirse a la sala.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 md:py-14">
      {/* Fondo Cerros de los 7 Colores */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          background:
            "radial-gradient(circle at 18% 15%, rgba(200,85,61,0.38), transparent 45%), radial-gradient(circle at 82% 20%, rgba(42,157,143,0.28), transparent 45%), radial-gradient(circle at 50% 90%, rgba(224,159,62,0.24), transparent 55%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl">
        {/* Encabezado */}
        <header className="mb-10 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#e09f3e]/35 bg-[#211b17]/90 px-4 py-1 text-xs font-medium tracking-widest text-[#e09f3e] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            44 Casillas · Hitos Jujeños · Cartas Rotas Balanceadas
          </div>
          <h1 className="font-[family-name:var(--font-playfair)] text-5xl font-bold tracking-tight text-[#f6efe4] sm:text-6xl">
            Jujuy<span className="text-[#e09f3e]">Poly</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-[#f6efe4]/75 sm:text-base">
            Comprá Purmamarca, el Estadio del Lobo y los Ingenios, meté{" "}
            <span className="font-semibold text-[#c8553d]">Okupa</span> con riesgo de desalojo y
            sobreviví al Carnaval y los Cortes en la RN9 con tus amigos.
          </p>
        </header>

        {error && (
          <div className="mx-auto mb-6 max-w-2xl rounded-xl border border-[#d62828]/50 bg-[#d62828]/15 px-4 py-3 text-center text-sm text-[#f6efe4]">
            {error}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Tarjeta Crear Sala */}
          <form
            onSubmit={handleCreate}
            className="flex flex-col justify-between rounded-2xl border border-[#e09f3e]/25 bg-[#211b17]/95 p-6 shadow-2xl backdrop-blur"
          >
            <div>
              <div className="mb-5 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e09f3e]/20 text-[#e09f3e]">
                  <Landmark className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#f6efe4]">Crear Sala</h2>
                  <p className="text-xs text-[#f6efe4]/60">
                    Armá la mesa y compartí el código con tus amigos
                  </p>
                </div>
              </div>

              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/70">
                Tu Nombre
              </label>
              <input
                type="text"
                required
                maxLength={24}
                placeholder="Ej: El Quebradeño"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                className="mb-4 w-full rounded-xl border border-white/10 bg-[#161210] px-3.5 py-2.5 text-sm text-[#f6efe4] outline-none transition focus:border-[#e09f3e]"
              />

              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/70">
                Elegí tu Ficha
              </label>
              <div className="mb-5 grid grid-cols-3 gap-2">
                {TOKENS.map((t) => {
                  const info = TOKEN_INFO[t];
                  const active = createToken === t;
                  return (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setCreateToken(t)}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "border-[#e09f3e] bg-[#e09f3e]/20 text-[#f6efe4]"
                          : "border-white/10 bg-[#161210]/70 text-[#f6efe4]/70 hover:border-white/25"
                      }`}
                    >
                      <span className="text-base">{info.emoji}</span>
                      <span className="truncate font-medium">{info.label.split(" ")[0]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Reglas de Casa */}
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#161210]/70 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#e09f3e]">
                  Reglas de Casa
                </p>

                <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 text-[#f6efe4]/90">
                    <Sparkles className="h-4 w-4 text-[#e09f3e]" />
                    Pozo Comunitario (Peña)
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.free_parking_pot}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, free_parking_pot: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#e09f3e]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 text-[#f6efe4]/90">
                    <Gavel className="h-4 w-4 text-[#2a9d8f]" />
                    Subastas al declinar compra
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.auctions_enabled}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, auctions_enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#2a9d8f]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2 text-[#f6efe4]/90">
                    <Flame className="h-4 w-4 text-[#d62828]" />
                    Modo Caos (Supercartas + Eventos extra)
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.chaos_mode}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, chaos_mode: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#d62828]"
                  />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading !== null}
              className="mt-6 w-full rounded-xl bg-[#e09f3e] py-3 text-sm font-bold text-[#161210] transition hover:bg-[#eab157] disabled:opacity-50"
            >
              {loading === "create" ? "Creando sala..." : "Crear Sala y Entrar"}
            </button>
          </form>

          {/* Tarjeta Unirse */}
          <form
            onSubmit={handleJoin}
            className="flex flex-col justify-between rounded-2xl border border-[#2a9d8f]/30 bg-[#211b17]/95 p-6 shadow-2xl backdrop-blur"
          >
            <div>
              <div className="mb-5 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2a9d8f]/20 text-[#2a9d8f]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#f6efe4]">Unirse a Sala</h2>
                  <p className="text-xs text-[#f6efe4]/60">
                    Pegá el código de 5 letras que te pasaron
                  </p>
                </div>
              </div>

              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/70">
                Código de Sala
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="EJ: JUJ4K"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                className="mb-4 w-full rounded-xl border border-white/10 bg-[#161210] px-3.5 py-2.5 text-center font-mono text-lg font-bold tracking-[0.25em] text-[#e09f3e] uppercase outline-none transition focus:border-[#2a9d8f]"
              />

              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/70">
                Tu Nombre
              </label>
              <input
                type="text"
                required
                maxLength={24}
                placeholder="Ej: La Diablada"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                className="mb-4 w-full rounded-xl border border-white/10 bg-[#161210] px-3.5 py-2.5 text-sm text-[#f6efe4] outline-none transition focus:border-[#2a9d8f]"
              />

              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#f6efe4]/70">
                Elegí tu Ficha
              </label>
              <div className="grid grid-cols-3 gap-2">
                {TOKENS.map((t) => {
                  const info = TOKEN_INFO[t];
                  const active = joinToken === t;
                  return (
                    <button
                      type="button"
                      key={t}
                      onClick={() => setJoinToken(t)}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "border-[#2a9d8f] bg-[#2a9d8f]/20 text-[#f6efe4]"
                          : "border-white/10 bg-[#161210]/70 text-[#f6efe4]/70 hover:border-white/25"
                      }`}
                    >
                      <span className="text-base">{info.emoji}</span>
                      <span className="truncate font-medium">{info.label.split(" ")[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading !== null}
              className="mt-6 w-full rounded-xl bg-[#2a9d8f] py-3 text-sm font-bold text-[#161210] transition hover:bg-[#38b5a6] disabled:opacity-50"
            >
              {loading === "join" ? "Entrando..." : "Unirse a la Partida"}
            </button>
          </form>
        </div>

        {/* Resumen rápido */}
        <section className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-[#211b17]/75 p-4">
            <h3 className="text-sm font-bold text-[#e09f3e]">🏟️ 4 Hitos Jujeños</h3>
            <p className="mt-1 text-xs text-[#f6efe4]/70">
              Estadio 23 de Agosto (cobra por dobles), Ingenios Ledesma & La Esperanza (Consorcio
              ×2) y Feria de Perico (alquiler progresivo).
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#211b17]/75 p-4">
            <h3 className="text-sm font-bold text-[#c8553d]">🏚️ Carta Okupa & Amparo</h3>
            <p className="mt-1 text-xs text-[#f6efe4]/70">
              Tomá una propiedad ajena por 2 turnos y cobrale al dueño, pero ojo con el desalojo a
              Comisaría 1ª o un Amparo judicial en contra.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#211b17]/75 p-4">
            <h3 className="text-sm font-bold text-[#2a9d8f]">😂 Chistes Editables</h3>
            <p className="mt-1 text-xs text-[#f6efe4]/70">
              Casillas de Peña & Chiste alimentadas desde un JSON súper fácil para meter tus propios
              chistes internos del grupo.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
