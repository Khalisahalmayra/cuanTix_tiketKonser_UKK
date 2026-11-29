-- Migration: 002_add_payment_fields.sql
-- Description: Menambahkan field pendukung pembayaran Midtrans pada tabel orders

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS snap_token TEXT,
  ADD COLUMN IF NOT EXISTS payment_type TEXT,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS customer_email TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT;

COMMENT ON COLUMN orders.snap_token IS 'Snap Token transaksi dari Midtrans Snap API';
COMMENT ON COLUMN orders.payment_type IS 'Metode pembayaran dari Midtrans (cth: qris, gopay, bank_transfer, credit_card)';
COMMENT ON COLUMN orders.paid_at IS 'Waktu transaksi berhasil dibayar (settlement / capture)';
COMMENT ON COLUMN orders.customer_name IS 'Nama pemesan tiket';
COMMENT ON COLUMN orders.customer_email IS 'Email pemesan tiket';
COMMENT ON COLUMN orders.customer_phone IS 'Nomor telepon pemesan tiket';
