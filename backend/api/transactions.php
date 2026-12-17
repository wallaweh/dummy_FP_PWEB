<?php
require_once __DIR__ . '/../middleware/auth.php';

$user = requireAuth($conn);
$userId = $user['id'];
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

if ($method === 'POST' && ($_POST['_method'] ?? '') === 'PUT') {
    $method = 'PUT';
}

function buildReceiptUrl($path) {
    if (!$path) return null;
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $backendBase = rtrim(dirname(dirname($_SERVER['SCRIPT_NAME'])), '/\\');
    return $scheme . '://' . $host . $backendBase . '/' . ltrim($path, '/');
}

function fetchSingleTransaction($conn, $txId, $userId) {
    $sql = "SELECT t.id, t.wallet_id, w.name AS wallet_name, t.category_id, c.name AS category_name,
                   t.type, t.amount, t.description, t.transaction_date, t.receipt_path, t.client_sync_id
            FROM transactions t
            JOIN wallets w ON t.wallet_id = w.id
            JOIN categories c ON t.category_id = c.id
            WHERE t.id = ? AND t.user_id = ?
            LIMIT 1";
    $stmt = mysqli_prepare($conn, $sql);
    mysqli_stmt_bind_param($stmt, 'ii', $txId, $userId);
    mysqli_stmt_execute($stmt);
    $row = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);
    if (!$row) return null;

    $row['id'] = (int) $row['id'];
    $row['wallet_id'] = (int) $row['wallet_id'];
    $row['category_id'] = (int) $row['category_id'];
    $row['amount'] = (float) $row['amount'];
    $row['receipt_path'] = buildReceiptUrl($row['receipt_path']);
    return $row;
}

function handleReceiptUpload() {
    if (!isset($_FILES['receipt']) || $_FILES['receipt']['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    $file = $_FILES['receipt'];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        sendJson(400, ['status' => 'error', 'message' => 'Upload foto struk gagal']);
    }
    if ($file['size'] > 2 * 1024 * 1024) {
        sendJson(400, ['status' => 'error', 'message' => 'Ukuran foto struk maksimal 2MB']);
    }

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime = finfo_file($finfo, $file['tmp_name']);

    $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($allowed[$mime])) {
        sendJson(400, ['status' => 'error', 'message' => 'Format foto struk harus JPG, PNG, atau WEBP']);
    }

    $uploadDir = __DIR__ . '/../uploads';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    $filename = uniqid('receipt_', true) . '.' . $allowed[$mime];
    if (!move_uploaded_file($file['tmp_name'], $uploadDir . '/' . $filename)) {
        sendJson(500, ['status' => 'error', 'message' => 'Gagal menyimpan file struk di server']);
    }

    return 'uploads/' . $filename;
}

function assertOwned($conn, $table, $rowId, $userId) {
    $stmt = mysqli_prepare($conn, "SELECT id FROM {$table} WHERE id = ? AND user_id = ? LIMIT 1");
    mysqli_stmt_bind_param($stmt, 'ii', $rowId, $userId);
    mysqli_stmt_execute($stmt);
    $ok = (bool) mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);
    return $ok;
}

// --- GET: List & Filter ---
if ($method === 'GET') {
    $sql = "SELECT t.id, t.wallet_id, w.name AS wallet_name, t.category_id, c.name AS category_name,
                   t.type, t.amount, t.description, t.transaction_date, t.receipt_path, t.client_sync_id
            FROM transactions t
            JOIN wallets w ON t.wallet_id = w.id
            JOIN categories c ON t.category_id = c.id
            WHERE t.user_id = ?";
    $types = 'i';
    $params = [$userId];

    if (!empty($_GET['wallet_id'])) {
        $sql .= ' AND t.wallet_id = ?';
        $types .= 'i';
        $params[] = (int) $_GET['wallet_id'];
    }
    if (!empty($_GET['start_date'])) {
        $sql .= ' AND t.transaction_date >= ?';
        $types .= 's';
        $params[] = $_GET['start_date'];
    }
    if (!empty($_GET['end_date'])) {
        $sql .= ' AND t.transaction_date <= ?';
        $types .= 's';
        $params[] = $_GET['end_date'];
    }

    $sql .= ' ORDER BY t.transaction_date DESC, t.id DESC';

    $stmt = mysqli_prepare($conn, $sql);
    mysqli_stmt_bind_param($stmt, $types, ...$params);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);

    $rows = [];
    $totalIncome = 0.0;
    $totalExpense = 0.0;

    while ($row = mysqli_fetch_assoc($res)) {
        $row['id'] = (int) $row['id'];
        $row['wallet_id'] = (int) $row['wallet_id'];
        $row['category_id'] = (int) $row['category_id'];
        $row['amount'] = (float) $row['amount'];
        $row['receipt_path'] = buildReceiptUrl($row['receipt_path']);

        if ($row['type'] === 'income') {
            $totalIncome += $row['amount'];
        } else {
            $totalExpense += $row['amount'];
        }
        $rows[] = $row;
    }
    mysqli_stmt_close($stmt);

    sendJson(200, [
        'status' => 'success',
        'summary' => [
            'total_income' => $totalIncome,
            'total_expense' => $totalExpense,
        ],
        'data' => $rows,
    ]);
}

// --- POST: Create ---
if ($method === 'POST') {
    $walletId = (int) ($_POST['wallet_id'] ?? 0);
    $categoryId = (int) ($_POST['category_id'] ?? 0);
    $type = $_POST['type'] ?? '';
    $amount = (float) ($_POST['amount'] ?? 0);
    $description = trim($_POST['description'] ?? '');
    $transactionDate = trim($_POST['transaction_date'] ?? '');
    $clientSyncId = trim($_POST['client_sync_id'] ?? '') ?: null;

    if (
        !$walletId ||
        !$categoryId ||
        !in_array($type, ['income', 'expense'], true) ||
        $amount <= 0 ||
        !preg_match('/^\d{4}-\d{2}-\d{2}$/', $transactionDate)
    ) {
        sendJson(400, ['status' => 'error', 'message' => 'Data transaksi tidak lengkap, format tanggal salah, atau nominal harus > 0']);
    }

    if (!assertOwned($conn, 'wallets', $walletId, $userId) || !assertOwned($conn, 'categories', $categoryId, $userId)) {
        sendJson(403, ['status' => 'error', 'message' => 'Wallet atau kategori bukan milik akun ini']);
    }

    // Cegah duplikat saat sinkronisasi offline PWA
    if ($clientSyncId) {
        $chk = mysqli_prepare($conn, 'SELECT id, user_id FROM transactions WHERE client_sync_id = ? LIMIT 1');
        mysqli_stmt_bind_param($chk, 's', $clientSyncId);
        mysqli_stmt_execute($chk);
        $existing = mysqli_fetch_assoc(mysqli_stmt_get_result($chk));
        mysqli_stmt_close($chk);
        if ($existing) {
            if ((int) $existing['user_id'] !== $userId) {
                sendJson(409, ['status' => 'error', 'message' => 'ID sinkronisasi sudah digunakan']);
            }
            sendJson(200, ['status' => 'success', 'data' => fetchSingleTransaction($conn, (int) $existing['id'], $userId)]);
        }
    }

    $receiptPath = handleReceiptUpload();
    $delta = $type === 'income' ? $amount : -$amount;

    mysqli_begin_transaction($conn);
    try {
        $ins = mysqli_prepare($conn, 'INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, description, transaction_date, receipt_path, client_sync_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
        mysqli_stmt_bind_param($ins, 'iiisdssss', $userId, $walletId, $categoryId, $type, $amount, $description, $transactionDate, $receiptPath, $clientSyncId);
        if (!mysqli_stmt_execute($ins)) {
            throw new Exception('Gagal menyimpan transaksi');
        }
        $newId = mysqli_insert_id($conn);
        mysqli_stmt_close($ins);

        $upd = mysqli_prepare($conn, 'UPDATE wallets SET balance = balance + ? WHERE id = ? AND user_id = ?');
        mysqli_stmt_bind_param($upd, 'dii', $delta, $walletId, $userId);
        if (!mysqli_stmt_execute($upd)) {
            throw new Exception('Gagal memperbarui saldo wallet');
        }
        mysqli_stmt_close($upd);

        mysqli_commit($conn);
        sendJson(201, ['status' => 'success', 'data' => fetchSingleTransaction($conn, (int) $newId, $userId)]);
    } catch (Exception $e) {
        mysqli_rollback($conn);
        if ($receiptPath) {
            $uploadedFile = __DIR__ . '/../' . $receiptPath;
            if (file_exists($uploadedFile)) unlink($uploadedFile);
        }
        sendJson(500, ['status' => 'error', 'message' => $e->getMessage()]);
    }
}

// --- PUT (via POST + _method=PUT): Update ---
if ($method === 'PUT') {
    if (!$id) {
        sendJson(400, ['status' => 'error', 'message' => 'ID transaksi wajib disertakan']);
    }

    $oldStmt = mysqli_prepare($conn, 'SELECT wallet_id, type, amount, receipt_path FROM transactions WHERE id = ? AND user_id = ? LIMIT 1');
    mysqli_stmt_bind_param($oldStmt, 'ii', $id, $userId);
    mysqli_stmt_execute($oldStmt);
    $oldTx = mysqli_fetch_assoc(mysqli_stmt_get_result($oldStmt));
    mysqli_stmt_close($oldStmt);

    if (!$oldTx) {
        sendJson(404, ['status' => 'error', 'message' => 'Transaksi tidak ditemukan']);
    }

    $walletId = (int) ($_POST['wallet_id'] ?? 0);
    $categoryId = (int) ($_POST['category_id'] ?? 0);
    $type = $_POST['type'] ?? '';
    $amount = (float) ($_POST['amount'] ?? 0);
    $description = trim($_POST['description'] ?? '');
    $transactionDate = trim($_POST['transaction_date'] ?? '');

    if (
        !$walletId ||
        !$categoryId ||
        !in_array($type, ['income', 'expense'], true) ||
        $amount <= 0 ||
        !preg_match('/^\d{4}-\d{2}-\d{2}$/', $transactionDate)
    ) {
        sendJson(400, ['status' => 'error', 'message' => 'Data transaksi tidak lengkap atau format tanggal salah']);
    }
    if (!assertOwned($conn, 'wallets', $walletId, $userId) || !assertOwned($conn, 'categories', $categoryId, $userId)) {
        sendJson(403, ['status' => 'error', 'message' => 'Wallet atau kategori bukan milik akun ini']);
    }

    $newReceipt = handleReceiptUpload();
    $finalReceipt = $newReceipt ?? $oldTx['receipt_path'];

    $revertOld = $oldTx['type'] === 'income' ? -(float) $oldTx['amount'] : (float) $oldTx['amount'];
    $applyNew = $type === 'income' ? $amount : -$amount;

    mysqli_begin_transaction($conn);
    try {
        $rev = mysqli_prepare($conn, 'UPDATE wallets SET balance = balance + ? WHERE id = ? AND user_id = ?');
        $oldWalletId = (int) $oldTx['wallet_id'];
        mysqli_stmt_bind_param($rev, 'dii', $revertOld, $oldWalletId, $userId);
        if (!mysqli_stmt_execute($rev)) {
            throw new Exception('Gagal mengembalikan saldo wallet lama');
        }
        mysqli_stmt_close($rev);

        $app = mysqli_prepare($conn, 'UPDATE wallets SET balance = balance + ? WHERE id = ? AND user_id = ?');
        mysqli_stmt_bind_param($app, 'dii', $applyNew, $walletId, $userId);
        if (!mysqli_stmt_execute($app)) {
            throw new Exception('Gagal menerapkan saldo wallet baru');
        }
        mysqli_stmt_close($app);

        $upd = mysqli_prepare($conn, 'UPDATE transactions SET wallet_id = ?, category_id = ?, type = ?, amount = ?, description = ?, transaction_date = ?, receipt_path = ? WHERE id = ? AND user_id = ?');
        mysqli_stmt_bind_param($upd, 'iisdsssii', $walletId, $categoryId, $type, $amount, $description, $transactionDate, $finalReceipt, $id, $userId);
        if (!mysqli_stmt_execute($upd)) {
            throw new Exception('Gagal memperbarui transaksi');
        }
        mysqli_stmt_close($upd);

        mysqli_commit($conn);

        if ($newReceipt && !empty($oldTx['receipt_path'])) {
            $oldFile = __DIR__ . '/../' . $oldTx['receipt_path'];
            if (file_exists($oldFile)) unlink($oldFile);
        }

        sendJson(200, ['status' => 'success', 'data' => fetchSingleTransaction($conn, $id, $userId)]);
    } catch (Exception $e) {
        mysqli_rollback($conn);
        if ($newReceipt) {
            $uploadedFile = __DIR__ . '/../' . $newReceipt;
            if (file_exists($uploadedFile)) unlink($uploadedFile);
        }
        sendJson(500, ['status' => 'error', 'message' => $e->getMessage()]);
    }
}

// --- DELETE ---
if ($method === 'DELETE') {
    if (!$id) {
        sendJson(400, ['status' => 'error', 'message' => 'ID transaksi wajib disertakan']);
    }

    $sel = mysqli_prepare($conn, 'SELECT wallet_id, type, amount, receipt_path FROM transactions WHERE id = ? AND user_id = ? LIMIT 1');
    mysqli_stmt_bind_param($sel, 'ii', $id, $userId);
    mysqli_stmt_execute($sel);
    $tx = mysqli_fetch_assoc(mysqli_stmt_get_result($sel));
    mysqli_stmt_close($sel);

    if (!$tx) {
        sendJson(404, ['status' => 'error', 'message' => 'Transaksi tidak ditemukan']);
    }

    $reverseDelta = $tx['type'] === 'income' ? -(float) $tx['amount'] : (float) $tx['amount'];
    $walletId = (int) $tx['wallet_id'];

    mysqli_begin_transaction($conn);
    try {
        $upd = mysqli_prepare($conn, 'UPDATE wallets SET balance = balance + ? WHERE id = ? AND user_id = ?');
        mysqli_stmt_bind_param($upd, 'dii', $reverseDelta, $walletId, $userId);
        if (!mysqli_stmt_execute($upd)) {
            throw new Exception('Gagal mengembalikan saldo wallet');
        }
        mysqli_stmt_close($upd);

        $del = mysqli_prepare($conn, 'DELETE FROM transactions WHERE id = ? AND user_id = ?');
        mysqli_stmt_bind_param($del, 'ii', $id, $userId);
        if (!mysqli_stmt_execute($del)) {
            throw new Exception('Gagal menghapus transaksi');
        }
        mysqli_stmt_close($del);

        mysqli_commit($conn);

        if (!empty($tx['receipt_path'])) {
            $oldFile = __DIR__ . '/../' . $tx['receipt_path'];
            if (file_exists($oldFile)) unlink($oldFile);
        }

        sendJson(200, ['status' => 'success', 'message' => 'Transaksi dihapus & saldo dikembalikan']);
    } catch (Exception $e) {
        mysqli_rollback($conn);
        sendJson(500, ['status' => 'error', 'message' => $e->getMessage()]);
    }
}

sendJson(405, ['status' => 'error', 'message' => 'Method tidak diizinkan']);
