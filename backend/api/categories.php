<?php
require_once __DIR__ . '/../middleware/auth.php';

$user = requireAuth($conn);
$userId = $user['id'];
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;

if ($method === 'GET') {
    $type = $_GET['type'] ?? '';
    if (in_array($type, ['income', 'expense'], true)) {
        $stmt = mysqli_prepare($conn, 'SELECT id, name, type FROM categories WHERE user_id = ? AND type = ? ORDER BY name ASC');
        mysqli_stmt_bind_param($stmt, 'is', $userId, $type);
    } else {
        $stmt = mysqli_prepare($conn, 'SELECT id, name, type FROM categories WHERE user_id = ? ORDER BY type ASC, name ASC');
        mysqli_stmt_bind_param($stmt, 'i', $userId);
    }
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);

    $rows = [];
    while ($row = mysqli_fetch_assoc($res)) {
        $row['id'] = (int) $row['id'];
        $rows[] = $row;
    }
    mysqli_stmt_close($stmt);
    sendJson(200, ['status' => 'success', 'data' => $rows]);
}

if ($method === 'POST') {
    $body = getJsonBody();
    $name = trim($body['name'] ?? '');
    $type = $body['type'] ?? '';

    if (!$name || !in_array($type, ['income', 'expense'], true)) {
        sendJson(400, ['status' => 'error', 'message' => 'Nama dan tipe kategori tidak valid']);
    }

    $stmt = mysqli_prepare($conn, 'INSERT INTO categories (user_id, name, type) VALUES (?, ?, ?)');
    mysqli_stmt_bind_param($stmt, 'iss', $userId, $name, $type);
    if (!mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);
        sendJson(500, ['status' => 'error', 'message' => 'Gagal menambah kategori']);
    }
    $newId = mysqli_insert_id($conn);
    mysqli_stmt_close($stmt);

    sendJson(201, [
        'status' => 'success',
        'data' => ['id' => (int) $newId, 'name' => $name, 'type' => $type],
    ]);
}

if ($method === 'PUT') {
    $body = getJsonBody();
    if (!$id) {
        $id = (int) ($body['id'] ?? 0);
    }
    $name = trim($body['name'] ?? '');
    $type = $body['type'] ?? '';

    if (!$id || !$name || !in_array($type, ['income', 'expense'], true)) {
        sendJson(400, ['status' => 'error', 'message' => 'Data update kategori tidak lengkap']);
    }

    $check = mysqli_prepare($conn, 'SELECT id FROM categories WHERE id = ? AND user_id = ? LIMIT 1');
    mysqli_stmt_bind_param($check, 'ii', $id, $userId);
    mysqli_stmt_execute($check);
    if (!mysqli_fetch_assoc(mysqli_stmt_get_result($check))) {
        mysqli_stmt_close($check);
        sendJson(404, ['status' => 'error', 'message' => 'Kategori tidak ditemukan']);
    }
    mysqli_stmt_close($check);

    $stmt = mysqli_prepare($conn, 'UPDATE categories SET name = ?, type = ? WHERE id = ? AND user_id = ?');
    mysqli_stmt_bind_param($stmt, 'ssii', $name, $type, $id, $userId);
    if (!mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);
        sendJson(500, ['status' => 'error', 'message' => 'Gagal memperbarui kategori']);
    }
    mysqli_stmt_close($stmt);

    sendJson(200, [
        'status' => 'success',
        'data' => ['id' => $id, 'name' => $name, 'type' => $type],
    ]);
}

if ($method === 'DELETE') {
    if (!$id) {
        sendJson(400, ['status' => 'error', 'message' => 'ID kategori wajib disertakan']);
    }
    $stmt = mysqli_prepare($conn, 'DELETE FROM categories WHERE id = ? AND user_id = ?');
    mysqli_stmt_bind_param($stmt, 'ii', $id, $userId);
    mysqli_stmt_execute($stmt);
    $affected = mysqli_stmt_affected_rows($stmt);
    mysqli_stmt_close($stmt);

    if ($affected === 0) {
        sendJson(404, ['status' => 'error', 'message' => 'Kategori tidak ditemukan']);
    }
    sendJson(200, ['status' => 'success', 'message' => 'Kategori berhasil dihapus']);
}

sendJson(405, ['status' => 'error', 'message' => 'Method tidak diizinkan']);