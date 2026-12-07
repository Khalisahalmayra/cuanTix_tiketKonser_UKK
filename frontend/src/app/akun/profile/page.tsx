
"use client";

import React, { useRef, useState, useEffect } from "react";
import HomeNavbar from "@/components/navbar/HomeNavbar";
import GradientIcon from "@/components/icon/GradientIcon";
import AccountSidebar, {
  type AccountUser,
} from "@/components/account/AccountSidebar";

const API_URL = "http://localhost:4000/api/auth";

const SEARCH_BORDER_GRADIENT =
  "linear-gradient(90deg,#7C3AED 0%,#E91E8C 100%)";
const TITLE_GRADIENT =
  "linear-gradient(90deg,#E91E8C 0%,#5B1AA8 100%)";
const BUTTON_PINK = "#EC407A";

const FIELD_STYLE: React.CSSProperties = {
  border: "1.5px solid transparent",
  backgroundImage: `linear-gradient(white, white), ${SEARCH_BORDER_GRADIENT}`,
  backgroundOrigin: "border-box",
  backgroundClip: "padding-box, border-box",
};

const FIELD_CLASS =
  "h-[40px] w-full rounded-[8px] px-3 text-[12px] text-gray-800 outline-none placeholder:text-gray-400 focus:shadow-[0_0_0_3px_rgba(124,58,237,0.18)]";

type FieldProps = {
  label: React.ReactNode;
  children: React.ReactNode;
};

function Field({ label, children }: FieldProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-bold text-gray-900">
        {label}
      </span>
      {children}
    </label>
  );
}

function CardTitle({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-center gap-3">
      {icon}
      <h2 className="text-[12px] font-bold text-gray-900">
        {children}
      </h2>
    </div>
  );
}

export default function ProfilPage() {
  const [user, setUser] = useState<AccountUser>({
    nama: "Pengguna",
    tipe: "Personal",
    foto: "",
  });

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [telepon, setTelepon] = useState("");
  const [tglLahir, setTglLahir] = useState("");

  const [profilLoading, setProfilLoading] = useState(false);
  const [profilMessage, setProfilMessage] = useState("");
  const [profilStatus, setProfilStatus] = useState<
    "idle" | "saved" | "error"
  >("idle");

  const [passLama, setPassLama] = useState("");
  const [passBaru, setPassBaru] = useState("");

  const [passLoading, setPassLoading] = useState(false);
  const [passMessage, setPassMessage] = useState("");
  const [passStatus, setPassStatus] = useState<
    "idle" | "saved" | "error"
  >("idle");

  const fileRef = useRef<HTMLInputElement>(null);

  // Mengambil data pengguna dari backend
  useEffect(() => {
    let active = true;

    async function fetchUser() {
      try {
        const res = await fetch(`${API_URL}/me`, {
          method: "GET",
          credentials: "include",
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Gagal mengambil profil.");
        }

        if (active && data.user) {
          const nama = data.user.name || "Pengguna";

          setUser((prev) => ({
            ...prev,
            nama,
            tipe:
              data.user.role === "admin"
                ? "Admin"
                : data.user.role === "petugas"
                ? "Petugas"
                : "Personal",
          }));

          setUsername(nama);
          setEmail(data.user.email || "");
          setTelepon(data.user.phone || "");
          setTglLahir(data.user.birth_date || "");
        }
      } catch (error) {
        console.error("Gagal mengambil data pengguna:", error);
      }
    }

    fetchUser();

    return () => {
      active = false;
    };
  }, []);

  // Pilih foto profil (sementara, belum upload ke server)
  function handlePilihFoto(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Ukuran foto maksimal 5 MB.");
      return;
    }

    setUser((prev) => ({
      ...prev,
      foto: URL.createObjectURL(file),
    }));
  }

  // UPDATE PROFIL
  async function handleSimpanProfil(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    const namaBaru = username.trim();
    const emailBaru = email.trim();

    if (!namaBaru || !emailBaru) {
      setProfilStatus("error");
      setProfilMessage("Nama dan email wajib diisi.");
      return;
    }

    try {
      setProfilLoading(true);
      setProfilStatus("idle");
      setProfilMessage("");

      const res = await fetch(`${API_URL}/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: namaBaru,
          email: emailBaru,
          phone: telepon.trim(),
          birth_date: tglLahir || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Gagal memperbarui profil."
        );
      }

      const updatedUser = data.user;

      setUser((prev) => ({
        ...prev,
        nama: updatedUser.name,
        tipe:
          updatedUser.role === "admin"
            ? "Admin"
            : updatedUser.role === "petugas"
            ? "Petugas"
            : "Personal",
      }));

      setUsername(updatedUser.name || "");
      setEmail(updatedUser.email || "");
      setTelepon(updatedUser.phone || "");
      setTglLahir(updatedUser.birth_date || "");

      setProfilStatus("saved");
      setProfilMessage(
        data.message || "Profil berhasil diperbarui."
      );
    } catch (error) {
      setProfilStatus("error");
      setProfilMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memperbarui profil."
      );
    } finally {
      setProfilLoading(false);
    }
  }

  // UPDATE PASSWORD
  async function handleUbahPassword(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!passLama || !passBaru) {
      setPassStatus("error");
      setPassMessage("Password sekarang dan password baru wajib diisi.");
      return;
    }

    if (passBaru.length < 8) {
      setPassStatus("error");
      setPassMessage("Password baru minimal 8 karakter.");
      return;
    }

    try {
      setPassLoading(true);
      setPassStatus("idle");
      setPassMessage("");

      const res = await fetch(`${API_URL}/password`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword: passLama,
          newPassword: passBaru,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Gagal memperbarui password."
        );
      }

      setPassStatus("saved");
      setPassMessage(
        data.message || "Password berhasil diperbarui."
      );

      setPassLama("");
      setPassBaru("");
    } catch (error) {
      setPassStatus("error");
      setPassMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memperbarui password."
      );
    } finally {
      setPassLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-[#F2F2F2]"
      style={{
        fontFamily: "'Poppins', 'Inter', sans-serif",
      }}
    >
      <HomeNavbar />

      <main className="flex flex-col gap-8 px-5 py-8 sm:px-8 lg:flex-row lg:px-16">
        {/* SIDEBAR */}
        <AccountSidebar user={user} />

        {/* KONTEN */}
        <div className="min-w-0 flex-1">
          <h1
            className="inline-block text-[22px] font-bold"
            style={{
              backgroundImage: TITLE_GRADIENT,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Profil Kamu
          </h1>

          <p className="mt-1 text-[13px] text-gray-700">
            Kelola informasi dan keamanan kamu
          </p>

          {/* KARTU FOTO */}
          <section className="mt-6 flex items-center gap-5 rounded-[10px] bg-white p-3 shadow-[0_2px_4px_rgba(0,0,0,0.15)]">
            <div className="relative h-20 w-20 shrink-0">
              {user.foto ? (
                <img
                  src={user.foto}
                  alt={user.nama}
                  onError={() =>
                    setUser((u) => ({ ...u, foto: "" }))
                  }
                  className="h-20 w-20 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#C9B8E8] text-2xl font-bold text-white">
                  {user.nama
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((word) => word[0]?.toUpperCase())
                    .join("")}
                </span>
              )}

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Ganti foto profil"
                className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-md shadow-md transition-opacity hover:opacity-90"
                style={{ background: BUTTON_PINK }}
              >
                <GradientIcon
                  type="camera"
                  size={14}
                  color="#ffffff"
                />
              </button>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePilihFoto}
                className="hidden"
              />
            </div>

            <div>
              <p className="text-[20px] font-bold text-gray-900">
                {user.nama}
              </p>

              <span
                className="mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[9px] font-semibold"
                style={{
                  background: "#FBD3E6",
                  color: "#E91E8C",
                }}
              >
                {user.tipe}
              </span>
            </div>
          </section>

          {/* INFORMASI AKUN */}
          <form
            onSubmit={handleSimpanProfil}
            className="mt-5 rounded-[10px] bg-white p-5 shadow-[0_2px_4px_rgba(0,0,0,0.15)]"
          >
            <CardTitle
              icon={
                <GradientIcon
                  type="user"
                  size={22}
                  color="#E91E8C"
                />
              }
            >
              Informasi Akun
            </CardTitle>

            <div className="grid grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-2 sm:px-2">
              <Field label="Username">
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Iput Cantik"
                  className={FIELD_CLASS}
                  style={FIELD_STYLE}
                  required
                />
              </Field>

              <Field label="Email">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Iputimut@gmail.com"
                  className={FIELD_CLASS}
                  style={FIELD_STYLE}
                  required
                />
              </Field>

              <Field label="Nomor Telepon">
                <input
                  type="tel"
                  value={telepon}
                  onChange={(e) => setTelepon(e.target.value)}
                  placeholder="+62"
                  className={FIELD_CLASS}
                  style={FIELD_STYLE}
                />
              </Field>

              <Field
                label={
                  <>
                    Tanggal Lahir{" "}
                    <span className="text-[8px] font-normal text-gray-500">
                      (Opsional)
                    </span>
                  </>
                }
              >
                <input
                  type="date"
                  value={tglLahir}
                  onChange={(e) => setTglLahir(e.target.value)}
                  className={FIELD_CLASS}
                  style={FIELD_STYLE}
                />
              </Field>
            </div>

            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                type="submit"
                disabled={profilLoading}
                className="h-[36px] rounded-full px-8 text-[13px] font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: BUTTON_PINK }}
              >
                {profilLoading ? "Menyimpan..." : "Edit Profile"}
              </button>

              {profilMessage && (
                <p
                  className={`text-center text-[12px] font-semibold ${
                    profilStatus === "saved"
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                  role="status"
                >
                  {profilMessage}
                </p>
              )}
            </div>
          </form>

          {/* UBAH PASSWORD */}
          <form
            onSubmit={handleUbahPassword}
            className="mt-5 rounded-[10px] bg-white p-5 shadow-[0_2px_4px_rgba(0,0,0,0.15)]"
          >
            <CardTitle
              icon={
                <GradientIcon
                  type="lock"
                  size={22}
                  color="#E91E8C"
                />
              }
            >
              Ubah Password
            </CardTitle>

            <div className="grid grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-2 sm:px-2">
              <Field label="Password Sekarang">
                <input
                  type="password"
                  value={passLama}
                  onChange={(e) => setPassLama(e.target.value)}
                  autoComplete="current-password"
                  className={FIELD_CLASS}
                  style={FIELD_STYLE}
                />
              </Field>

              <Field label="Password Baru">
                <input
                  type="password"
                  value={passBaru}
                  onChange={(e) => setPassBaru(e.target.value)}
                  autoComplete="new-password"
                  className={FIELD_CLASS}
                  style={FIELD_STYLE}
                />
              </Field>
            </div>

            <div className="mt-12 flex flex-col items-center gap-2">
              <button
                type="submit"
                disabled={passLoading}
                className="h-[36px] rounded-full px-8 text-[13px] font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: BUTTON_PINK }}
              >
                {passLoading
                  ? "Memproses..."
                  : "Perbarui Password"}
              </button>

              {passMessage && (
                <p
                  className={`text-center text-[12px] font-semibold ${
                    passStatus === "saved"
                      ? "text-green-600"
                      : "text-red-600"
                  }`}
                  role="status"
                >
                  {passMessage}
                </p>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
