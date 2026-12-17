<?php
require_once __DIR__ . '/../middleware/auth.php';

$method =$_SERVER['REQUEST_METHOD'];
$action =$_GET['action'] ?? '';

if ($method !== 'POST') {
    sendJson(405, ['status' => 'error', 'message' => 'Method tidak diizinkan']);
}

if ($action === 'register') {$body = getJsonBody();
    $name = trim($body['name'] ?? '');
    $email = trim($body['email'] ?? '');
    $password =$body['password'] ?? '';

    if (!$name || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
        sendJson(400, ['status' => 'error', 'message' => 'Nama, email valid, dan password minimal 6 karakter wajib diisi']);
    }

    $check = mysqli_prepare($conn, 'SELECT id FROM users WHERE email = ? LIMIT 1');
    mysqli_stmt_bind_param($check, 's',$email);
    mysqli_stmt_execute($check);
    if (mysqli_fetch_assoc(mysqli_stmt_get_result($check))) {
        mysqli_stmt_close($check);
        sendJson(409, ['status' => 'error', 'message' => 'Email sudah terdaftar']);
    }
    mysqli_stmt_close($check);

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = mysqli_prepare($conn, 'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
    mysqli_stmt_bind_param($stmt, 'sss',$name, $email,$hash);

    if (!mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);
        sendJson(500, ['status' => 'error', 'message' => 'Gagal mendaftarkan akun']);
    }
    $newId = mysqli_insert_id($conn);
    mysqli_stmt_close($stmt);

    sendJson(201, [
        'status' => 'success',
        'message' => 'Registrasi berhasil',
        'data' => ['id' => (int) $newId, 'name' => $name, 'email' =>$email],
    ]);
}

if ($action === 'login') {$body = getJsonBody();
    $email = trim($body['email'] ?? '');
    $password =$body['password'] ?? '';

    $stmt = mysqli_prepare($conn, 'SELECT id, name, email, password_hash FROM users WHERE email = ? LIMIT 1');
    mysqli_stmt_bind_param($stmt, 's',$email);
    mysqli_stmt_execute($stmt);
    $user = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
    mysqli_stmt_close($stmt);

    if (!$user || !password_verify($password,$user['password_hash'])) {
        sendJson(401, ['status' => 'error', 'message' => 'Email atau password salah']);
    }

    $token = bin2hex(random_bytes(32));
    $upd = mysqli_prepare($conn, 'UPDATE users SET api_token = ? WHERE id = ?');
    mysqli_stmt_bind_param($upd, 'si', $token,$user['id']);
    mysqli_stmt_execute($upd);
    mysqli_stmt_close($upd);

    sendJson(200, [
        'status' => 'success',
        'token' => $token,
        'user' => [
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
        ],
    ]);
}

if ($action === 'logout') {
    $user = requireAuth($conn);
    $stmt = mysqli_prepare($conn, 'UPDATE users SET api_token = NULL WHERE id = ?');
    mysqli_stmt_bind_param($stmt, 'i',$user['id']);
    mysqli_stmt_execute($stmt);
    mysqli_stmt_close($stmt);

    sendJson(200, ['status' => 'success', 'message' => 'Logout berhasil']);
}

sendJson(400, ['status' => 'error', 'message' => 'Parameter action tidak valid']);