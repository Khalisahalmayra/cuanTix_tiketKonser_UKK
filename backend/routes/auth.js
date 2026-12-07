
const express = require("express");
const bcrypt = require("bcryptjs");
const supabase = require("../config/database");
const { checkShift } = require("../utils/shift");

const router = express.Router();

// CEK LOGIN
function requireLogin(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      message: "Silakan login terlebih dahulu.",
    });
  }

  next();
}

// REGISTER
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Nama, email, dan password wajib diisi",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password minimal 6 karakter",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const { data: existing, error: checkError } = await supabase
      .from("users")
      .select("id")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (checkError) {
      return res.status(500).json({
        message: "Gagal memeriksa email",
        error: checkError.message,
      });
    }

    if (existing) {
      return res.status(409).json({
        message: "Email sudah terdaftar",
      });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const { data: user, error } = await supabase
      .from("users")
      .insert({
        name: name.trim(),
        email: cleanEmail,
        password_hash,
        phone: phone || null,
      })
      .select("id, name, email, phone, role")
      .single();

    if (error) {
      return res.status(500).json({
        message: "Gagal mendaftar",
        error: error.message,
      });
    }

    res.status(201).json({
      message: "Registrasi berhasil",
      user,
    });
  } catch (error) {
    console.error("Register error:", error);

    res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email dan password wajib diisi",
      });
    }

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();

    if (error) {
      return res.status(500).json({
        message: "Terjadi kesalahan",
        error: error.message,
      });
    }

    if (!user) {
      return res.status(401).json({
        message: "Email atau password salah",
      });
    }

    const cocok = await bcrypt.compare(password, user.password_hash);

    if (!cocok) {
      return res.status(401).json({
        message: "Email atau password salah",
      });
    }

    if (user.role === "petugas") {
      const shiftError = checkShift(user);

      if (shiftError) {
        return res.status(403).json({
          message: shiftError,
        });
      }
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      birth_date: user.birth_date || null,
      role: user.role,
    };

    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).json({
          message: "Gagal membuat session",
        });
      }

      req.session.user = safeUser;

      req.session.save((saveError) => {
        if (saveError) {
          return res.status(500).json({
            message: "Gagal menyimpan session",
          });
        }

        res.json({
          message: "Login berhasil",
          user: safeUser,
        });
      });
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
});

// CEK STATUS LOGIN
router.get("/me", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Belum login",
    });
  }

  res.json({
    user: req.session.user,
  });
});

// UPDATE PROFIL
router.patch("/profile", requireLogin, async (req, res) => {
  try {
    const { name, email, phone, birth_date } = req.body;

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({
        message: "Nama dan email wajib diisi.",
      });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone?.trim() || null;

    // Periksa apakah email sudah digunakan akun lain
    const { data: existing, error: checkError } = await supabase
      .from("users")
      .select("id")
      .eq("email", cleanEmail)
      .neq("id", req.session.user.id)
      .maybeSingle();

    if (checkError) {
      return res.status(500).json({
        message: "Gagal memeriksa email.",
        error: checkError.message,
      });
    }

    if (existing) {
      return res.status(409).json({
        message: "Email sudah digunakan akun lain.",
      });
    }

    const updateData = {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    };

    // Tanggal lahir bersifat opsional
    if (birth_date !== undefined) {
      updateData.birth_date = birth_date || null;
    }

    const { data: updatedUser, error } = await supabase
      .from("users")
      .update(updateData)
      .eq("id", req.session.user.id)
      .select("id, name, email, phone, birth_date, role")
      .single();

    if (error) {
      console.error("Update profile error:", error);

      return res.status(500).json({
        message: "Gagal memperbarui profil.",
        error: error.message,
      });
    }

    // Perbarui data session agar navbar dan halaman lain ikut berubah
    req.session.user = {
      ...req.session.user,
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      birth_date: updatedUser.birth_date || null,
      role: updatedUser.role,
    };

    req.session.save((saveError) => {
      if (saveError) {
        return res.status(500).json({
          message: "Profil tersimpan, tetapi session gagal diperbarui. Silakan login kembali.",
        });
      }

      return res.json({
        message: "Profil berhasil diperbarui.",
        user: req.session.user,
      });
    });
  } catch (error) {
    console.error("Update profile error:", error);

    res.status(500).json({
      message: "Terjadi kesalahan pada server.",
    });
  }
});

// UBAH PASSWORD
router.patch("/password", requireLogin, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: "Password lama dan password baru wajib diisi.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "Password baru minimal 8 karakter.",
      });
    }

    // Ambil password hash dari database
    const { data: user, error: userError } = await supabase
      .from("users")
      .select("id, password_hash")
      .eq("id", req.session.user.id)
      .single();

    if (userError || !user) {
      return res.status(404).json({
        message: "Data pengguna tidak ditemukan.",
      });
    }

    // Verifikasi password lama
    const passwordCocok = await bcrypt.compare(
      currentPassword,
      user.password_hash
    );

    if (!passwordCocok) {
      return res.status(400).json({
        message: "Password sekarang tidak sesuai.",
      });
    }

    // Hash password baru
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    const { error: updateError } = await supabase
      .from("users")
      .update({
        password_hash: newPasswordHash,
      })
      .eq("id", req.session.user.id);

    if (updateError) {
      return res.status(500).json({
        message: "Gagal memperbarui password.",
        error: updateError.message,
      });
    }

    res.json({
      message: "Password berhasil diperbarui.",
    });
  } catch (error) {
    console.error("Update password error:", error);

    res.status(500).json({
      message: "Terjadi kesalahan pada server.",
    });
  }
});

// LOGOUT
router.post("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        message: "Gagal logout",
      });
    }

    res.clearCookie("connect.sid", {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });

    res.json({
      message: "Logout berhasil",
    });
  });
});

module.exports = router;
