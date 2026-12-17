USE fp_financial_tracker;

-- Ganti dengan hasil password_hash('password123', PASSWORD_DEFAULT) dari PHP CLI
SET @demo_email = 'demo@wheresmymoney.test';
SET @demo_hash  = '$2y$10$koFY3KJl0lpy.1M5fSUeVuVf8XEe/egQ8D8bsK17T3xTCA6IEbJWa';

INSERT IGNORE INTO users (name, email, password_hash)
VALUES ('Akun Demo', @demo_email, @demo_hash);

SET @uid = (SELECT id FROM users WHERE email = @demo_email LIMIT 1);

-- Wallets (saldo akhir sudah cocok dengan riwayat transaksi di bawah)
INSERT INTO wallets (user_id, name, type, balance) VALUES (@uid, 'Bank BCA', 'bank', 1470000.00);
SET @w_bca = LAST_INSERT_ID();

INSERT INTO wallets (user_id, name, type, balance) VALUES (@uid, 'GoPay', 'e-wallet', 235000.00);
SET @w_gopay = LAST_INSERT_ID();

INSERT INTO wallets (user_id, name, type, balance) VALUES (@uid, 'Tunai', 'tunai', 175000.00);
SET @w_tunai = LAST_INSERT_ID();

-- Categories
INSERT INTO categories (user_id, name, type) VALUES (@uid, 'Uang Bulanan', 'income');
SET @c_gaji = LAST_INSERT_ID();

INSERT INTO categories (user_id, name, type) VALUES (@uid, 'Makan & Minum', 'expense');
SET @c_makan = LAST_INSERT_ID();

INSERT INTO categories (user_id, name, type) VALUES (@uid, 'Transportasi', 'expense');
SET @c_trans = LAST_INSERT_ID();

INSERT INTO categories (user_id, name, type) VALUES (@uid, 'Kebutuhan Kos', 'expense');
SET @c_kos = LAST_INSERT_ID();

-- Transactions
INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, description, transaction_date) VALUES
(@uid, @w_bca,   @c_gaji,  'income',  1500000.00, 'Kiriman bulanan',       '2026-12-01'),
(@uid, @w_gopay, @c_gaji,  'income',   300000.00, 'Top up saldo GoPay',    '2026-12-02'),
(@uid, @w_tunai, @c_gaji,  'income',   200000.00, 'Tarik tunai awal',      '2026-12-02'),
(@uid, @w_bca,   @c_makan, 'expense',   30000.00, 'Ayam geprek & es teh',  '2026-12-07'),
(@uid, @w_gopay, @c_trans, 'expense',   20000.00, 'Ojek online ke kampus', '2026-12-07'),
(@uid, @w_gopay, @c_kos,   'expense',   45000.00, 'Token listrik & galon', '2026-12-10'),
(@uid, @w_tunai, @c_makan, 'expense',   25000.00, 'Nasi padang malam',     '2026-12-12');