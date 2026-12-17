<?php
require_once __DIR__ . '/../middleware/auth.php';

$user = requireAuth($conn);
$userId = $user['id'];
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

if ($method === 'GET') {
    $stmt = mysqli_prepare($conn, 'SELECT id, name, type, balance FROM wallets WHERE user_id = ? ORDER BY id ASC');
    mysqli_stmt_bind_param($stmt, 'i', $userId);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);

    $rows = [];
    while ($row = mysqli_fetch_assoc($res)) {
        $row['id'] = (int) $row['id'];
        $row['balance'] = (float) $row['balance'];
        $rows[] = $row;
    }
    mysqli_stmt_close($stmt);
    sendJson(200, ['status' => 'success', 'data' => $rows]);
}

if ($method === 'POST') {
    $body = getJsonBody();
    $name = trim($body['name'] ?? '');
    $type = $body['type'] ?? 'tunai';
    $balance = (float) ($body['balance'] ?? 0);

    if (!$name || !in_array($type, ['tunai', 'bank', 'e-wallet'], true)) {
        sendJson(400, ['status' => 'error', 'message' => 'Nama atau tipe wallet tidak valid']);
    }

    $stmt = mysqli_prepare($conn, 'INSERT INTO wallets (user_id, name, type, balance) VALUES (?, ?, ?, ?)');
    mysqli_stmt_bind_param($stmt, 'issd', $userId, $name, $type, $balance);
    if (!mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);
        sendJson(500, ['status' => 'error', 'message' => 'Gagal menambah wallet']);
    }
    $newId = mysqli_insert_id($conn);
    mysqli_stmt_close($stmt);

    sendJson(201, [
        'status' => 'success',
        'data' => ['id' => (int) $newId, 'name' => $name, 'type' => $type, 'balance' => $balance],
    ]);
}

if ($method === 'PUT') {
    $body = getJsonBody();
    if (!$id) {
        $id = (int) ($body['id'] ?? 0);
    }
    $name = trim($body['name'] ?? '');
    $type = $body['type'] ?? 'tunai';
    $balance = (float) ($body['balance'] ?? 0);

    if (!$id || !$name || !in_array($type, ['tunai', 'bank', 'e-wallet'], true)) {
        sendJson(400, ['status' => 'error', 'message' => 'Data update wallet tidak lengkap']);
    }

    $check = mysqli_prepare($conn, 'SELECT id FROM wallets WHERE id = ? AND user_id = ? LIMIT 1');
    mysqli_stmt_bind_param($check, 'ii', $id, $userId);
    mysqli_stmt_execute($check);
    if (!mysqli_fetch_assoc(mysqli_stmt_get_result($check))) {
        mysqli_stmt_close($check);
        sendJson(404, ['status' => 'error', 'message' => 'Wallet tidak ditemukan']);
    }
    mysqli_stmt_close($check);

    $stmt = mysqli_prepare($conn, 'UPDATE wallets SET name = ?, type = ?, balance = ? WHERE id = ? AND user_id = ?');
    mysqli_stmt_bind_param($stmt, 'ssdii', $name, $type, $balance, $id, $userId);
    if (!mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);
        sendJson(500, ['status' => 'error', 'message' => 'Gagal memperbarui wallet']);
    }
    mysqli_stmt_close($stmt);

    sendJson(200, [
        'status' => 'success',
        'data' => ['id' => $id, 'name' => $name, 'type' => $type, 'balance' => $balance],
    ]);
}

if ($method === 'DELETE') {
    if (!$id) {
        sendJson(400, ['status' => 'error', 'message' => 'ID wallet wajib disertakan']);
    }
    $stmt = mysqli_prepare($conn, 'DELETE FROM wallets WHERE id = ? AND user_id = ?');
    mysqli_stmt_bind_param($stmt, 'ii', $id, $userId);
    mysqli_stmt_execute($stmt);
    $affected = mysqli_stmt_affected_rows($stmt);
    mysqli_stmt_close($stmt);

    if ($affected === 0) {
        sendJson(404, ['status' => 'error', 'message' => 'Wallet tidak ditemukan']);
    }
    sendJson(200, ['status' => 'success', 'message' => 'Wallet berhasil dihapus']);
}

sendJson(405, ['status' => 'error', 'message' => 'Method tidak diizinkan']);