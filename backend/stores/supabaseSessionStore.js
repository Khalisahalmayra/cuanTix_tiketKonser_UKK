const session = require("express-session");
const supabase = require("../config/database");

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // cadangan kalau cookie tidak punya expires
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // bersihkan sesi kedaluwarsa tiap 1 jam

function getExpire(sess) {
  return sess.cookie?.expires
    ? new Date(sess.cookie.expires).toISOString()
    : new Date(Date.now() + SESSION_TTL_MS).toISOString();
}

// Catatan: callback sengaja dipanggil DI LUAR blok try. Kalau dipanggil di dalam try
// lalu callback itu melempar error, catch akan memanggil callback kedua kali.
class SupabaseSessionStore extends session.Store {
  constructor() {
    super();

    // Hapus sesi yang sudah kedaluwarsa dan tidak pernah dibaca lagi
    this.cleanupTimer = setInterval(() => this.cleanup(), CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref(); // jangan menahan proses saat server dimatikan
  }

  async get(sid, callback) {
    let result = null;

    try {
      const { data, error } = await supabase
        .from("sessions")
        .select("sess, expire")
        .eq("sid", sid)
        .maybeSingle();

      if (error) throw error;

      if (data && new Date(data.expire) <= new Date()) {
        await this.destroy(sid, () => {});
      } else if (data) {
        result = data.sess;
      }
    } catch (error) {
      return callback(error);
    }

    callback(null, result);
  }

  async set(sid, sess, callback = () => {}) {
    try {
      const { error } = await supabase
        .from("sessions")
        .upsert({ sid, sess, expire: getExpire(sess) }, { onConflict: "sid" });

      if (error) throw error;
    } catch (error) {
      return callback(error);
    }

    callback(null);
  }

  async destroy(sid, callback = () => {}) {
    try {
      const { error } = await supabase.from("sessions").delete().eq("sid", sid);

      if (error) throw error;
    } catch (error) {
      return callback(error);
    }

    callback(null);
  }

  // Dipanggil express-session di tiap request untuk memperpanjang masa berlaku.
  // Cukup memperbarui kolom expire, tidak perlu menulis ulang seluruh sesi.
  async touch(sid, sess, callback = () => {}) {
    try {
      const { error } = await supabase
        .from("sessions")
        .update({ expire: getExpire(sess) })
        .eq("sid", sid);

      if (error) throw error;
    } catch (error) {
      return callback(error);
    }

    callback(null);
  }

  async cleanup() {
    try {
      const { error } = await supabase
        .from("sessions")
        .delete()
        .lt("expire", new Date().toISOString());

      if (error) throw error;
    } catch (error) {
      console.error("Session cleanup error:", error.message);
    }
  }
}

module.exports = SupabaseSessionStore;