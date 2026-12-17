<?php
require_once __DIR__ . '/../config/database.php';

function getBearerToken() {
    $header = '';
    if (function_exists('getallheaders')) {
        $headers = array_change_key_case(getallheaders(), CASE_LOWER);
        $header = $headers['authorization'] ?? '';
    }
    if (!$header) {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    }
    if (preg_match('/Bearer\s+(\S+)/i', $header, $matches)) {
        return $matches[1];
    }
    return null;
}

function requireAuth($conn) {
    $token = getBearerToken();
    if (!$token) {
        sendJson(401, ['status' => 'error', 'message' => 'Token autentikasi tidak ditemukan']);
    }

    $stmt = mysqli_prepare($conn, 'SELECT id, name, email FROM users WHERE api_token = ? LIMIT 1');
    mysqli_stmt_bind_param($stmt, 's', $token);
    mysqli_stmt_execute($stmt);
    $res = mysqli_stmt_get_result($stmt);
    $user = mysqli_fetch_assoc($res);
    mysqli_stmt_close($stmt);

    if (!$user) {
        sendJson(401, ['status' => 'error', 'message' => 'Token tidak valid atau sesi telah berakhir']);
    }

    $user['id'] = (int) $user['id'];
    return $user;
}